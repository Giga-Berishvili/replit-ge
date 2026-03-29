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
  res.json(GetFarmerProfileResponse.parse({
    ...profile,
    agricultureTypes: (profile.agricultureTypes as string[]) ?? [],
    productTypes: (profile.productTypes as string[]) ?? [],
  }));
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
  res.json(GetFarmerProfileByIdResponse.parse({
    ...profile,
    agricultureTypes: (profile.agricultureTypes as string[]) ?? [],
    productTypes: (profile.productTypes as string[]) ?? [],
  }));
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
  const allowed = ["profileImageUrl", "farmName", "bio", "phone", "address", "regionId", "municipalityId", "village", "agricultureTypes", "productTypes"];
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
  res.json(GetRestaurantProfileResponse.parse({
    ...profile,
    businessTypes: (profile.businessTypes as string[]) ?? [],
    preferredDeliveryRegions: (profile.preferredDeliveryRegions as string[]) ?? [],
    preferredCategories: (profile.preferredCategories as string[]) ?? [],
    operatingLocations: (profile.operatingLocations as string[]) ?? [],
  }));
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
  const allowed = ["logoUrl", "companyName", "legalName", "identificationCode", "phone", "businessTypes", "businessSize", "branchCount", "primaryRegionId", "preferredDeliveryRegions", "preferredCategories"];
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
  });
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
