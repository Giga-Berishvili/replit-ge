import { Router, type IRouter, type Request, type Response } from "express";
import {
  db, listingsTable, listingImagesTable, listingDocumentsTable,
  savedListingsTable, farmerProfilesTable, usersTable, verificationRecordsTable,
  reviewsTable, priceReferencesTable, regionsTable, pendingUploadsTable, notificationsTable,
  productsTable, productCategoriesTable, type InsertListing,
} from "@workspace/db";
import { sendToUser } from "../lib/ws-clients";
import { eq, and, ilike, or, desc, asc, sql, inArray, isNull } from "drizzle-orm";
import {
  ListListingsQueryParams, ListListingsResponse, CreateListingBody,
  GetMyListingsResponse, GetListingByIdParams, GetListingByIdResponse,
  UpdateListingParams, UpdateListingBody, UpdateListingResponse,
  PublishListingParams, PublishListingResponse,
  SaveListingParams, SaveListingResponse, UnsaveListingParams, UnsaveListingResponse,
  AddListingImageParams, AddListingImageBody, AddListingImageResponse,
  AddListingDocumentParams, AddListingDocumentBody, AddListingDocumentResponse,
  UpdateListingDraftParams, UpdateListingDraftBody, UpdateListingDraftResponse,
} from "@workspace/api-zod";
import crypto from "crypto";
import multer from "multer";
import { requireRole } from "../middlewares/roleMiddleware";
import { ObjectStorageService } from "../lib/objectStorage";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
function bufToDataUrl(buf: Buffer, mimeType: string) { return `data:${mimeType};base64,${buf.toString("base64")}`; }

function numericStr(v: number | undefined): string | undefined {
  return v != null ? String(v) : undefined;
}

function castListingEnums(data: Record<string, unknown>): Pick<InsertListing, "deliveryType" | "supplyFrequency" | "productionType" | "feedType"> {
  return {
    deliveryType: data.deliveryType as InsertListing["deliveryType"],
    supplyFrequency: data.supplyFrequency as InsertListing["supplyFrequency"],
    productionType: data.productionType as InsertListing["productionType"],
    feedType: data.feedType as InsertListing["feedType"],
  };
}

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

async function buildListingSummary(listing: typeof listingsTable.$inferSelect, userId?: string) {
  const [farmer] = await db.select().from(usersTable).where(eq(usersTable.id, listing.farmerId));
  const [farmerProfile] = await db.select().from(farmerProfilesTable).where(eq(farmerProfilesTable.userId, listing.farmerId));
  const [verification] = await db.select().from(verificationRecordsTable).where(eq(verificationRecordsTable.userId, listing.farmerId));
  const [image] = await db.select().from(listingImagesTable).where(eq(listingImagesTable.listingId, listing.id)).limit(1);
  const [region] = listing.regionId ? await db.select().from(regionsTable).where(eq(regionsTable.id, listing.regionId)) : [null];
  const reviews = await db.select().from(reviewsTable).where(and(eq(reviewsTable.revieweeId, listing.farmerId), eq(reviewsTable.moderationStatus, "approved")));
  const avgRating = reviews.length > 0 ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : null;

  return {
    id: listing.id,
    productName: listing.productName,
    variety: listing.variety ?? null,
    farmerId: listing.farmerId,
    farmerName: farmer ? `${farmer.firstName ?? ""} ${farmer.lastName ?? ""}`.trim() || null : null,
    farmName: farmerProfile?.farmName ?? null,
    farmerVerified: verification?.status === "verified",
    categoryId: listing.categoryId,
    regionId: listing.regionId ?? null,
    regionName: region?.nameKa ?? null,
    pricePerUnit: listing.pricePerUnit?.toString() ?? null,
    unitType: listing.unitType ?? null,
    deliveryType: listing.deliveryType,
    supplyFrequency: listing.supplyFrequency ?? null,
    status: listing.status,
    thumbnailUrl: image?.url ?? null,
    averageRating: avgRating,
    reviewCount: reviews.length,
    createdAt: listing.createdAt.toISOString(),
  };
}

router.get("/listings", async (req: Request, res: Response) => {
  const q = ListListingsQueryParams.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ error: "Invalid query params" });
    return;
  }

  const { search, categoryId, productId, regionId, farmerId, verifiedOnly, deliveryAvailable, recurringSupply, minPrice, maxPrice, sort, page = 1, limit = 20 } = q.data;

  let conditions = [eq(listingsTable.status, "published"), isNull(listingsTable.deletedAt)];

  if (categoryId) conditions.push(eq(listingsTable.categoryId, categoryId));
  if (productId) conditions.push(eq(listingsTable.productId, productId));
  if (regionId) conditions.push(eq(listingsTable.regionId, regionId));
  if (farmerId) conditions.push(eq(listingsTable.farmerId, farmerId));
  if (deliveryAvailable) conditions.push(sql`${listingsTable.deliveryType} != 'none'`);
  if (recurringSupply) conditions.push(sql`${listingsTable.supplyFrequency} != 'one_time'`);
  if (search) {
    // Multi-term fuzzy search: split by whitespace, each term must match somewhere
    const terms = search.trim().split(/\s+/).filter(Boolean).slice(0, 5);
    if (terms.length === 1) {
      // Single term: also match category/product names
      const [matchingProducts, matchingCategories] = await Promise.all([
        db.select({ id: productsTable.id }).from(productsTable).where(ilike(productsTable.nameKa, `%${terms[0]}%`)),
        db.select({ id: productCategoriesTable.id }).from(productCategoriesTable).where(ilike(productCategoriesTable.nameKa, `%${terms[0]}%`)),
      ]);
      const productIds = matchingProducts.map(p => p.id);
      const categoryIds = matchingCategories.map(c => c.id);
      const textCondition = ilike(listingsTable.productName, `%${terms[0]}%`);
      const productCondition = productIds.length > 0 ? inArray(listingsTable.productId, productIds) : null;
      const categoryCondition = categoryIds.length > 0 ? inArray(listingsTable.categoryId, categoryIds) : null;
      const orClauses = [textCondition, productCondition, categoryCondition].filter(Boolean) as any[];
      conditions.push(or(...orClauses) as any);
    } else {
      // Multi-term: each term reduces results (AND logic on name)
      for (const term of terms) {
        conditions.push(ilike(listingsTable.productName, `%${term}%`));
      }
    }
  }
  if (minPrice != null) conditions.push(sql`${listingsTable.pricePerUnit}::numeric >= ${minPrice}`);
  if (maxPrice != null) conditions.push(sql`${listingsTable.pricePerUnit}::numeric <= ${maxPrice}`);

  const orderBy = sort === "price_asc"
    ? asc(sql`${listingsTable.pricePerUnit}::numeric`)
    : sort === "price_desc"
    ? desc(sql`${listingsTable.pricePerUnit}::numeric`)
    : desc(listingsTable.publishedAt);

  let allListings = await db.select().from(listingsTable).where(and(...conditions)).orderBy(orderBy);

  if (verifiedOnly) {
    const verifiedFarmerIds = await db.select({ userId: verificationRecordsTable.userId })
      .from(verificationRecordsTable).where(eq(verificationRecordsTable.status, "verified"));
    const ids = verifiedFarmerIds.map(v => v.userId);
    allListings = allListings.filter(l => ids.includes(l.farmerId));
  }

  const total = allListings.length;
  const offset = ((page as number) - 1) * (limit as number);
  const paged = allListings.slice(offset, offset + (limit as number));
  const summaries = await Promise.all(paged.map(l => buildListingSummary(l)));

  res.json(ListListingsResponse.parse({ listings: summaries, total, page: page as number, limit: limit as number }));
});

router.post("/listings", requireRole("farmer"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const parsed = CreateListingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid data" });
    return;
  }
  const d = parsed.data;
  // Sanitize: empty strings become undefined so optional FK columns get NULL, not a bad FK value
  const orNull = (v: string | undefined) => (v && v.trim() !== "" ? v : undefined);
  const [listing] = await db.insert(listingsTable).values({
    id: crypto.randomUUID(),
    farmerId: req.user.id,
    categoryId: d.categoryId,
    productName: d.productName,
    productId: orNull(d.productId),
    variety: orNull(d.variety),
    description: orNull(d.description),
    regionId: orNull(d.regionId),
    municipality: orNull(d.municipality),
    pricePerUnit: numericStr(d.pricePerUnit),
    unitType: orNull(d.unitType),
    minOrderQty: numericStr(d.minOrderQty),
    availableStock: numericStr(d.availableStock),
    priceNegotiable: d.priceNegotiable,
    supplyQtyPerPeriod: numericStr(d.supplyQtyPerPeriod),
    supplyNotes: orNull(d.supplyNotes),
    productionNotes: orNull(d.productionNotes),
    deliveryRegions: d.deliveryRegions,
    deliveryRateMode: (d.deliveryRateMode as InsertListing["deliveryRateMode"]) ?? "free",
    deliveryRates: d.deliveryRates ?? [],
    ...castListingEnums(d as Record<string, unknown>),
    status: "draft",
  }).returning();
  const summary = await buildListingDetail(listing.id, req.user.id);
  res.status(201).json(summary);
});

router.get("/listings/mine", requireRole("farmer"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const listings = await db.select().from(listingsTable)
    .where(and(eq(listingsTable.farmerId, req.user.id), isNull(listingsTable.deletedAt)))
    .orderBy(desc(listingsTable.createdAt));
  const summaries = await Promise.all(listings.map(l => buildListingSummary(l, req.user.id)));
  res.json(GetMyListingsResponse.parse({ listings: summaries, total: summaries.length, page: 1, limit: summaries.length }));
});

async function buildListingDetail(listingId: string, userId?: string) {
  const [listing] = await db.select().from(listingsTable).where(eq(listingsTable.id, listingId));
  if (!listing) return null;
  const [farmer] = await db.select().from(usersTable).where(eq(usersTable.id, listing.farmerId));
  const [farmerProfile] = await db.select().from(farmerProfilesTable).where(eq(farmerProfilesTable.userId, listing.farmerId));
  const [verification] = await db.select().from(verificationRecordsTable).where(eq(verificationRecordsTable.userId, listing.farmerId));
  const [region] = listing.regionId ? await db.select().from(regionsTable).where(eq(regionsTable.id, listing.regionId)) : [null];
  const images = await db.select().from(listingImagesTable).where(eq(listingImagesTable.listingId, listingId)).orderBy(listingImagesTable.sortOrder);
  const documents = await db.select().from(listingDocumentsTable).where(eq(listingDocumentsTable.listingId, listingId));
  const reviews = await db.select().from(reviewsTable).where(and(eq(reviewsTable.revieweeId, listing.farmerId), eq(reviewsTable.moderationStatus, "approved")));
  const avgRating = reviews.length > 0 ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : null;

  let isSaved = false;
  if (userId) {
    const [saved] = await db.select().from(savedListingsTable)
      .where(and(eq(savedListingsTable.userId, userId), eq(savedListingsTable.listingId, listingId)));
    isSaved = !!saved;
  }

  let marketPriceRef = null;
  if (listing.productId || listing.categoryId) {
    // Priority: product+region > product national > category+region > category national
    const allRefs = await db.select().from(priceReferencesTable)
      .where(
        listing.productId
          ? eq(priceReferencesTable.productId, listing.productId)
          : eq(priceReferencesTable.categoryId, listing.categoryId!)
      );

    const pick = (
      allRefs.find(r => listing.productId && r.productId === listing.productId && r.regionId === listing.regionId) ??
      allRefs.find(r => listing.productId && r.productId === listing.productId && !r.regionId) ??
      allRefs.find(r => r.categoryId === listing.categoryId && r.regionId === listing.regionId) ??
      allRefs.find(r => r.categoryId === listing.categoryId && !r.regionId) ??
      allRefs[0]
    );

    if (pick) {
      marketPriceRef = {
        id: pick.id,
        productId: pick.productId ?? null,
        categoryId: pick.categoryId ?? null,
        regionId: pick.regionId ?? null,
        unit: pick.unit,
        minPrice: pick.minPrice.toString(),
        maxPrice: pick.maxPrice.toString(),
        avgPrice: pick.avgPrice.toString(),
        dataSource: pick.dataSource ?? null,
        validFrom: pick.validFrom.toISOString(),
      };
    }
  }

  return {
    id: listing.id,
    productName: listing.productName,
    variety: listing.variety ?? null,
    description: listing.description ?? null,
    farmerId: listing.farmerId,
    farmerName: farmer ? `${farmer.firstName ?? ""} ${farmer.lastName ?? ""}`.trim() || null : null,
    farmName: farmerProfile?.farmName ?? null,
    farmerVerified: verification?.status === "verified",
    farmerProfileImageUrl: farmerProfile?.profileImageUrl ?? null,
    categoryId: listing.categoryId,
    productId: listing.productId ?? null,
    regionId: listing.regionId ?? null,
    regionName: region?.nameKa ?? null,
    municipality: listing.municipality ?? null,
    pricePerUnit: listing.pricePerUnit?.toString() ?? null,
    unitType: listing.unitType ?? null,
    minOrderQty: listing.minOrderQty?.toString() ?? null,
    availableStock: listing.availableStock?.toString() ?? null,
    priceNegotiable: listing.priceNegotiable ?? false,
    deliveryType: listing.deliveryType,
    deliveryRegions: (listing.deliveryRegions as string[]) ?? [],
    deliveryRateMode: listing.deliveryRateMode ?? "free",
    deliveryRates: (listing.deliveryRates as { regionId: string; regionName: string; price: number }[]) ?? [],
    supplyFrequency: listing.supplyFrequency ?? null,
    supplyQtyPerPeriod: listing.supplyQtyPerPeriod?.toString() ?? null,
    supplyNotes: listing.supplyNotes ?? null,
    productionType: listing.productionType ?? null,
    feedType: listing.feedType ?? null,
    productionNotes: listing.productionNotes ?? null,
    status: listing.status,
    images: images.map(img => ({ id: img.id, url: img.url, sortOrder: img.sortOrder ?? 0 })),
    documents: documents.map(doc => ({ id: doc.id, url: doc.url, fileName: doc.fileName, documentType: doc.documentType })),
    averageRating: avgRating,
    reviewCount: reviews.length,
    isSaved,
    marketPriceRef: marketPriceRef ?? undefined,
    createdAt: listing.createdAt.toISOString(),
    publishedAt: listing.publishedAt?.toISOString() ?? null,
  };
}

router.get("/listings/:listingId", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = GetListingByIdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  // Fetch listing to check status and ownership before returning detail.
  const [listing] = await db.select().from(listingsTable)
    .where(and(eq(listingsTable.id, params.data.listingId), isNull(listingsTable.deletedAt)));
  if (!listing) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }
  // Published listings are visible to all authenticated users.
  // Non-published listings (draft/pending_review/archived) are restricted to owner or admin.
  if (listing.status !== "published") {
    const [userRecord] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, req.user.id));
    const isOwner = listing.farmerId === req.user.id;
    const isAdmin = userRecord?.role === "admin";
    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: "Access denied" });
      return;
    }
  }
  const detail = await buildListingDetail(params.data.listingId, req.user.id);
  if (!detail) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }
  res.json(GetListingByIdResponse.parse(detail));
});

router.put("/listings/:listingId", requireRole("farmer"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = UpdateListingParams.safeParse(req.params);
  const body = UpdateListingBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid data" });
    return;
  }
  const [existing] = await db.select().from(listingsTable).where(eq(listingsTable.id, params.data.listingId));
  if (!existing || existing.farmerId !== req.user.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const upd = body.data;
  const orNull2 = (v: string | undefined) => (v && v.trim() !== "" ? v : undefined);
  await db.update(listingsTable).set({
    categoryId: upd.categoryId,
    productName: upd.productName,
    productId: orNull2(upd.productId),
    variety: orNull2(upd.variety),
    description: orNull2(upd.description),
    regionId: orNull2(upd.regionId),
    municipality: orNull2(upd.municipality),
    pricePerUnit: numericStr(upd.pricePerUnit),
    unitType: orNull2(upd.unitType),
    minOrderQty: numericStr(upd.minOrderQty),
    availableStock: numericStr(upd.availableStock),
    priceNegotiable: upd.priceNegotiable,
    supplyQtyPerPeriod: numericStr(upd.supplyQtyPerPeriod),
    supplyNotes: orNull2(upd.supplyNotes),
    productionNotes: orNull2(upd.productionNotes),
    deliveryRegions: upd.deliveryRegions,
    ...castListingEnums(upd as Record<string, unknown>),
    updatedAt: new Date(),
  }).where(eq(listingsTable.id, params.data.listingId));
  const detail = await buildListingDetail(params.data.listingId, req.user.id);
  res.json(UpdateListingResponse.parse(detail));
});

router.post("/listings/:listingId/publish", requireRole("farmer"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = PublishListingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const [existing] = await db.select().from(listingsTable).where(eq(listingsTable.id, params.data.listingId));
  if (!existing || existing.farmerId !== req.user.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  if (!["draft", "pending_review"].includes(existing.status)) {
    res.status(409).json({ error: "Only draft or pending_review listings can be published" });
    return;
  }
  await db.update(listingsTable).set({
    status: "pending_review",
    updatedAt: new Date(),
  }).where(eq(listingsTable.id, params.data.listingId));
  const detail = await buildListingDetail(params.data.listingId, req.user.id);
  res.json(PublishListingResponse.parse(detail));
});

// ── POST /listings/:listingId/archive — farmer archives a listing ──
router.post("/listings/:listingId/archive", requireRole("farmer"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const listingId = String(req.params.listingId ?? "");
  if (!listingId) { res.status(400).json({ error: "Invalid params" }); return; }
  const [existing] = await db.select().from(listingsTable).where(eq(listingsTable.id, listingId));
  if (!existing || existing.farmerId !== req.user.id) { res.status(403).json({ error: "Forbidden" }); return; }
  if (existing.status === "archived") { res.status(409).json({ error: "Already archived" }); return; }
  await db.update(listingsTable).set({ status: "archived", updatedAt: new Date() }).where(eq(listingsTable.id, listingId));
  res.json({ id: listingId, status: "archived" });
});

// ── Admin: POST /listings/:listingId/approve — approve pending_review → published ──
router.post("/listings/:listingId/approve", requireRole("admin"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const listingId = String(req.params.listingId ?? "");
  if (!listingId) { res.status(400).json({ error: "Invalid params" }); return; }
  const [existing] = await db.select().from(listingsTable).where(eq(listingsTable.id, listingId));
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  if (existing.status !== "pending_review") { res.status(409).json({ error: "Listing is not pending_review" }); return; }
  await db.update(listingsTable).set({ status: "published", publishedAt: new Date(), updatedAt: new Date() }).where(eq(listingsTable.id, listingId));
  // Notify the farmer their listing was approved and published
  const [notif] = await db.insert(notificationsTable).values({
    userId: existing.farmerId,
    type: "listing_status",
    title: "განცხადება გამოქვეყნდა",
    body: `"${existing.productName}" — თქვენი განცხადება დამტკიცდა და გამოქვეყნდა.`,
    data: { listingId },
  }).returning();
  sendToUser(existing.farmerId, { type: "notification", notification: notif });
  res.json({ id: listingId, status: "published" });
});

router.post("/listings/:listingId/save", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [userRecord] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, req.user.id));
  if (userRecord?.role !== "restaurant") {
    res.status(403).json({ error: "Only restaurant users can save listings" });
    return;
  }
  const params = SaveListingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const [existing] = await db.select().from(savedListingsTable)
    .where(and(eq(savedListingsTable.userId, req.user.id), eq(savedListingsTable.listingId, params.data.listingId)));
  if (!existing) {
    await db.insert(savedListingsTable).values({ id: crypto.randomUUID(), userId: req.user.id, listingId: params.data.listingId });
  }
  res.json(SaveListingResponse.parse({ success: true }));
});

router.delete("/listings/:listingId/save", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [unsaveUserRecord] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, req.user.id));
  if (unsaveUserRecord?.role !== "restaurant") {
    res.status(403).json({ error: "Only restaurant users can unsave listings" });
    return;
  }
  const params = UnsaveListingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  await db.delete(savedListingsTable)
    .where(and(eq(savedListingsTable.userId, req.user.id), eq(savedListingsTable.listingId, params.data.listingId)));
  res.json(UnsaveListingResponse.parse({ success: true }));
});

// ── PATCH /listings/:listingId/draft — partial autosave for in-progress wizard ──
router.patch("/listings/:listingId/draft", requireRole("farmer"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = UpdateListingDraftParams.safeParse(req.params);
  const body = UpdateListingDraftBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const [existing] = await db.select().from(listingsTable).where(eq(listingsTable.id, params.data.listingId));
  if (!existing || existing.farmerId !== req.user.id) { res.status(403).json({ error: "Forbidden" }); return; }
  const upd = body.data;
  const orNullDraft = (v: string | undefined) => (v && v.trim() !== "" ? v : undefined);
  const updateSet: Record<string, unknown> = { updatedAt: new Date() };
  if (upd.categoryId !== undefined) updateSet.categoryId = upd.categoryId;
  if (upd.productName !== undefined) updateSet.productName = upd.productName;
  if (upd.productId !== undefined) updateSet.productId = orNullDraft(upd.productId);
  if (upd.variety !== undefined) updateSet.variety = orNullDraft(upd.variety);
  if (upd.description !== undefined) updateSet.description = orNullDraft(upd.description);
  if (upd.regionId !== undefined) updateSet.regionId = orNullDraft(upd.regionId);
  if (upd.municipality !== undefined) updateSet.municipality = orNullDraft(upd.municipality);
  if (upd.pricePerUnit !== undefined) updateSet.pricePerUnit = numericStr(upd.pricePerUnit);
  if (upd.unitType !== undefined) updateSet.unitType = orNullDraft(upd.unitType);
  if (upd.minOrderQty !== undefined) updateSet.minOrderQty = numericStr(upd.minOrderQty);
  if (upd.availableStock !== undefined) updateSet.availableStock = numericStr(upd.availableStock);
  if (upd.priceNegotiable !== undefined) updateSet.priceNegotiable = upd.priceNegotiable;
  if (upd.supplyQtyPerPeriod !== undefined) updateSet.supplyQtyPerPeriod = numericStr(upd.supplyQtyPerPeriod);
  if (upd.supplyNotes !== undefined) updateSet.supplyNotes = upd.supplyNotes;
  if (upd.productionNotes !== undefined) updateSet.productionNotes = upd.productionNotes;
  if (upd.deliveryRegions !== undefined) updateSet.deliveryRegions = upd.deliveryRegions;
  if (upd.deliveryType !== undefined) updateSet.deliveryType = upd.deliveryType as InsertListing["deliveryType"];
  if (upd.deliveryRateMode !== undefined) updateSet.deliveryRateMode = upd.deliveryRateMode as InsertListing["deliveryRateMode"];
  if (upd.deliveryRates !== undefined) updateSet.deliveryRates = upd.deliveryRates;
  if (upd.supplyFrequency !== undefined) updateSet.supplyFrequency = upd.supplyFrequency as InsertListing["supplyFrequency"];
  if (upd.productionType !== undefined) updateSet.productionType = upd.productionType as InsertListing["productionType"];
  if (upd.feedType !== undefined) updateSet.feedType = upd.feedType as InsertListing["feedType"];
  await db.update(listingsTable).set(updateSet as Partial<typeof listingsTable.$inferInsert>).where(eq(listingsTable.id, params.data.listingId));
  res.json(UpdateListingDraftResponse.parse({ id: params.data.listingId, status: existing.status, updatedAt: new Date() }));
});

// ── POST /listings/:listingId/images — add image URL to listing ──
router.post("/listings/:listingId/images", requireRole("farmer"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = AddListingImageParams.safeParse(req.params);
  const body = AddListingImageBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const [existing] = await db.select().from(listingsTable).where(eq(listingsTable.id, params.data.listingId));
  if (!existing || existing.farmerId !== req.user.id) { res.status(403).json({ error: "Forbidden" }); return; }
  // For internal storage objects: verify this objectPath was issued to the current user
  // via a presigned upload request (pending_uploads table). Reject if not issued to them.
  if (body.data.url.includes("/api/storage/objects/")) {
    const objectPath = body.data.url.replace(/^.*\/api\/storage/, "");
    const [pendingUpload] = await db
      .select()
      .from(pendingUploadsTable)
      .where(and(
        eq(pendingUploadsTable.objectPath, objectPath),
        eq(pendingUploadsTable.userId, req.user.id),
        isNull(pendingUploadsTable.consumedAt),
      ));
    if (!pendingUpload || pendingUpload.expiresAt < new Date()) {
      res.status(403).json({ error: "Object not issued to this user or upload expired" });
      return;
    }
  }
  const [img] = await db.insert(listingImagesTable).values({
    id: crypto.randomUUID(),
    listingId: params.data.listingId,
    url: body.data.url,
    sortOrder: body.data.sortOrder ?? 0,
  }).returning();
  // Mark pending upload as consumed and set ACL.
  if (body.data.url.includes("/api/storage/objects/")) {
    const objectPath = body.data.url.replace(/^.*\/api\/storage/, "");
    await db
      .update(pendingUploadsTable)
      .set({ consumedAt: new Date() })
      .where(eq(pendingUploadsTable.objectPath, objectPath));
    await objectStorageService.trySetObjectEntityAclPolicy(objectPath, {
      owner: req.user.id,
      visibility: "public",
    }).catch(() => {});
  }
  res.status(201).json(AddListingImageResponse.parse({
    id: img.id,
    listingId: img.listingId,
    url: img.url,
    sortOrder: img.sortOrder ?? 0,
  }));
});

// ── POST /listings/:listingId/documents — add document to listing ──
router.post("/listings/:listingId/documents", requireRole("farmer"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = AddListingDocumentParams.safeParse(req.params);
  const body = AddListingDocumentBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const [existing] = await db.select().from(listingsTable).where(eq(listingsTable.id, params.data.listingId));
  if (!existing || existing.farmerId !== req.user.id) { res.status(403).json({ error: "Forbidden" }); return; }
  // For internal storage objects: verify this objectPath was issued to the current user
  // via a presigned upload request (pending_uploads table). Reject if not issued to them.
  if (body.data.url.includes("/api/storage/objects/")) {
    const objectPath = body.data.url.replace(/^.*\/api\/storage/, "");
    const [pendingUpload] = await db
      .select()
      .from(pendingUploadsTable)
      .where(and(
        eq(pendingUploadsTable.objectPath, objectPath),
        eq(pendingUploadsTable.userId, req.user.id),
        isNull(pendingUploadsTable.consumedAt),
      ));
    if (!pendingUpload || pendingUpload.expiresAt < new Date()) {
      res.status(403).json({ error: "Object not issued to this user or upload expired" });
      return;
    }
  }
  const [doc] = await db.insert(listingDocumentsTable).values({
    listingId: params.data.listingId,
    url: body.data.url,
    fileName: body.data.fileName,
    documentType: body.data.documentType as "license" | "lab_result" | "veterinary_cert" | "food_safety_cert" | "analysis_report" | "other",
  }).returning();
  // Mark pending upload as consumed and set ACL.
  if (body.data.url.includes("/api/storage/objects/")) {
    const objectPath = body.data.url.replace(/^.*\/api\/storage/, "");
    await db
      .update(pendingUploadsTable)
      .set({ consumedAt: new Date() })
      .where(eq(pendingUploadsTable.objectPath, objectPath));
    await objectStorageService.trySetObjectEntityAclPolicy(objectPath, {
      owner: req.user.id,
      visibility: "public",
    }).catch(() => {});
  }
  res.status(201).json(AddListingDocumentResponse.parse({
    id: doc.id,
    listingId: doc.listingId,
    url: doc.url,
    fileName: doc.fileName,
    documentType: doc.documentType,
  }));
});

// ── POST /listings/:listingId/upload-image — direct multer image upload (bypasses object storage) ──
router.post("/listings/:listingId/upload-image", requireRole("farmer"), upload.single("file"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  if (!req.file) { res.status(400).json({ error: "No file uploaded" }); return; }
  const { listingId } = req.params;
  const [existing] = await db.select().from(listingsTable).where(eq(listingsTable.id, listingId));
  if (!existing || existing.farmerId !== req.user.id) { res.status(403).json({ error: "Forbidden" }); return; }
  const sortOrder = parseInt((req.body as { sortOrder?: string }).sortOrder ?? "0") || 0;
  const url = bufToDataUrl(req.file.buffer, req.file.mimetype || "image/jpeg");
  const [img] = await db.insert(listingImagesTable).values({
    id: crypto.randomUUID(), listingId, url, sortOrder,
  }).returning();
  res.status(201).json({ id: img.id, listingId: img.listingId, url: img.url, sortOrder: img.sortOrder ?? 0 });
});

// ── POST /listings/:listingId/upload-document — direct multer document upload (bypasses object storage) ──
router.post("/listings/:listingId/upload-document", requireRole("farmer"), upload.single("file"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  if (!req.file) { res.status(400).json({ error: "No file uploaded" }); return; }
  const { listingId } = req.params;
  const [existing] = await db.select().from(listingsTable).where(eq(listingsTable.id, listingId));
  if (!existing || existing.farmerId !== req.user.id) { res.status(403).json({ error: "Forbidden" }); return; }
  const body = req.body as { documentType?: string; fileName?: string };
  const documentType = (body.documentType || "other") as "license" | "lab_result" | "veterinary_cert" | "food_safety_cert" | "analysis_report" | "other";
  const fileName = body.fileName || req.file.originalname || "document";
  const url = bufToDataUrl(req.file.buffer, req.file.mimetype || "application/octet-stream");
  const [doc] = await db.insert(listingDocumentsTable).values({
    listingId, url, fileName, documentType,
  }).returning();
  res.status(201).json({ id: doc.id, listingId: doc.listingId, url: doc.url, fileName: doc.fileName, documentType: doc.documentType });
});

export default router;
