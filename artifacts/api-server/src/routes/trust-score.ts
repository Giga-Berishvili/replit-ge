/**
 * Profile Trust Score
 *
 * Unified 0-100 trust metric combining:
 *   verification  25%
 *   reliability   30%   (existing composite score)
 *   rating        20%   (average star rating)
 *   completeness  15%   (profile completeness %)
 *   activity      10%   (recent listings + conversations)
 *
 * Anti-abuse: full label requires minimum data (1+ contract AND 2+ ratings).
 */
import { Router, type Request, type Response } from "express";
import { db, verificationRecordsTable, supplierReliabilityMetrics,
         farmerProfilesTable, restaurantProfilesTable,
         listingsTable, conversationsTable, usersTable } from "@workspace/db";
import { eq, and, gte, or, sql } from "drizzle-orm";

const router = Router();

// ── Weight constants ──────────────────────────────────────────────────────────
const W_VERIFICATION  = 0.25;
const W_RELIABILITY   = 0.30;
const W_RATING        = 0.20;
const W_COMPLETENESS  = 0.15;
const W_ACTIVITY      = 0.10;

// ── Minimum data thresholds ───────────────────────────────────────────────────
const MIN_CONTRACTS_FOR_FULL = 1;
const MIN_RATINGS_FOR_FULL   = 2;

// ── Helpers ───────────────────────────────────────────────────────────────────

function verificationSubScore(status: string | null): { score: number; label: string } {
  switch (status) {
    case "verified":      return { score: 100, label: "ვერიფიცირებული" };
    case "under_review":  return { score: 70,  label: "განხილვაში" };
    case "pending":       return { score: 40,  label: "მომლოდინე" };
    default:              return { score: 0,   label: "დაუდასტურებელი" };
  }
}

function activitySubScore(listingCount: number, convCount: number): number {
  const pts = Math.min(45, listingCount * 15) + Math.min(55, convCount * 5);
  return Math.min(100, pts);
}

export function getTrustLabel(score: number): {
  label: string; labelKa: string; color: string; bg: string; border: string;
} {
  if (score >= 80) return {
    label: "Highly Trusted", labelKa: "მაღალი ნდობა",
    color: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-200",
  };
  if (score >= 60) return {
    label: "Trusted", labelKa: "სანდო",
    color: "text-blue-700", bg: "bg-blue-50", border: "border-blue-200",
  };
  if (score >= 40) return {
    label: "Moderate", labelKa: "საშუალო",
    color: "text-amber-700", bg: "bg-amber-50", border: "border-amber-200",
  };
  return {
    label: "Low Trust", labelKa: "დაბალი ნდობა",
    color: "text-rose-700", bg: "bg-rose-50", border: "border-rose-200",
  };
}

// ── Route ─────────────────────────────────────────────────────────────────────

router.get("/trust-score/:userId", async (req: Request, res: Response) => {
  // Public endpoint — trust score is a public metric visible on listings and profiles

  const { userId } = req.params;
  const ninetyDaysAgo = new Date(Date.now() - 90 * 86400000);

  // Parallel data fetch
  const [
    userRow,
    verifRecord,
    reliabilityRecord,
    farmerProfileRow,
    restaurantProfileRow,
    activityCounts,
  ] = await Promise.all([
    // User role
    db.select({ role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1),

    // Verification status
    db.select({ status: verificationRecordsTable.status })
      .from(verificationRecordsTable)
      .where(eq(verificationRecordsTable.userId, userId))
      .limit(1),

    // Reliability metrics (cached score + rating info)
    db.select({
      compositeScore: supplierReliabilityMetrics.compositeScore,
      ratingScore: supplierReliabilityMetrics.ratingScore,
      ratingSum: supplierReliabilityMetrics.ratingSum,
      ratingCount: supplierReliabilityMetrics.ratingCount,
      totalContracts: supplierReliabilityMetrics.totalContracts,
      completedContracts: supplierReliabilityMetrics.completedContracts,
      meetsMinimumThreshold: supplierReliabilityMetrics.meetsMinimumThreshold,
    })
      .from(supplierReliabilityMetrics)
      .where(eq(supplierReliabilityMetrics.userId, userId))
      .limit(1),

    // Farmer profile completeness
    db.select({ completenessScore: farmerProfilesTable.completenessScore })
      .from(farmerProfilesTable)
      .where(eq(farmerProfilesTable.userId, userId))
      .limit(1),

    // Restaurant profile completeness
    db.select({ completenessScore: restaurantProfilesTable.completenessScore })
      .from(restaurantProfilesTable)
      .where(eq(restaurantProfilesTable.userId, userId))
      .limit(1),

    // Activity: recent listings + conversations
    Promise.all([
      db.select({ count: sql<number>`COUNT(*)::int` })
        .from(listingsTable)
        .where(and(
          eq(listingsTable.farmerId, userId),
          eq(listingsTable.status, "published"),
          gte(listingsTable.publishedAt, ninetyDaysAgo),
        )),
      db.select({ count: sql<number>`COUNT(*)::int` })
        .from(conversationsTable)
        .where(and(
          or(eq(conversationsTable.farmerId, userId), eq(conversationsTable.restaurantId, userId)),
          gte(conversationsTable.createdAt, ninetyDaysAgo),
        )),
    ]),
  ]);

  if (!userRow.length) { res.status(404).json({ error: "User not found" }); return; }

  // ── Extract raw values ────────────────────────────────────────────────────
  const verifStatus = verifRecord[0]?.status ?? null;
  const reliability = reliabilityRecord[0];
  const completeness =
    (farmerProfileRow[0]?.completenessScore ?? restaurantProfileRow[0]?.completenessScore ?? 0);
  const [listingRows, convRows] = activityCounts;
  const recentListings      = Number(listingRows[0]?.count ?? 0);
  const recentConversations = Number(convRows[0]?.count ?? 0);

  const totalContracts  = reliability?.totalContracts  ?? 0;
  const ratingCount     = reliability?.ratingCount     ?? 0;
  const ratingAverage   = ratingCount > 0
    ? Math.round((Number(reliability!.ratingSum) / ratingCount) * 10) / 10
    : null;

  // ── Sub-scores ────────────────────────────────────────────────────────────
  const verifInfo   = verificationSubScore(verifStatus);
  const verifScore  = verifInfo.score;

  const relScore    = reliability?.compositeScore ?? 50; // neutral if no data

  const ratingScore = ratingCount >= 1
    ? Math.round((ratingAverage! / 5) * 100)
    : 50; // neutral baseline until first rating

  const completenessScore = completeness;

  const activityScore = activitySubScore(recentListings, recentConversations);

  // ── Weighted composite ────────────────────────────────────────────────────
  const rawScore = Math.round(
    verifScore      * W_VERIFICATION  +
    relScore        * W_RELIABILITY   +
    ratingScore     * W_RATING        +
    completenessScore * W_COMPLETENESS +
    activityScore   * W_ACTIVITY
  );
  const score = Math.min(100, Math.max(0, rawScore));

  // ── Data sufficiency ──────────────────────────────────────────────────────
  const hasFullData = totalContracts >= MIN_CONTRACTS_FOR_FULL && ratingCount >= MIN_RATINGS_FOR_FULL;
  const dataLevel: "full" | "partial" | "minimal" =
    hasFullData ? "full"
    : (totalContracts > 0 || ratingCount > 0) ? "partial"
    : "minimal";

  const label = getTrustLabel(score);

  res.json({
    userId,
    score,
    ...label,
    dataLevel,
    hasFullData,
    components: {
      verification: {
        score: verifScore,
        weight: W_VERIFICATION,
        status: verifStatus ?? "not_started",
        label: verifInfo.label,
        verified: verifStatus === "verified",
      },
      reliability: {
        score: relScore,
        weight: W_RELIABILITY,
        compositeScore: relScore,
        hasData: !!reliability,
      },
      rating: {
        score: ratingScore,
        weight: W_RATING,
        average: ratingAverage,
        count: ratingCount,
      },
      completeness: {
        score: completenessScore,
        weight: W_COMPLETENESS,
        percentage: completenessScore,
      },
      activity: {
        score: activityScore,
        weight: W_ACTIVITY,
        recentListings,
        recentConversations,
      },
    },
    meta: {
      totalContracts,
      ratingCount,
    },
  });
});

export default router;
