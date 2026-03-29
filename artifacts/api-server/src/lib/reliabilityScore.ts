import {
  db, contractsTable, reviewsTable, conversationsTable, messagesTable,
  supplierReliabilityMetrics,
} from "@workspace/db";
import { eq, and, or, desc } from "drizzle-orm";

export interface ReliabilityWeights {
  deliveryReliability: number;
  timeliness: number;
  rating: number;
  responseSpeed: number;
  contractCompletion: number;
}

export const DEFAULT_WEIGHTS: ReliabilityWeights = {
  deliveryReliability: 0.35,
  timeliness: 0.20,
  rating: 0.20,
  responseSpeed: 0.10,
  contractCompletion: 0.15,
};

// Minimum interactions before showing score
const MIN_THRESHOLD_CONTRACTS = 1;
const MIN_THRESHOLD_RATINGS = 3;

export interface ReliabilityScoreResult {
  compositeScore: number;
  deliveryReliabilityScore: number;
  timelinessScore: number;
  ratingScore: number;
  responseSpeedScore: number;
  contractCompletionScore: number;
  meetsMinimumThreshold: boolean;
  totalContracts: number;
  completedContracts: number;
  cancelledContracts: number;
  onTimeDeliveries: number;
  lateDeliveries: number;
  ratingCount: number;
  ratingAverage: number | null;
  avgResponseTimeMinutes: number | null;
}

function scoreDeliveryReliability(completed: number, cancelled: number): number {
  const total = completed + cancelled;
  if (total === 0) return 50;
  return Math.round((completed / total) * 100);
}

function scoreTimeliness(onTime: number, late: number, completed: number): number {
  const tracked = onTime + late;
  if (tracked === 0) {
    // No delivery date tracking — use completed ratio as proxy
    return completed > 0 ? 75 : 50;
  }
  return Math.round((onTime / tracked) * 100);
}

function scoreRating(ratingSum: number, ratingCount: number): number {
  if (ratingCount === 0) return 50;
  const avg = ratingSum / ratingCount;
  return Math.round((avg / 5) * 100);
}

function scoreResponseSpeed(avgMinutes: number | null): number {
  if (avgMinutes === null) return 70; // no data, neutral
  const hours = avgMinutes / 60;
  // 0h = 100, 2h = 90, 6h = 70, 12h = 50, 24h = 30, 48h+ = 0
  if (hours <= 0) return 100;
  if (hours <= 2) return Math.round(100 - hours * 5);
  if (hours <= 6) return Math.round(90 - (hours - 2) * 5);
  if (hours <= 12) return Math.round(70 - (hours - 6) * (20 / 6));
  if (hours <= 24) return Math.round(50 - (hours - 12) * (20 / 12));
  if (hours <= 48) return Math.round(30 - (hours - 24) * (30 / 24));
  return 0;
}

function scoreContractCompletion(completed: number, total: number): number {
  if (total === 0) return 50;
  return Math.round((completed / total) * 100);
}

export async function recalculateReliabilityScore(
  userId: string,
  weights: ReliabilityWeights = DEFAULT_WEIGHTS,
): Promise<ReliabilityScoreResult> {
  // Load all contracts where this user is seller
  const contracts = await db.select().from(contractsTable)
    .where(eq(contractsTable.sellerId, userId));

  const totalContracts = contracts.length;
  const completedContracts = contracts.filter(c => c.status === "both_approved").length;
  const cancelledContracts = contracts.filter(c => c.status === "cancelled").length;

  // Timeliness: contracts completed before/on their deliveryStartDate
  let onTimeDeliveries = 0;
  let lateDeliveries = 0;
  for (const c of contracts) {
    if (c.status !== "both_approved" || !c.deliveryStartDate) continue;
    const deliveryDate = new Date(c.deliveryStartDate);
    if (!isNaN(deliveryDate.getTime())) {
      const completedAt = c.updatedAt ?? c.createdAt;
      // Add 3-day grace period
      const deadline = new Date(deliveryDate.getTime() + 3 * 24 * 60 * 60 * 1000);
      if (completedAt <= deadline) {
        onTimeDeliveries++;
      } else {
        lateDeliveries++;
      }
    }
  }

  // Load reviews (ratings)
  const reviews = await db.select().from(reviewsTable)
    .where(and(eq(reviewsTable.revieweeId, userId), eq(reviewsTable.moderationStatus, "approved")));
  const ratingCount = reviews.length;
  const ratingSum = reviews.reduce((s, r) => s + r.rating, 0);

  // Load response times
  // Get all conversations where this user is the farmer
  const farmerConvs = await db.select().from(conversationsTable)
    .where(eq(conversationsTable.farmerId, userId));

  let totalResponseMinutes = 0;
  let responseCount = 0;

  for (const conv of farmerConvs) {
    // Get messages sorted by created_at
    const msgs = await db.select().from(messagesTable)
      .where(eq(messagesTable.conversationId, conv.id))
      .orderBy(desc(messagesTable.createdAt));

    // Find the first non-farmer message, then the first farmer reply after it
    const sorted = msgs.reverse(); // ascending
    let firstIncomingAt: Date | null = null;
    let firstReplyAt: Date | null = null;

    for (const msg of sorted) {
      if (msg.senderId !== userId && !firstIncomingAt) {
        firstIncomingAt = msg.createdAt;
      } else if (msg.senderId === userId && firstIncomingAt && !firstReplyAt) {
        firstReplyAt = msg.createdAt;
        break;
      }
    }

    if (firstIncomingAt && firstReplyAt) {
      const diffMs = firstReplyAt.getTime() - firstIncomingAt.getTime();
      const diffMins = Math.max(0, Math.round(diffMs / 60000));
      totalResponseMinutes += diffMins;
      responseCount++;
    }
  }

  const avgResponseTimeMinutes = responseCount > 0 ? Math.round(totalResponseMinutes / responseCount) : null;

  // Compute sub-scores
  const deliveryReliabilityScore = scoreDeliveryReliability(completedContracts, cancelledContracts);
  const timelinessScore = scoreTimeliness(onTimeDeliveries, lateDeliveries, completedContracts);
  const ratingScore = scoreRating(ratingSum, ratingCount);
  const responseSpeedScore = scoreResponseSpeed(avgResponseTimeMinutes);
  const contractCompletionScore = scoreContractCompletion(completedContracts, totalContracts);

  const compositeScore = Math.round(
    deliveryReliabilityScore * weights.deliveryReliability +
    timelinessScore * weights.timeliness +
    ratingScore * weights.rating +
    responseSpeedScore * weights.responseSpeed +
    contractCompletionScore * weights.contractCompletion,
  );

  const meetsMinimumThreshold =
    completedContracts >= MIN_THRESHOLD_CONTRACTS || ratingCount >= MIN_THRESHOLD_RATINGS;

  const result: ReliabilityScoreResult = {
    compositeScore,
    deliveryReliabilityScore,
    timelinessScore,
    ratingScore,
    responseSpeedScore,
    contractCompletionScore,
    meetsMinimumThreshold,
    totalContracts,
    completedContracts,
    cancelledContracts,
    onTimeDeliveries,
    lateDeliveries,
    ratingCount,
    ratingAverage: ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : null,
    avgResponseTimeMinutes,
  };

  // Upsert into DB
  const existing = await db.select().from(supplierReliabilityMetrics)
    .where(eq(supplierReliabilityMetrics.userId, userId));

  const now = new Date();
  const payload = {
    userId,
    totalContracts,
    completedContracts,
    cancelledContracts,
    onTimeDeliveries,
    lateDeliveries,
    totalResponseTimeMinutes: totalResponseMinutes,
    responseCount,
    ratingSum: String(ratingSum),
    ratingCount,
    compositeScore,
    deliveryReliabilityScore: String(deliveryReliabilityScore),
    timelinessScore: String(timelinessScore),
    ratingScore: String(ratingScore),
    responseSpeedScore: String(responseSpeedScore),
    contractCompletionScore: String(contractCompletionScore),
    meetsMinimumThreshold,
    lastCalculatedAt: now,
    updatedAt: now,
  };

  if (existing.length > 0) {
    await db.update(supplierReliabilityMetrics).set(payload)
      .where(eq(supplierReliabilityMetrics.userId, userId));
  } else {
    await db.insert(supplierReliabilityMetrics).values({ ...payload, createdAt: now });
  }

  return result;
}

export function getLabelForScore(score: number): {
  label: string;
  labelKa: string;
  color: string;
  bgColor: string;
} {
  if (score >= 85) return { label: "Excellent", labelKa: "შესანიშნავი", color: "text-emerald-700", bgColor: "bg-emerald-100" };
  if (score >= 70) return { label: "Good", labelKa: "კარგი", color: "text-blue-700", bgColor: "bg-blue-100" };
  if (score >= 50) return { label: "Average", labelKa: "საშუალო", color: "text-amber-700", bgColor: "bg-amber-100" };
  return { label: "Low", labelKa: "დაბალი", color: "text-red-700", bgColor: "bg-red-100" };
}
