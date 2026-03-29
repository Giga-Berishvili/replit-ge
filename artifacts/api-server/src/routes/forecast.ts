/**
 * Demand Forecasting for Restaurant Users
 *
 * Algorithm: moving-average gap analysis on approved contracts.
 * Signal sources (in priority order):
 *   1. Contract history (both_approved) — highest confidence
 *   2. Saved listing categories — medium confidence
 *   3. Behavior search/view events — low confidence (surface as "explore")
 *
 * Output: ranked list of "you may need next week" items with estimated qty,
 * urgency, and a human-friendly confidence tier.
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { db, contractsTable, savedListingsTable, listingsTable } from "@workspace/db";
import { eq, and, desc, gte, inArray } from "drizzle-orm";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

// ── Georgian seasonality hints ──────────────────────────────────────────────
// Month is 1-indexed. Each entry maps a Georgian product name pattern to the
// months it is typically in season / high demand.
const SEASONAL_HINTS: Array<{ pattern: RegExp; months: number[]; nameKa: string }> = [
  { pattern: /პომიდო/i,    months: [6,7,8,9],     nameKa: "პომიდორი" },
  { pattern: /კიტრ/i,      months: [5,6,7,8,9],   nameKa: "კიტრი" },
  { pattern: /ბადრიჯ/i,    months: [7,8,9],        nameKa: "ბადრიჯანი" },
  { pattern: /კარტო/i,     months: [8,9,10,11,12,1,2,3], nameKa: "კარტოფილი" },
  { pattern: /ვაშლ/i,      months: [9,10,11],      nameKa: "ვაშლი" },
  { pattern: /მსხალ/i,     months: [8,9,10],       nameKa: "მსხალი" },
  { pattern: /ყურძ/i,      months: [8,9,10],       nameKa: "ყურძენი" },
  { pattern: /მარწყ/i,     months: [5,6],           nameKa: "მარწყვი" },
  { pattern: /ნიახ/i,      months: [4,5,6,7,8,9],  nameKa: "ნიახური" },
  { pattern: /ისპ/i,       months: [4,5,9,10],     nameKa: "ისპანახი" },
  { pattern: /ყვავილ/i,    months: [5,6,7,8,9],    nameKa: "ყვავილოვანი კომბოსტო" },
  { pattern: /კომბ/i,      months: [3,4,5,9,10,11],nameKa: "კომბოსტო" },
  { pattern: /გარგ/i,      months: [8,9,10,11],    nameKa: "გარგარი" },
  { pattern: /ატამ/i,      months: [7,8,9],         nameKa: "ატამი" },
  { pattern: /ლიმ/i,       months: [11,12,1,2,3],  nameKa: "ლიმონი" },
  { pattern: /ფო?რ?თ/i,    months: [11,12,1,2,3],  nameKa: "ფორთოხალი" },
  { pattern: /ნიგ/i,       months: [9,10,11,12],   nameKa: "ნიგოზი" },
  { pattern: /კეცხ/i,      months: [3,4,5,10,11],  nameKa: "კეცხვი" },
  { pattern: /ჭარხ/i,      months: [10,11,12,1,2,3], nameKa: "ჭარხალი" },
  { pattern: /სიმინდ/i,    months: [8,9,10],        nameKa: "სიმინდი" },
];

function currentSeasonLabel(month: number): string {
  if (month >= 3 && month <= 5)  return "გაზაფხული";
  if (month >= 6 && month <= 8)  return "ზაფხული";
  if (month >= 9 && month <= 11) return "შემოდგომა";
  return "ზამთარი";
}

// ── GET /forecast ─────────────────────────────────────────────────────────────
router.get("/forecast", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = req.user!.id;
  const now = new Date();
  const nowMs = now.getTime();
  const currentMonth = now.getMonth() + 1;
  const lookbackMs = 180 * 24 * 60 * 60 * 1000; // 6 months history window
  const lookbackDate = new Date(nowMs - lookbackMs);

  // ── 1. Fetch contract history ──────────────────────────────────────────────
  const contracts = await db
    .select({
      productName: contractsTable.productName,
      quantity: contractsTable.quantity,
      unit: contractsTable.unit,
      status: contractsTable.status,
      createdAt: contractsTable.createdAt,
      buyerApprovedAt: contractsTable.buyerApprovedAt,
    })
    .from(contractsTable)
    .where(
      and(
        eq(contractsTable.buyerId, userId),
        gte(contractsTable.createdAt, lookbackDate),
      )
    )
    .orderBy(desc(contractsTable.createdAt));

  // ── 2. Group by normalised product name ────────────────────────────────────
  type ContractEntry = {
    dates: Date[];
    quantities: number[];
    unit: string;
    latestStatus: string;
  };

  const grouped = new Map<string, ContractEntry>();

  for (const c of contracts) {
    const key = c.productName.trim().toLowerCase();
    const entry = grouped.get(key) ?? { dates: [], quantities: [], unit: c.unit ?? "ერთ.", latestStatus: c.status };
    const date = c.buyerApprovedAt ?? c.createdAt;
    if (date) entry.dates.push(date);
    if (c.quantity) entry.quantities.push(Number(c.quantity));
    if (!grouped.has(key)) grouped.set(key, entry);
  }

  // ── 3. Compute forecast items from contracts ───────────────────────────────
  type ForecastItem = {
    productName: string;
    estimatedQty: number;
    unit: string;
    daysUntil: number;
    urgency: "high" | "medium" | "low";
    confidence: "high" | "medium" | "low";
    lastOrderedAt: string | null;
    avgIntervalDays: number;
    orderCount: number;
    source: "contract" | "saved" | "seasonal";
    inSeasonNow: boolean;
  };

  const items: ForecastItem[] = [];

  for (const [key, entry] of grouped) {
    const { dates, quantities, unit, latestStatus } = entry;

    // Skip cancelled-only products
    if (latestStatus === "cancelled" && dates.length === 1) continue;

    const sortedDates = [...dates].sort((a, b) => a.getTime() - b.getTime());
    const lastDate = sortedDates[sortedDates.length - 1];
    const daysSinceLast = (nowMs - lastDate.getTime()) / 86400000;

    // Moving average interval
    let avgInterval = 30; // default: monthly
    if (sortedDates.length >= 2) {
      const gaps: number[] = [];
      for (let i = 1; i < sortedDates.length; i++) {
        gaps.push((sortedDates[i].getTime() - sortedDates[i-1].getTime()) / 86400000);
      }
      avgInterval = gaps.reduce((s, g) => s + g, 0) / gaps.length;
      // Clamp to [3, 90] to avoid outliers
      avgInterval = Math.max(3, Math.min(90, avgInterval));
    }

    const daysUntil = Math.round(avgInterval - daysSinceLast);
    const avgQty = quantities.length
      ? quantities.reduce((s, q) => s + q, 0) / quantities.length
      : 1;
    const roundedQty = Math.round(avgQty * 10) / 10;

    // Only surface items that are due within 21 days
    if (daysUntil > 21) continue;

    const urgency: ForecastItem["urgency"] =
      daysUntil <= 3 ? "high" : daysUntil <= 7 ? "medium" : "low";
    const confidence: ForecastItem["confidence"] =
      dates.length >= 3 ? "high" : dates.length === 2 ? "medium" : "low";

    // Check seasonal alignment
    const nameLower = key;
    const seasonal = SEASONAL_HINTS.find(h => h.pattern.test(nameLower));
    const inSeasonNow = seasonal ? seasonal.months.includes(currentMonth) : false;

    // Display name: use the original casing from the first matching contract
    const displayName = contracts.find(c => c.productName.trim().toLowerCase() === key)?.productName
      ?? key;

    items.push({
      productName: displayName,
      estimatedQty: roundedQty,
      unit,
      daysUntil,
      urgency,
      confidence,
      lastOrderedAt: lastDate.toISOString(),
      avgIntervalDays: Math.round(avgInterval),
      orderCount: dates.length,
      source: "contract",
      inSeasonNow,
    });
  }

  // ── 4. Saved-listing category signals (fill gaps if < 3 contract items) ────
  if (items.length < 3) {
    const savedRows = await db
      .select({ listingId: savedListingsTable.listingId })
      .from(savedListingsTable)
      .where(eq(savedListingsTable.userId, userId))
      .limit(20);

    if (savedRows.length > 0) {
      const listingIds = savedRows.map(r => r.listingId);
      const listings = await db
        .select({
          productName: listingsTable.productName,
          unitType: listingsTable.unitType,
          availableStock: listingsTable.availableStock,
        })
        .from(listingsTable)
        .where(inArray(listingsTable.id, listingIds))
        .limit(10);

      const existingNames = new Set(items.map(i => i.productName.trim().toLowerCase()));

      for (const l of listings) {
        const nameKey = l.productName.trim().toLowerCase();
        if (existingNames.has(nameKey)) continue;
        existingNames.add(nameKey);

        const seasonal = SEASONAL_HINTS.find(h => h.pattern.test(nameKey));
        const inSeasonNow = seasonal ? seasonal.months.includes(currentMonth) : false;

        // Only surface saved items that are in-season OR if we have very few contract items
        if (!inSeasonNow && items.length >= 2) continue;

        items.push({
          productName: l.productName,
          estimatedQty: 0, // unknown — show as "check availability"
          unit: l.unitType ?? "ერთ.",
          daysUntil: 7,
          urgency: "low",
          confidence: "low",
          lastOrderedAt: null,
          avgIntervalDays: 30,
          orderCount: 0,
          source: "saved",
          inSeasonNow,
        });

        if (items.length >= 5) break;
      }
    }
  }

  // ── 5. Pure seasonality hints (if still < 2 items) ─────────────────────────
  if (items.length < 2) {
    const existingNames = new Set(items.map(i => i.productName.trim().toLowerCase()));
    const seasonal = SEASONAL_HINTS.filter(h => h.months.includes(currentMonth));
    for (const hint of seasonal.slice(0, 3)) {
      const key = hint.nameKa.toLowerCase();
      if (existingNames.has(key)) continue;
      existingNames.add(key);
      items.push({
        productName: hint.nameKa,
        estimatedQty: 0,
        unit: "კგ",
        daysUntil: 7,
        urgency: "low",
        confidence: "low",
        lastOrderedAt: null,
        avgIntervalDays: 30,
        orderCount: 0,
        source: "seasonal",
        inSeasonNow: true,
      });
      if (items.length >= 4) break;
    }
  }

  // ── 6. Sort: urgency first, then confidence, then season ────────────────────
  const urgencyOrder = { high: 0, medium: 1, low: 2 };
  const confidenceOrder = { high: 0, medium: 1, low: 2 };
  items.sort((a, b) => {
    if (urgencyOrder[a.urgency] !== urgencyOrder[b.urgency])
      return urgencyOrder[a.urgency] - urgencyOrder[b.urgency];
    if (confidenceOrder[a.confidence] !== confidenceOrder[b.confidence])
      return confidenceOrder[a.confidence] - confidenceOrder[b.confidence];
    return (b.inSeasonNow ? 1 : 0) - (a.inSeasonNow ? 1 : 0);
  });

  res.json({
    items: items.slice(0, 6),
    season: { name: currentSeasonLabel(currentMonth), month: currentMonth },
    generatedAt: now.toISOString(),
    hasContractHistory: contracts.length > 0,
  });
});

export default router;
