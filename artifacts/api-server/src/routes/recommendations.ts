/**
 * Smart Recommendations & Search Intelligence
 *
 * Architecture note: recommendations are computed on-request with lightweight
 * in-memory scoring. Future upgrade path: precompute nightly into
 * `user_recommendation_cache` table and serve from there for sub-10ms latency.
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { db, listingsTable, savedListingsTable, conversationsTable, usersTable,
         verificationRecordsTable, supplierReliabilityMetrics, farmerProfilesTable,
         priceReferencesTable, productCategoriesTable, productsTable, regionsTable } from "@workspace/db";
import { eq, and, isNull, desc, ilike, or, ne, inArray } from "drizzle-orm";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

// ── POST /behavior-event ──────────────────────────────────────────────────────
// Fire-and-forget: track user actions to improve recommendations over time
router.post("/behavior-event", async (req: Request, res: Response) => {
  const userId = req.isAuthenticated() ? req.user!.id : null;
  const { eventType, categoryId, productId, listingId, queryText, metadata } = req.body;

  if (!eventType) { res.status(400).json({ error: "eventType required" }); return; }

  // Insert async — never block the user
  db.execute(sql`
    INSERT INTO user_behavior_events (user_id, event_type, category_id, product_id, listing_id, query_text, metadata)
    VALUES (
      ${userId},
      ${eventType},
      ${categoryId ?? null},
      ${productId ?? null},
      ${listingId ?? null},
      ${queryText ? queryText.substring(0, 200) : null},
      ${metadata ? JSON.stringify(metadata) : null}
    )
  `).catch(() => {}); // swallow errors — behavior tracking must never fail loudly

  res.json({ ok: true });
});

// ── GET /search-suggestions ───────────────────────────────────────────────────
// Typo-tolerant, category-aware autocomplete for the search bar
router.get("/search-suggestions", async (req: Request, res: Response) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (q.length < 1) { res.json({ suggestions: [] }); return; }

  const terms = q.split(/\s+/).filter(Boolean).slice(0, 4);

  // Build a union-style search across products, categories, and listing names
  const [products, categories, listingNames] = await Promise.all([
    db.select({ id: productsTable.id, name: productsTable.nameKa, categoryId: productsTable.categoryId })
      .from(productsTable)
      .where(or(...terms.map(t => ilike(productsTable.nameKa, `%${t}%`))))
      .limit(6),

    db.select({ id: productCategoriesTable.id, name: productCategoriesTable.nameKa })
      .from(productCategoriesTable)
      .where(or(...terms.map(t => ilike(productCategoriesTable.nameKa, `%${t}%`))))
      .limit(4),

    db.selectDistinct({ name: listingsTable.productName, categoryId: listingsTable.categoryId, productId: listingsTable.productId })
      .from(listingsTable)
      .where(and(
        eq(listingsTable.status, "published"),
        isNull(listingsTable.deletedAt),
        or(...terms.map(t => ilike(listingsTable.productName, `%${t}%`)))
      ))
      .limit(5),
  ]);

  const suggestions: Array<{
    type: "product" | "category" | "listing_name";
    id?: string;
    name: string;
    categoryId?: string;
    productId?: string;
  }> = [];

  const seen = new Set<string>();

  // Category matches first (broad)
  for (const c of categories) {
    const key = `cat:${c.id}`;
    if (!seen.has(key)) { seen.add(key); suggestions.push({ type: "category", id: c.id, name: c.name }); }
  }

  // Specific product matches
  for (const p of products) {
    const key = `prod:${p.id}`;
    if (!seen.has(key)) { seen.add(key); suggestions.push({ type: "product", id: p.id, name: p.name, categoryId: p.categoryId ?? undefined }); }
  }

  // Listing name matches (in case product doesn't exist in catalogue)
  for (const l of listingNames) {
    const key = `ln:${l.name}`;
    if (!seen.has(key)) {
      seen.add(key);
      suggestions.push({ type: "listing_name", name: l.name, categoryId: l.categoryId ?? undefined, productId: l.productId ?? undefined });
    }
  }

  res.json({ suggestions: suggestions.slice(0, 10) });
});

// ── GET /recommendations ──────────────────────────────────────────────────────
// Personalized listing recommendations (fallback to popular if no history)
router.get("/recommendations", async (req: Request, res: Response) => {
  const limit = Math.min(Number(req.query.limit) || 8, 20);
  const similarToId = typeof req.query.similarTo === "string" ? req.query.similarTo : null;
  const userId = req.isAuthenticated() ? req.user!.id : null;

  // ── Fetch base data ─────────────────────────────────────────────────────────
  const [allListings, verifiedIds, reliabilityRows] = await Promise.all([
    db.select().from(listingsTable)
      .where(and(eq(listingsTable.status, "published"), isNull(listingsTable.deletedAt)))
      .orderBy(desc(listingsTable.publishedAt))
      .limit(200), // score top 200 candidates

    db.select({ userId: verificationRecordsTable.userId })
      .from(verificationRecordsTable)
      .where(eq(verificationRecordsTable.status, "verified")),

    db.select().from(supplierReliabilityMetrics),
  ]);

  const verifiedSet = new Set(verifiedIds.map(v => v.userId));
  const reliabilityMap = new Map(reliabilityRows.map(r => [r.userId, r.compositeScore ?? 60]));

  // ── "Similar to" mode — category/product matching ──────────────────────────
  if (similarToId) {
    const source = allListings.find(l => l.id === similarToId);
    if (!source) { res.json({ listings: [], mode: "similar" }); return; }

    const scored = allListings
      .filter(l => l.id !== similarToId && l.farmerId !== source.farmerId)
      .map(l => {
        let score = 0;
        if (l.productId && l.productId === source.productId) score += 40;
        else if (l.categoryId === source.categoryId) score += 20;
        const rel = reliabilityMap.get(l.farmerId) ?? 50;
        score += (rel / 100) * 20;
        if (verifiedSet.has(l.farmerId)) score += 10;
        // price proximity
        if (source.pricePerUnit && l.pricePerUnit) {
          const sp = Number(source.pricePerUnit), lp = Number(l.pricePerUnit);
          if (!isNaN(sp) && !isNaN(lp) && sp > 0) {
            const ratio = Math.abs(lp - sp) / sp;
            if (ratio <= 0.2) score += 15;
            else if (ratio <= 0.5) score += 7;
          }
        }
        return { l, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    const summaries = await enrichListings(scored.map(s => s.l), verifiedSet, reliabilityMap);
    res.json({ listings: summaries, mode: "similar" });
    return;
  }

  // ── Personalized mode (authenticated user) ─────────────────────────────────
  let userContext: UserContext | null = null;
  let mode = "popular";

  if (userId) {
    userContext = await buildUserContext(userId);
    if (userContext.hasHistory) mode = "personalized";
  }

  const scored = allListings.map(l => scoreForUser(l, userContext, verifiedSet, reliabilityMap));
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, limit);

  const summaries = await enrichListings(top.map(s => s.l), verifiedSet, reliabilityMap);
  res.json({
    listings: summaries,
    mode,
    context: userContext?.hasHistory ? {
      preferredCategories: userContext.preferredCategoryIds.slice(0, 3),
    } : null,
  });
});

// ── Helpers ────────────────────────────────────────────────────────────────────

interface UserContext {
  hasHistory: boolean;
  preferredCategoryIds: string[];       // ordered by frequency
  preferredProductIds: string[];
  engagedFarmerIds: Set<string>;        // farmers chatted with
  savedFarmerIds: Set<string>;          // saved listing farmers
  priceMin: number | null;
  priceMax: number | null;
}

async function buildUserContext(userId: string): Promise<UserContext> {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [savedListings, conversations, behaviorEvents] = await Promise.all([
    db.select({ listingId: savedListingsTable.listingId })
      .from(savedListingsTable)
      .where(eq(savedListingsTable.userId, userId)),

    db.select({ farmerId: conversationsTable.farmerId })
      .from(conversationsTable)
      .where(eq(conversationsTable.restaurantId, userId)),

    db.execute(sql`
      SELECT event_type, category_id, product_id, query_text, metadata
      FROM user_behavior_events
      WHERE user_id = ${userId}
        AND created_at >= ${thirtyDaysAgo.toISOString()}
      ORDER BY created_at DESC
      LIMIT 100
    `),
  ]);

  // Get categories and products from saved listings
  const savedListingIds = savedListings.map(s => s.listingId);
  let savedCategoryIds: string[] = [];
  let savedProductIds: string[] = [];
  let savedFarmerIds = new Set<string>();

  if (savedListingIds.length > 0) {
    const listings = await db.select({
      categoryId: listingsTable.categoryId,
      productId: listingsTable.productId,
      farmerId: listingsTable.farmerId,
    }).from(listingsTable).where(inArray(listingsTable.id, savedListingIds));

    savedCategoryIds = listings.map(l => l.categoryId).filter(Boolean) as string[];
    savedProductIds = listings.map(l => l.productId).filter(Boolean) as string[];
    savedFarmerIds = new Set(listings.map(l => l.farmerId));
  }

  // Extract behavior data (db.execute returns a QueryResult with .rows)
  const events = (Array.isArray(behaviorEvents) ? behaviorEvents : (behaviorEvents as any).rows ?? []) as any[];
  const categoryFreq: Record<string, number> = {};
  const productFreq: Record<string, number> = {};
  const prices: number[] = [];

  for (const ev of events) {
    if (ev.category_id) categoryFreq[ev.category_id] = (categoryFreq[ev.category_id] || 0) + 1;
    if (ev.product_id) productFreq[ev.product_id] = (productFreq[ev.product_id] || 0) + 1;
    if (ev.event_type === "view_listing" && ev.metadata) {
      try {
        const m = typeof ev.metadata === "string" ? JSON.parse(ev.metadata) : ev.metadata;
        if (m?.price && !isNaN(Number(m.price))) prices.push(Number(m.price));
      } catch {}
    }
  }

  // Merge saved + behavior for category preferences
  for (const c of savedCategoryIds) categoryFreq[c] = (categoryFreq[c] || 0) + 3;
  for (const p of savedProductIds) productFreq[p] = (productFreq[p] || 0) + 3;

  const preferredCategoryIds = Object.entries(categoryFreq)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);

  const preferredProductIds = Object.entries(productFreq)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);

  const engagedFarmerIds = new Set(conversations.map(c => c.farmerId));

  let priceMin: number | null = null;
  let priceMax: number | null = null;
  if (prices.length >= 2) {
    prices.sort((a, b) => a - b);
    priceMin = prices[0];
    priceMax = prices[prices.length - 1];
  }

  const hasHistory = preferredCategoryIds.length > 0 || engagedFarmerIds.size > 0;

  return {
    hasHistory,
    preferredCategoryIds,
    preferredProductIds,
    engagedFarmerIds,
    savedFarmerIds,
    priceMin,
    priceMax,
  };
}

function scoreForUser(
  l: typeof listingsTable.$inferSelect,
  ctx: UserContext | null,
  verifiedSet: Set<string>,
  reliabilityMap: Map<string, number>,
): { l: typeof listingsTable.$inferSelect; score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  // Reliability (0–25)
  const rel = reliabilityMap.get(l.farmerId) ?? 55;
  score += (rel / 100) * 25;
  if (rel >= 80) reasons.push("high_reliability");

  // Verified (0–10)
  if (verifiedSet.has(l.farmerId)) { score += 10; reasons.push("verified"); }

  // Recency bonus (0–5)
  if (l.publishedAt) {
    const daysAgo = (Date.now() - l.publishedAt.getTime()) / 86400000;
    if (daysAgo <= 7) { score += 5; }
    else if (daysAgo <= 30) { score += 2; }
  }

  if (!ctx) return { l, score, reasons };

  // Category preference (0–30)
  const catIdx = ctx.preferredCategoryIds.indexOf(l.categoryId);
  if (catIdx === 0) { score += 30; reasons.push("top_category"); }
  else if (catIdx === 1) { score += 22; reasons.push("preferred_category"); }
  else if (catIdx >= 2 && catIdx <= 4) { score += 14; reasons.push("liked_category"); }

  // Specific product preference (0–15)
  if (l.productId && ctx.preferredProductIds.includes(l.productId)) {
    score += 15; reasons.push("preferred_product");
  }

  // Price alignment (0–15)
  if (ctx.priceMin !== null && ctx.priceMax !== null && l.pricePerUnit) {
    const p = Number(l.pricePerUnit);
    if (!isNaN(p)) {
      const rangeHigh = ctx.priceMax * 1.3;
      if (p >= ctx.priceMin && p <= rangeHigh) { score += 15; reasons.push("price_match"); }
      else if (p < ctx.priceMin) { score += 5; } // cheaper than usual
    }
  }

  // Engaged farmer (chatted with them before) (0–10)
  if (ctx.engagedFarmerIds.has(l.farmerId)) { score += 10; reasons.push("trusted_supplier"); }

  // Saved farmer (0–5)
  if (ctx.savedFarmerIds.has(l.farmerId)) { score += 5; reasons.push("saved_supplier"); }

  return { l, score, reasons };
}

async function enrichListings(
  listings: (typeof listingsTable.$inferSelect)[],
  verifiedSet: Set<string>,
  reliabilityMap: Map<string, number>,
) {
  if (listings.length === 0) return [];

  const farmerIds = [...new Set(listings.map(l => l.farmerId))];
  const [farmers, profiles, regions] = await Promise.all([
    db.select().from(usersTable).where(inArray(usersTable.id, farmerIds)),
    db.select().from(farmerProfilesTable).where(inArray(farmerProfilesTable.userId, farmerIds)),
    db.select().from(regionsTable),
  ]);

  const farmerMap = new Map(farmers.map(u => [u.id, u]));
  const profileMap = new Map(profiles.map(p => [p.userId, p]));
  const regionMap = new Map(regions.map(r => [r.id, r.nameKa]));

  return listings.map(l => {
    const farmer = farmerMap.get(l.farmerId);
    const profile = profileMap.get(l.farmerId);
    return {
      id: l.id,
      productName: l.productName,
      variety: l.variety ?? null,
      farmerId: l.farmerId,
      farmerName: farmer ? `${farmer.firstName ?? ""} ${farmer.lastName ?? ""}`.trim() || null : null,
      farmName: profile?.farmName ?? null,
      farmerVerified: verifiedSet.has(l.farmerId),
      farmerProfileImageUrl: profile?.profileImageUrl ?? null,
      categoryId: l.categoryId,
      productId: l.productId ?? null,
      regionId: l.regionId ?? null,
      regionName: l.regionId ? (regionMap.get(l.regionId) ?? null) : null,
      pricePerUnit: l.pricePerUnit?.toString() ?? null,
      unitType: l.unitType ?? null,
      availableStock: l.availableStock?.toString() ?? null,
      priceNegotiable: l.priceNegotiable ?? false,
      deliveryType: l.deliveryType,
      images: [],
      averageRating: null,
      reviewCount: 0,
      reliabilityScore: reliabilityMap.get(l.farmerId) ?? null,
      publishedAt: l.publishedAt?.toISOString() ?? null,
    };
  });
}

export default router;
