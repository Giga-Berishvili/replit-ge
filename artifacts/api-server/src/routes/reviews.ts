import { Router, type IRouter, type Request, type Response } from "express";
import { db, reviewsTable, usersTable, conversationsTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { recalculateReliabilityScore } from "../lib/reliabilityScore";
import {
  CreateReviewBody,
  GetUserReviewsParams,
} from "@workspace/api-zod";
import crypto from "crypto";

const router: IRouter = Router();

// ── POST /reviews — create a review with eligibility enforcement ──────────────
router.post("/reviews", async (req: Request, res: Response) => {
  if (!req.isAuthenticated() || !req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const parsed = CreateReviewBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid data" });
    return;
  }
  const data = parsed.data;
  const reviewerId = req.user.id;

  // conversationId is required for eligibility verification
  if (!data.conversationId) {
    res.status(400).json({ error: "conversationId is required" });
    return;
  }

  // Self-review prevention
  if (reviewerId === data.revieweeId) {
    res.status(400).json({ error: "Cannot review yourself" });
    return;
  }

  // Verify the conversation exists and that the reviewer is a party
  const [conv] = await db.select().from(conversationsTable)
    .where(eq(conversationsTable.id, data.conversationId));
  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const isFarmerReviewer = conv.farmerId === reviewerId;
  const isRestaurantReviewer = conv.restaurantId === reviewerId;
  if (!isFarmerReviewer && !isRestaurantReviewer) {
    res.status(403).json({ error: "You are not a participant in this conversation" });
    return;
  }

  // Verify revieweeId is the other party in the conversation
  const expectedRevieweeId = isFarmerReviewer ? conv.restaurantId : conv.farmerId;
  if (data.revieweeId !== expectedRevieweeId) {
    res.status(400).json({ error: "revieweeId does not match the other conversation participant" });
    return;
  }

  // Prevent duplicate review for the same conversation by the same reviewer
  const [existing] = await db.select({ id: reviewsTable.id })
    .from(reviewsTable)
    .where(
      and(
        eq(reviewsTable.conversationId, data.conversationId),
        eq(reviewsTable.reviewerId, reviewerId),
      )
    );
  if (existing) {
    res.status(409).json({ error: "You have already reviewed this conversation" });
    return;
  }

  const [review] = await db.insert(reviewsTable).values({
    id: crypto.randomUUID(),
    reviewerId,
    revieweeId: data.revieweeId,
    conversationId: data.conversationId,
    rating: data.rating,
    comment: data.comment ?? null,
    tags: data.tags ?? [],
    moderationStatus: "approved",
  }).returning();

  res.status(201).json({
    id: review.id,
    reviewerId: review.reviewerId,
    revieweeId: review.revieweeId,
    rating: review.rating,
    comment: review.comment ?? null,
    tags: (review.tags as string[]) ?? [],
    createdAt: review.createdAt.toISOString(),
    moderationStatus: review.moderationStatus,
  });

  // Fire-and-forget reliability score recalculation for the reviewee
  recalculateReliabilityScore(review.revieweeId).catch(() => {});
});

// ── GET /reviews/eligibility — check if current user can review in a conversation
router.get("/reviews/eligibility", async (req: Request, res: Response) => {
  if (!req.isAuthenticated() || !req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const conversationId = String(req.query.conversationId ?? "");
  const revieweeId = String(req.query.revieweeId ?? "");

  if (!conversationId || !revieweeId) {
    res.status(400).json({ error: "conversationId and revieweeId are required" });
    return;
  }

  const reviewerId = req.user.id;

  // Self-review never eligible
  if (reviewerId === revieweeId) {
    res.json({ eligible: false, reason: "self_review" });
    return;
  }

  // Verify conversation membership
  const [conv] = await db.select().from(conversationsTable)
    .where(eq(conversationsTable.id, conversationId));
  if (!conv) {
    res.json({ eligible: false, reason: "conversation_not_found" });
    return;
  }

  const isMember = conv.farmerId === reviewerId || conv.restaurantId === reviewerId;
  if (!isMember) {
    res.json({ eligible: false, reason: "not_participant" });
    return;
  }

  // Verify revieweeId is the other party
  const expectedRevieweeId = conv.farmerId === reviewerId ? conv.restaurantId : conv.farmerId;
  if (revieweeId !== expectedRevieweeId) {
    res.json({ eligible: false, reason: "wrong_reviewee" });
    return;
  }

  // Check for existing review
  const [existing] = await db.select({ id: reviewsTable.id })
    .from(reviewsTable)
    .where(
      and(
        eq(reviewsTable.conversationId, conversationId),
        eq(reviewsTable.reviewerId, reviewerId),
      )
    );
  if (existing) {
    res.json({ eligible: false, reason: "already_reviewed" });
    return;
  }

  res.json({ eligible: true });
});

// ── GET /reviews/user/:userId — list approved reviews for a user ──────────────
router.get("/reviews/user/:userId", async (req: Request, res: Response) => {
  const params = GetUserReviewsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }

  // Only show approved reviews publicly
  const reviews = await db.select().from(reviewsTable)
    .where(
      and(
        eq(reviewsTable.revieweeId, params.data.userId),
        eq(reviewsTable.moderationStatus, "approved"),
      )
    )
    .orderBy(desc(reviewsTable.createdAt));

  const avgRating = reviews.length > 0
    ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length
    : 0;

  const enriched = await Promise.all(reviews.map(async r => {
    const [reviewer] = await db.select().from(usersTable).where(eq(usersTable.id, r.reviewerId));
    return {
      id: r.id,
      reviewerId: r.reviewerId,
      reviewerName: reviewer ? `${reviewer.firstName ?? ""} ${reviewer.lastName ?? ""}`.trim() || null : null,
      revieweeId: r.revieweeId,
      rating: r.rating,
      comment: r.comment ?? null,
      tags: (r.tags as string[]) ?? [],
      createdAt: r.createdAt.toISOString(),
    };
  }));

  res.json({
    reviews: enriched,
    averageRating: avgRating,
    totalCount: reviews.length,
  });
});

export default router;
