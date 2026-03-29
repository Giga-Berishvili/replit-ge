import { Router, type IRouter, type Request, type Response } from "express";
import {
  db, priceReferencesTable, productsTable, productCategoriesTable, regionsTable, usersTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { GetMarketPricesQueryParams } from "@workspace/api-zod";
import crypto from "crypto";

const router: IRouter = Router();

async function isAdmin(userId: string): Promise<boolean> {
  const [u] = await db.select({ isAdmin: usersTable.isAdmin }).from(usersTable).where(eq(usersTable.id, userId));
  return !!u?.isAdmin;
}

// ── GET /market-prices ─────────────────────────────────────────────────────────
router.get("/market-prices", async (req: Request, res: Response) => {
  const q = GetMarketPricesQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "Invalid params" }); return; }

  const conditions = [];
  if (q.data.productId) conditions.push(eq(priceReferencesTable.productId, q.data.productId));
  if (q.data.categoryId) conditions.push(eq(priceReferencesTable.categoryId, q.data.categoryId));
  if (q.data.regionId) conditions.push(eq(priceReferencesTable.regionId, q.data.regionId));

  const prices = conditions.length > 0
    ? await db.select().from(priceReferencesTable).where(and(...conditions))
    : await db.select().from(priceReferencesTable);

  res.json({
    prices: prices.map(p => ({
      id: p.id,
      productId: p.productId ?? null,
      categoryId: p.categoryId ?? null,
      regionId: p.regionId ?? null,
      unit: p.unit,
      minPrice: p.minPrice.toString(),
      maxPrice: p.maxPrice.toString(),
      avgPrice: p.avgPrice.toString(),
      dataSource: p.dataSource ?? null,
      notes: p.notes ?? null,
      validFrom: p.validFrom.toISOString(),
      validUntil: p.validUntil?.toISOString() ?? null,
    })),
  });
});

// ── GET /admin/market-prices — enriched list for admin UI ──────────────────────
router.get("/admin/market-prices", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  if (!await isAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }

  const prices = await db.select().from(priceReferencesTable).orderBy(priceReferencesTable.createdAt);
  const products = await db.select().from(productsTable);
  const categories = await db.select().from(productCategoriesTable);
  const regions = await db.select().from(regionsTable);

  const productMap = Object.fromEntries(products.map(p => [p.id, p.nameKa]));
  const categoryMap = Object.fromEntries(categories.map(c => [c.id, c.nameKa]));
  const regionMap = Object.fromEntries(regions.map(r => [r.id, r.nameKa]));

  res.json({
    prices: prices.map(p => ({
      id: p.id,
      productId: p.productId ?? null,
      productName: p.productId ? (productMap[p.productId] ?? p.productId) : null,
      categoryId: p.categoryId ?? null,
      categoryName: p.categoryId ? (categoryMap[p.categoryId] ?? p.categoryId) : null,
      regionId: p.regionId ?? null,
      regionName: p.regionId ? (regionMap[p.regionId] ?? p.regionId) : "ეროვნული",
      unit: p.unit,
      minPrice: Number(p.minPrice),
      avgPrice: Number(p.avgPrice),
      maxPrice: Number(p.maxPrice),
      dataSource: p.dataSource ?? null,
      notes: p.notes ?? null,
      validFrom: p.validFrom.toISOString(),
      validUntil: p.validUntil?.toISOString() ?? null,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    })),
    products: products.map(p => ({ id: p.id, name: p.nameKa, categoryId: p.categoryId })),
    categories: categories.map(c => ({ id: c.id, name: c.nameKa })),
    regions: regions.map(r => ({ id: r.id, name: r.nameKa })),
  });
});

// ── POST /admin/market-prices ──────────────────────────────────────────────────
router.post("/admin/market-prices", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  if (!await isAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }

  const { productId, categoryId, regionId, unit, minPrice, avgPrice, maxPrice, dataSource, notes, validFrom, validUntil } = req.body;
  if (!unit || minPrice == null || avgPrice == null || maxPrice == null) {
    res.status(400).json({ error: "unit, minPrice, avgPrice, maxPrice required" }); return;
  }

  const [row] = await db.insert(priceReferencesTable).values({
    id: crypto.randomUUID(),
    productId: productId || null,
    categoryId: categoryId || null,
    regionId: regionId || null,
    unit,
    minPrice: String(minPrice),
    avgPrice: String(avgPrice),
    maxPrice: String(maxPrice),
    dataSource: dataSource || null,
    notes: notes || null,
    validFrom: validFrom ? new Date(validFrom) : new Date(),
    validUntil: validUntil ? new Date(validUntil) : null,
  }).returning();

  res.status(201).json({ success: true, id: row.id });
});

// ── PATCH /admin/market-prices/:id ────────────────────────────────────────────
router.patch("/admin/market-prices/:id", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  if (!await isAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }

  const { id } = req.params;
  const { productId, categoryId, regionId, unit, minPrice, avgPrice, maxPrice, dataSource, notes, validFrom, validUntil } = req.body;

  await db.update(priceReferencesTable).set({
    productId: productId ?? null,
    categoryId: categoryId ?? null,
    regionId: regionId ?? null,
    unit,
    minPrice: String(minPrice),
    avgPrice: String(avgPrice),
    maxPrice: String(maxPrice),
    dataSource: dataSource || null,
    notes: notes || null,
    validFrom: validFrom ? new Date(validFrom) : new Date(),
    validUntil: validUntil ? new Date(validUntil) : null,
    updatedAt: new Date(),
  }).where(eq(priceReferencesTable.id, id));

  res.json({ success: true });
});

// ── DELETE /admin/market-prices/:id ───────────────────────────────────────────
router.delete("/admin/market-prices/:id", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  if (!await isAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }

  await db.delete(priceReferencesTable).where(eq(priceReferencesTable.id, req.params.id));
  res.json({ success: true });
});

export default router;
