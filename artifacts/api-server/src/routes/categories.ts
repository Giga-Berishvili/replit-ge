import { Router, type IRouter, type Request, type Response } from "express";
import { db, productCategoriesTable, productsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { ListCategoriesResponse, ListProductsByCategoryParams, ListProductsByCategoryResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/categories", async (req: Request, res: Response) => {
  const categories = await db.select().from(productCategoriesTable).orderBy(productCategoriesTable.sortOrder);
  res.json(ListCategoriesResponse.parse({ categories }));
});

router.get("/categories/:categoryId/products", async (req: Request, res: Response) => {
  const params = ListProductsByCategoryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const products = await db.select().from(productsTable)
    .where(eq(productsTable.categoryId, params.data.categoryId))
    .orderBy(productsTable.sortOrder);
  res.json(ListProductsByCategoryResponse.parse({ products }));
});

export default router;
