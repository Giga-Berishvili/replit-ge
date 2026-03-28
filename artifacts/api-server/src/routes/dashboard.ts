import { Router, type IRouter, type Request, type Response } from "express";
import {
  db, listingsTable, messagesTable, conversationsTable, contractsTable,
  notificationsTable, savedListingsTable, verificationRecordsTable,
} from "@workspace/db";
import { eq, and, or, sql, desc, isNull, countDistinct } from "drizzle-orm";

const router: IRouter = Router();

router.get("/dashboard/stats", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const userId = req.user.id;

  const [convs] = await db.select({ count: sql<number>`count(*)` })
    .from(conversationsTable)
    .where(or(eq(conversationsTable.farmerId, userId), eq(conversationsTable.restaurantId, userId)));

  const unreadMsgs = await db.select({ count: sql<number>`count(*)` })
    .from(messagesTable)
    .innerJoin(conversationsTable, eq(messagesTable.conversationId, conversationsTable.id))
    .where(and(
      or(eq(conversationsTable.farmerId, userId), eq(conversationsTable.restaurantId, userId)),
      eq(messagesTable.isRead, false),
      sql`${messagesTable.senderId} != ${userId}`,
    ));

  const unreadNotifs = await db.select({ count: sql<number>`count(*)` })
    .from(notificationsTable)
    .where(and(eq(notificationsTable.userId, userId), eq(notificationsTable.isRead, false)));

  const pendingContracts = await db.select({ count: sql<number>`count(*)` })
    .from(contractsTable)
    .where(and(
      or(eq(contractsTable.buyerId, userId), eq(contractsTable.sellerId, userId)),
      sql`${contractsTable.status} IN ('sent_to_farmer', 'farmer_accepted', 'revision_requested')`,
    ));

  const myListings = await db.select({ count: sql<number>`count(*)`, published: sql<number>`count(*) filter (where status = 'published')`, drafts: sql<number>`count(*) filter (where status = 'draft')` })
    .from(listingsTable)
    .where(and(eq(listingsTable.farmerId, userId), isNull(listingsTable.deletedAt)));

  const savedCount = await db.select({ count: sql<number>`count(*)` })
    .from(savedListingsTable)
    .where(eq(savedListingsTable.userId, userId));

  // Distinct farmers whose listings this user has saved (restaurant "saved suppliers")
  const savedSuppliersResult = await db
    .selectDistinct({ farmerId: listingsTable.farmerId })
    .from(savedListingsTable)
    .innerJoin(listingsTable, eq(savedListingsTable.listingId, listingsTable.id))
    .where(eq(savedListingsTable.userId, userId));

  // Conversations started on this farmer's listings (listing inquiries)
  const listingInquiries = await db.select({ count: sql<number>`count(*)` })
    .from(conversationsTable)
    .where(and(
      eq(conversationsTable.farmerId, userId),
      sql`${conversationsTable.listingId} IS NOT NULL`,
    ));

  // How many times this farmer's listings have been saved by restaurant users
  const savedByCount = await db.select({ count: sql<number>`count(*)` })
    .from(savedListingsTable)
    .innerJoin(listingsTable, eq(savedListingsTable.listingId, listingsTable.id))
    .where(eq(listingsTable.farmerId, userId));

  const [verifRecord] = await db.select({ status: verificationRecordsTable.status })
    .from(verificationRecordsTable)
    .where(eq(verificationRecordsTable.userId, userId))
    .orderBy(desc(verificationRecordsTable.createdAt))
    .limit(1);

  res.json({
    conversationCount: Number(convs?.count ?? 0),
    unreadMessageCount: Number(unreadMsgs[0]?.count ?? 0),
    unreadNotificationCount: Number(unreadNotifs[0]?.count ?? 0),
    pendingContractCount: Number(pendingContracts[0]?.count ?? 0),
    listingCount: Number(myListings[0]?.count ?? 0),
    publishedListingCount: Number(myListings[0]?.published ?? 0),
    draftListingCount: Number(myListings[0]?.drafts ?? 0),
    savedListingCount: Number(savedCount[0]?.count ?? 0),
    savedSuppliersCount: savedSuppliersResult.length,
    listingInquiryCount: Number(listingInquiries[0]?.count ?? 0),
    savedByCount: Number(savedByCount[0]?.count ?? 0),
    verificationStatus: verifRecord?.status ?? "not_started",
  });
});

export default router;
