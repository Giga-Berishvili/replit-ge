import { Router, type IRouter, type Request, type Response } from "express";
import { db, farmerProfilesTable, restaurantProfilesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import {
  GetFarmerProfileResponse,
  UpsertFarmerProfileBody,
  UpsertFarmerProfileResponse,
  GetFarmerProfileByIdParams,
  GetFarmerProfileByIdResponse,
  GetRestaurantProfileResponse,
  UpsertRestaurantProfileBody,
  UpsertRestaurantProfileResponse,
} from "@workspace/api-zod";
import crypto from "crypto";

const router: IRouter = Router();

function calcFarmerCompleteness(profile: Record<string, unknown>): number {
  const fields = ["farmName", "bio", "phone", "address", "regionId", "profileImageUrl"];
  const arrays = ["agricultureTypes", "productTypes"];
  let score = 0;
  for (const f of fields) if (profile[f]) score += 10;
  for (const a of arrays) if (Array.isArray(profile[a]) && (profile[a] as unknown[]).length > 0) score += 15;
  return Math.min(score, 100);
}

function calcRestaurantCompleteness(profile: Record<string, unknown>): number {
  const fields = ["companyName", "legalName", "identificationCode", "phone", "primaryRegionId", "logoUrl"];
  const arrays = ["businessTypes", "preferredDeliveryRegions"];
  let score = 0;
  for (const f of fields) if (profile[f]) score += 12;
  for (const a of arrays) if (Array.isArray(profile[a]) && (profile[a] as unknown[]).length > 0) score += 10;
  return Math.min(score, 100);
}

router.get("/profiles/farmer", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [profile] = await db.select().from(farmerProfilesTable).where(eq(farmerProfilesTable.userId, req.user.id));
  if (!profile) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }
  const parsed = GetFarmerProfileResponse.parse({
    ...profile,
    agricultureTypes: (profile.agricultureTypes as string[]) ?? [],
    productTypes: (profile.productTypes as string[]) ?? [],
  });
  res.json({ ...parsed, galleryImages: (profile.galleryImages as string[]) ?? [] });
});

router.post("/profiles/farmer", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const parsed = UpsertFarmerProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid data" });
    return;
  }
  const data = parsed.data;
  const completenessScore = calcFarmerCompleteness(data as Record<string, unknown>);
  const [existing] = await db.select().from(farmerProfilesTable).where(eq(farmerProfilesTable.userId, req.user.id));
  let profile;
  if (existing) {
    [profile] = await db.update(farmerProfilesTable).set({ ...data, completenessScore, updatedAt: new Date() })
      .where(eq(farmerProfilesTable.userId, req.user.id)).returning();
  } else {
    [profile] = await db.insert(farmerProfilesTable).values({
      id: crypto.randomUUID(),
      userId: req.user.id,
      ...data,
      completenessScore,
    }).returning();
  }
  res.json(UpsertFarmerProfileResponse.parse({
    ...profile,
    agricultureTypes: (profile.agricultureTypes as string[]) ?? [],
    productTypes: (profile.productTypes as string[]) ?? [],
  }));
});

router.get("/profiles/farmer/:userId", async (req: Request, res: Response) => {
  const params = GetFarmerProfileByIdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const [profile] = await db.select().from(farmerProfilesTable).where(eq(farmerProfilesTable.userId, params.data.userId));
  if (!profile) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }
  const parsed = GetFarmerProfileByIdResponse.parse({
    ...profile,
    agricultureTypes: (profile.agricultureTypes as string[]) ?? [],
    productTypes: (profile.productTypes as string[]) ?? [],
  });
  res.json({ ...parsed, galleryImages: (profile.galleryImages as string[]) ?? [] });
});

router.patch("/profiles/farmer", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [existing] = await db.select().from(farmerProfilesTable).where(eq(farmerProfilesTable.userId, req.user.id));
  if (!existing) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }
  const allowed = ["profileImageUrl", "galleryImages", "farmName", "bio", "phone", "address", "regionId", "municipalityId", "village", "agricultureTypes", "productTypes"];
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  for (const key of allowed) {
    if (key in req.body) patch[key] = req.body[key];
  }
  const completenessScore = calcFarmerCompleteness({ ...existing, ...patch } as Record<string, unknown>);
  const [profile] = await db.update(farmerProfilesTable)
    .set({ ...patch, completenessScore } as Parameters<typeof db.update>[0])
    .where(eq(farmerProfilesTable.userId, req.user.id))
    .returning();
  res.json({ success: true, profileImageUrl: profile.profileImageUrl, completenessScore: profile.completenessScore });
});

router.get("/profiles/restaurant", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [profile] = await db.select().from(restaurantProfilesTable).where(eq(restaurantProfilesTable.userId, req.user.id));
  if (!profile) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }
  const parsed = GetRestaurantProfileResponse.parse({
    ...profile,
    businessTypes: (profile.businessTypes as string[]) ?? [],
    preferredDeliveryRegions: (profile.preferredDeliveryRegions as string[]) ?? [],
    preferredCategories: (profile.preferredCategories as string[]) ?? [],
    operatingLocations: (profile.operatingLocations as string[]) ?? [],
  });
  res.json({ ...parsed, galleryImages: (profile.galleryImages as string[]) ?? [] });
});

router.patch("/profiles/restaurant", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [existing] = await db.select().from(restaurantProfilesTable).where(eq(restaurantProfilesTable.userId, req.user.id));
  if (!existing) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }
  const allowed = ["logoUrl", "galleryImages", "companyName", "legalName", "identificationCode", "phone", "businessTypes", "businessSize", "branchCount", "primaryRegionId", "preferredDeliveryRegions", "preferredCategories"];
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  for (const key of allowed) {
    if (key in req.body) patch[key] = req.body[key];
  }
  const completenessScore = calcRestaurantCompleteness({ ...existing, ...patch } as Record<string, unknown>);
  const [profile] = await db.update(restaurantProfilesTable)
    .set({ ...patch, completenessScore } as Parameters<typeof db.update>[0])
    .where(eq(restaurantProfilesTable.userId, req.user.id))
    .returning();
  res.json({ success: true, logoUrl: profile.logoUrl, completenessScore: profile.completenessScore });
});

router.get("/profiles/restaurant/:userId", async (req: Request, res: Response) => {
  const { userId } = req.params;
  if (!userId) {
    res.status(400).json({ error: "userId required" });
    return;
  }
  const [profile] = await db.select().from(restaurantProfilesTable).where(eq(restaurantProfilesTable.userId, userId));
  if (!profile) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }
  res.json({
    ...profile,
    businessTypes: (profile.businessTypes as string[]) ?? [],
    preferredDeliveryRegions: (profile.preferredDeliveryRegions as string[]) ?? [],
    preferredCategories: (profile.preferredCategories as string[]) ?? [],
    operatingLocations: (profile.operatingLocations as string[]) ?? [],
    galleryImages: (profile.galleryImages as string[]) ?? [],
  });
});

// ── POST /profiles/gallery — add an image to the current user's gallery ────────
router.post("/profiles/gallery", async (req: Request, res: Response) => {
  if (!req.isAuthenticated() || !req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { imageUrl } = req.body as { imageUrl?: string };
  if (!imageUrl || typeof imageUrl !== "string") {
    res.status(400).json({ error: "imageUrl required" });
    return;
  }
  const role = req.user.role;
  const MAX_GALLERY = 12;
  if (role === "farmer") {
    const [profile] = await db.select().from(farmerProfilesTable).where(eq(farmerProfilesTable.userId, req.user.id));
    if (!profile) { res.status(404).json({ error: "Profile not found" }); return; }
    const current = (profile.galleryImages as string[]) ?? [];
    if (current.length >= MAX_GALLERY) { res.status(400).json({ error: "Gallery limit reached" }); return; }
    const updated = [...current, imageUrl];
    await db.update(farmerProfilesTable).set({ galleryImages: updated, updatedAt: new Date() }).where(eq(farmerProfilesTable.userId, req.user.id));
    res.json({ galleryImages: updated });
  } else if (role === "restaurant") {
    const [profile] = await db.select().from(restaurantProfilesTable).where(eq(restaurantProfilesTable.userId, req.user.id));
    if (!profile) { res.status(404).json({ error: "Profile not found" }); return; }
    const current = (profile.galleryImages as string[]) ?? [];
    if (current.length >= MAX_GALLERY) { res.status(400).json({ error: "Gallery limit reached" }); return; }
    const updated = [...current, imageUrl];
    await db.update(restaurantProfilesTable).set({ galleryImages: updated, updatedAt: new Date() }).where(eq(restaurantProfilesTable.userId, req.user.id));
    res.json({ galleryImages: updated });
  } else {
    res.status(403).json({ error: "Only farmers and restaurants can manage gallery" });
  }
});

// ── DELETE /profiles/gallery — remove an image from the current user's gallery ─
router.delete("/profiles/gallery", async (req: Request, res: Response) => {
  if (!req.isAuthenticated() || !req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { imageUrl } = req.body as { imageUrl?: string };
  if (!imageUrl || typeof imageUrl !== "string") {
    res.status(400).json({ error: "imageUrl required" });
    return;
  }
  const role = req.user.role;
  if (role === "farmer") {
    const [profile] = await db.select().from(farmerProfilesTable).where(eq(farmerProfilesTable.userId, req.user.id));
    if (!profile) { res.status(404).json({ error: "Profile not found" }); return; }
    const updated = ((profile.galleryImages as string[]) ?? []).filter(u => u !== imageUrl);
    await db.update(farmerProfilesTable).set({ galleryImages: updated, updatedAt: new Date() }).where(eq(farmerProfilesTable.userId, req.user.id));
    res.json({ galleryImages: updated });
  } else if (role === "restaurant") {
    const [profile] = await db.select().from(restaurantProfilesTable).where(eq(restaurantProfilesTable.userId, req.user.id));
    if (!profile) { res.status(404).json({ error: "Profile not found" }); return; }
    const updated = ((profile.galleryImages as string[]) ?? []).filter(u => u !== imageUrl);
    await db.update(restaurantProfilesTable).set({ galleryImages: updated, updatedAt: new Date() }).where(eq(restaurantProfilesTable.userId, req.user.id));
    res.json({ galleryImages: updated });
  } else {
    res.status(403).json({ error: "Only farmers and restaurants can manage gallery" });
  }
});

router.post("/profiles/restaurant", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const parsed = UpsertRestaurantProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid data" });
    return;
  }
  const data = parsed.data;
  const completenessScore = calcRestaurantCompleteness(data as Record<string, unknown>);
  const [existing] = await db.select().from(restaurantProfilesTable).where(eq(restaurantProfilesTable.userId, req.user.id));
  const businessSize = data.businessSize as "small" | "medium" | "large" | undefined | null;
  let profile;
  if (existing) {
    [profile] = await db.update(restaurantProfilesTable).set({ ...data, businessSize, completenessScore, updatedAt: new Date() })
      .where(eq(restaurantProfilesTable.userId, req.user.id)).returning();
  } else {
    [profile] = await db.insert(restaurantProfilesTable).values({
      id: crypto.randomUUID(),
      userId: req.user.id,
      ...data,
      businessSize,
      completenessScore,
    }).returning();
  }
  res.json(UpsertRestaurantProfileResponse.parse({
    ...profile,
    businessTypes: (profile.businessTypes as string[]) ?? [],
    preferredDeliveryRegions: (profile.preferredDeliveryRegions as string[]) ?? [],
    preferredCategories: (profile.preferredCategories as string[]) ?? [],
    operatingLocations: (profile.operatingLocations as string[]) ?? [],
  }));
});

export default router;
