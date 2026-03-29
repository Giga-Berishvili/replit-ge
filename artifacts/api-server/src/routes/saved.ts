import { Router, type IRouter, type Request, type Response } from "express";
import {
  db, savedListingsTable, savedSuppliersTable, listingsTable,
  listingImagesTable, usersTable, farmerProfilesTable, regionsTable,
  verificationRecordsTable,
} from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import {
  GetSavedItemsResponse,
  SaveSupplierParams, SaveSupplierResponse,
  UnsaveSupplierParams, UnsaveSupplierResponse,
} from "@workspace/api-zod";
import crypto from "crypto";

const router: IRouter = Router();

router.get("/saved", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const userId = req.user.id;

  const savedListingRows = await db
    .select()
    .from(savedListingsTable)
    .where(eq(savedListingsTable.userId, userId))
    .orderBy(desc(savedListingsTable.createdAt));

  const savedListingData = await Promise.all(
    savedListingRows.map(async (sl) => {
      const [listing] = await db.select().from(listingsTable).where(eq(listingsTable.id, sl.listingId));
      if (!listing) return null;
      const [farmer] = await db.select().from(usersTable).where(eq(usersTable.id, listing.farmerId));
      const [region] = listing.regionId
        ? await db.select().from(regionsTable).where(eq(regionsTable.id, listing.regionId))
        : [null];
      const [img] = await db.select().from(listingImagesTable).where(eq(listingImagesTable.listingId, listing.id));
      return {
        id: sl.id,
        listingId: sl.listingId,
        productName: listing.productName,
        farmerId: listing.farmerId,
        farmerName: farmer ? `${farmer.firstName ?? ""} ${farmer.lastName ?? ""}`.trim() || null : null,
        regionName: region?.name ?? null,
        pricePerUnit: listing.pricePerUnit ?? null,
        unitType: listing.unitType ?? null,
        imageUrl: img?.url ?? null,
        savedAt: sl.createdAt.toISOString(),
      };
    })
  );

  const savedSupplierRows = await db
    .select()
    .from(savedSuppliersTable)
    .where(eq(savedSuppliersTable.userId, userId))
    .orderBy(desc(savedSuppliersTable.createdAt));

  const savedSupplierData = await Promise.all(
    savedSupplierRows.map(async (ss) => {
      const [supplier] = await db.select().from(usersTable).where(eq(usersTable.id, ss.supplierId));
      const [farmerProfile] = await db.select().from(farmerProfilesTable).where(eq(farmerProfilesTable.userId, ss.supplierId));
      const [region] = farmerProfile?.regionId
        ? await db.select().from(regionsTable).where(eq(regionsTable.id, farmerProfile.regionId))
        : [null];
      const [verif] = await db.select().from(verificationRecordsTable).where(eq(verificationRecordsTable.userId, ss.supplierId));
      return {
        id: ss.id,
        supplierId: ss.supplierId,
        supplierName: supplier ? `${supplier.firstName ?? ""} ${supplier.lastName ?? ""}`.trim() || null : null,
        farmName: farmerProfile?.farmName ?? null,
        region: region?.name ?? null,
        verificationStatus: verif?.status ?? null,
        savedAt: ss.createdAt.toISOString(),
      };
    })
  );

  res.json(GetSavedItemsResponse.parse({
    savedListings: savedListingData.filter(Boolean),
    savedSuppliers: savedSupplierData,
  }));
});

router.post("/saved/suppliers/:supplierId", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [saveSupUserRecord] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, req.user.id));
  if (saveSupUserRecord?.role !== "restaurant") {
    res.status(403).json({ error: "Only restaurant users can save suppliers" });
    return;
  }
  const params = SaveSupplierParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const [existing] = await db.select().from(savedSuppliersTable)
    .where(and(eq(savedSuppliersTable.userId, req.user.id), eq(savedSuppliersTable.supplierId, params.data.supplierId)));
  if (!existing) {
    await db.insert(savedSuppliersTable).values({
      id: crypto.randomUUID(),
      userId: req.user.id,
      supplierId: params.data.supplierId,
    });
  }
  res.json(SaveSupplierResponse.parse({ success: true, saved: true }));
});

router.delete("/saved/suppliers/:supplierId", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [unsaveSupUserRecord] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, req.user.id));
  if (unsaveSupUserRecord?.role !== "restaurant") {
    res.status(403).json({ error: "Only restaurant users can unsave suppliers" });
    return;
  }
  const params = UnsaveSupplierParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  await db.delete(savedSuppliersTable)
    .where(and(eq(savedSuppliersTable.userId, req.user.id), eq(savedSuppliersTable.supplierId, params.data.supplierId)));
  res.json(UnsaveSupplierResponse.parse({ success: true }));
});

export default router;
