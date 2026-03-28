import { Router, type IRouter, type Request, type Response } from "express";
import { db, priceReferencesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { GetMarketPricesQueryParams, GetMarketPricesResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/market-prices", async (req: Request, res: Response) => {
  const q = GetMarketPricesQueryParams.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const conditions = [];
  if (q.data.productId) conditions.push(eq(priceReferencesTable.productId, q.data.productId));
  if (q.data.categoryId) conditions.push(eq(priceReferencesTable.categoryId, q.data.categoryId));
  if (q.data.regionId) conditions.push(eq(priceReferencesTable.regionId, q.data.regionId));

  const prices = conditions.length > 0
    ? await db.select().from(priceReferencesTable).where(and(...conditions))
    : await db.select().from(priceReferencesTable);

  res.json(GetMarketPricesResponse.parse({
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
      validFrom: p.validFrom.toISOString(),
    })),
  }));
});

export default router;
