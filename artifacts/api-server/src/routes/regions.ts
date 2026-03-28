import { Router, type IRouter, type Request, type Response } from "express";
import { db, regionsTable, municipalitiesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { ListRegionsResponse, ListMunicipalitiesParams, ListMunicipalitiesResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/regions", async (req: Request, res: Response) => {
  const regions = await db.select().from(regionsTable).orderBy(regionsTable.sortOrder);
  res.json(ListRegionsResponse.parse({ regions }));
});

router.get("/regions/:regionId/municipalities", async (req: Request, res: Response) => {
  const params = ListMunicipalitiesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const municipalities = await db.select().from(municipalitiesTable)
    .where(eq(municipalitiesTable.regionId, params.data.regionId))
    .orderBy(municipalitiesTable.sortOrder);
  res.json(ListMunicipalitiesResponse.parse({ municipalities }));
});

export default router;
