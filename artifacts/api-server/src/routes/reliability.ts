import { Router, type IRouter, type Request, type Response } from "express";
import { db, supplierReliabilityMetrics } from "@workspace/db";
import { eq } from "drizzle-orm";
import { recalculateReliabilityScore, getLabelForScore, DEFAULT_WEIGHTS } from "../lib/reliabilityScore";

const router: IRouter = Router();

// GET /reliability/:userId — fetch cached score (or compute on first request)
router.get("/reliability/:userId", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { userId } = req.params;

  let [record] = await db.select().from(supplierReliabilityMetrics)
    .where(eq(supplierReliabilityMetrics.userId, userId));

  if (!record) {
    // Compute on first fetch
    const score = await recalculateReliabilityScore(userId);
    [record] = await db.select().from(supplierReliabilityMetrics)
      .where(eq(supplierReliabilityMetrics.userId, userId));
    if (!record) {
      res.json(buildResponse(userId, score));
      return;
    }
  }

  const compositeScore = record.compositeScore ?? 0;
  const label = getLabelForScore(compositeScore);

  res.json({
    userId,
    compositeScore,
    meetsMinimumThreshold: record.meetsMinimumThreshold,
    label: label.label,
    labelKa: label.labelKa,
    labelColor: label.color,
    labelBg: label.bgColor,
    breakdown: {
      deliveryReliability: {
        score: Number(record.deliveryReliabilityScore ?? 0),
        weight: DEFAULT_WEIGHTS.deliveryReliability,
        rawCompleted: record.completedContracts,
        rawCancelled: record.cancelledContracts,
      },
      timeliness: {
        score: Number(record.timelinessScore ?? 0),
        weight: DEFAULT_WEIGHTS.timeliness,
        onTime: record.onTimeDeliveries,
        late: record.lateDeliveries,
      },
      rating: {
        score: Number(record.ratingScore ?? 0),
        weight: DEFAULT_WEIGHTS.rating,
        average: record.ratingCount > 0 ? Math.round((Number(record.ratingSum) / record.ratingCount) * 10) / 10 : null,
        count: record.ratingCount,
      },
      responseSpeed: {
        score: Number(record.responseSpeedScore ?? 0),
        weight: DEFAULT_WEIGHTS.responseSpeed,
        avgMinutes: record.responseCount > 0 ? Math.round(record.totalResponseTimeMinutes / record.responseCount) : null,
      },
      contractCompletion: {
        score: Number(record.contractCompletionScore ?? 0),
        weight: DEFAULT_WEIGHTS.contractCompletion,
        completed: record.completedContracts,
        total: record.totalContracts,
      },
    },
    lastCalculatedAt: record.lastCalculatedAt?.toISOString() ?? null,
  });
});

// POST /reliability/:userId/recalculate — force recalculation (self or admin)
router.post("/reliability/:userId/recalculate", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { userId } = req.params;

  const result = await recalculateReliabilityScore(userId);
  const label = getLabelForScore(result.compositeScore);

  res.json({
    success: true,
    compositeScore: result.compositeScore,
    meetsMinimumThreshold: result.meetsMinimumThreshold,
    label: label.labelKa,
  });
});

function buildResponse(userId: string, score: ReturnType<typeof Object.assign>) {
  return {
    userId,
    compositeScore: (score as { compositeScore: number }).compositeScore,
    meetsMinimumThreshold: (score as { meetsMinimumThreshold: boolean }).meetsMinimumThreshold,
  };
}

export default router;
