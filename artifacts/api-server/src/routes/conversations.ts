import { Router, type IRouter, type Request, type Response } from "express";
import {
  db, conversationsTable, messagesTable, messageAttachmentsTable, usersTable,
  farmerProfilesTable, restaurantProfilesTable, listingsTable,
  verificationRecordsTable,
} from "@workspace/db";
import { eq, and, desc, or, sql, isNull } from "drizzle-orm";
import {
  ListConversationsResponse, StartConversationBody,
  GetConversationParams, GetConversationResponse,
  GetMessagesParams, GetMessagesQueryParams, GetMessagesResponse,
  SendMessageParams, SendMessageBody, SendMessageResponse,
} from "@workspace/api-zod";
import crypto from "crypto";
import { requireRole } from "../middlewares/roleMiddleware";
import { sendToUser } from "../lib/ws-clients";

const router: IRouter = Router();

async function buildConversationSummary(conv: typeof conversationsTable.$inferSelect, currentUserId: string) {
  const [farmer] = await db.select().from(usersTable).where(eq(usersTable.id, conv.farmerId));
  const [restaurant] = await db.select().from(usersTable).where(eq(usersTable.id, conv.restaurantId));
  const [farmerProfile] = await db.select().from(farmerProfilesTable).where(eq(farmerProfilesTable.userId, conv.farmerId));
  const [restProfile] = await db.select().from(restaurantProfilesTable).where(eq(restaurantProfilesTable.userId, conv.restaurantId));
  const [listing] = conv.listingId ? await db.select().from(listingsTable).where(eq(listingsTable.id, conv.listingId)) : [null];
  const [lastMsg] = await db.select().from(messagesTable)
    .where(eq(messagesTable.conversationId, conv.id))
    .orderBy(desc(messagesTable.createdAt)).limit(1);
  const unread = await db.select({ count: sql<number>`count(*)` }).from(messagesTable)
    .where(and(
      eq(messagesTable.conversationId, conv.id),
      eq(messagesTable.isRead, false),
      sql`${messagesTable.senderId} != ${currentUserId}`,
    ));

  return {
    id: conv.id,
    listingId: conv.listingId ?? null,
    listingName: listing?.productName ?? null,
    farmerId: conv.farmerId,
    farmerName: farmer ? `${farmer.firstName ?? ""} ${farmer.lastName ?? ""}`.trim() || farmerProfile?.farmName || null : null,
    restaurantId: conv.restaurantId,
    restaurantName: restProfile?.companyName ?? (restaurant ? `${restaurant.firstName ?? ""} ${restaurant.lastName ?? ""}`.trim() : null),
    lastMessage: lastMsg?.content ?? null,
    lastMessageAt: conv.lastMessageAt?.toISOString() ?? null,
    unreadCount: Number(unread[0]?.count ?? 0),
    status: conv.status,
    createdAt: conv.createdAt.toISOString(),
  };
}

router.get("/conversations", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const userId = req.user.id;
  const convs = await db.select().from(conversationsTable)
    .where(or(eq(conversationsTable.farmerId, userId), eq(conversationsTable.restaurantId, userId)))
    .orderBy(desc(conversationsTable.lastMessageAt));
  const summaries = await Promise.all(convs.map(c => buildConversationSummary(c, userId)));
  res.json(ListConversationsResponse.parse({ conversations: summaries }));
});

router.post("/conversations", requireRole("restaurant"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const parsed = StartConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid data" });
    return;
  }
  const { farmerId, listingId, initialMessage } = parsed.data;
  const userId = req.user.id;

  const [existing] = await db.select().from(conversationsTable)
    .where(and(
      eq(conversationsTable.farmerId, farmerId),
      eq(conversationsTable.restaurantId, userId),
      listingId ? eq(conversationsTable.listingId, listingId) : isNull(conversationsTable.listingId),
    ));

  let conv;
  if (existing) {
    conv = existing;
  } else {
    const [created] = await db.insert(conversationsTable).values({
      id: crypto.randomUUID(),
      farmerId,
      restaurantId: userId,
      listingId: listingId ?? null,
      status: "active",
      lastMessageAt: new Date(),
    }).returning();
    conv = created;
  }

  if (initialMessage) {
    await db.insert(messagesTable).values({
      id: crypto.randomUUID(),
      conversationId: conv.id,
      senderId: userId,
      content: initialMessage,
      messageType: "text",
    });
    await db.update(conversationsTable).set({ lastMessageAt: new Date() }).where(eq(conversationsTable.id, conv.id));
  }

  const messages = await db.select().from(messagesTable)
    .where(eq(messagesTable.conversationId, conv.id))
    .orderBy(messagesTable.createdAt);
  const [farmer] = await db.select().from(usersTable).where(eq(usersTable.id, conv.farmerId));
  const [farmerVer] = await db.select({ status: verificationRecordsTable.status })
    .from(verificationRecordsTable)
    .where(eq(verificationRecordsTable.userId, conv.farmerId));
  const [restProfile] = await db.select().from(restaurantProfilesTable).where(eq(restaurantProfilesTable.userId, conv.restaurantId));

  res.status(201).json(GetConversationResponse.parse({
    id: conv.id,
    listingId: conv.listingId ?? null,
    listing: null,
    farmerId: conv.farmerId,
    farmerName: farmer ? `${farmer.firstName ?? ""} ${farmer.lastName ?? ""}`.trim() || null : null,
    farmerVerified: farmerVer?.status === "verified",
    restaurantId: conv.restaurantId,
    restaurantName: restProfile?.companyName ?? null,
    status: conv.status,
    messages: messages.map(m => ({
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      senderName: null,
      content: m.content ?? null,
      messageType: m.messageType,
      isRead: m.isRead ?? false,
      attachments: [],
      createdAt: m.createdAt.toISOString(),
    })),
    createdAt: conv.createdAt.toISOString(),
  }));
});

router.get("/conversations/:conversationId", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = GetConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const userId = req.user.id;
  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, params.data.conversationId));
  if (!conv || (conv.farmerId !== userId && conv.restaurantId !== userId)) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const messages = await db.select().from(messagesTable)
    .where(eq(messagesTable.conversationId, conv.id)).orderBy(messagesTable.createdAt);
  const [farmer] = await db.select().from(usersTable).where(eq(usersTable.id, conv.farmerId));
  const [restProfile] = await db.select().from(restaurantProfilesTable).where(eq(restaurantProfilesTable.userId, conv.restaurantId));
  const [farmerVer] = await db.select({ status: verificationRecordsTable.status })
    .from(verificationRecordsTable)
    .where(eq(verificationRecordsTable.userId, conv.farmerId));
  const [listing] = conv.listingId
    ? await db.select({ productName: listingsTable.productName }).from(listingsTable).where(eq(listingsTable.id, conv.listingId))
    : [null];

  const messageIds = messages.map(m => m.id);
  const attachments = messageIds.length
    ? await db.select().from(messageAttachmentsTable)
        .where(sql`${messageAttachmentsTable.messageId} = ANY(ARRAY[${sql.join(messageIds.map(id => sql`${id}`), sql`, `)}])`)
    : [];
  const attachByMsg = attachments.reduce<Record<string, typeof attachments>>((acc, a) => {
    (acc[a.messageId] ??= []).push(a); return acc;
  }, {});

  res.json(GetConversationResponse.parse({
    id: conv.id,
    listingId: conv.listingId ?? null,
    listingName: listing?.productName ?? null,
    listing: null,
    farmerId: conv.farmerId,
    farmerName: farmer ? `${farmer.firstName ?? ""} ${farmer.lastName ?? ""}`.trim() || null : null,
    farmerVerified: farmerVer?.status === "verified",
    restaurantId: conv.restaurantId,
    restaurantName: restProfile?.companyName ?? null,
    status: conv.status,
    messages: messages.map(m => ({
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      senderName: null,
      content: m.content ?? null,
      messageType: m.messageType,
      isRead: m.isRead ?? false,
      attachments: (attachByMsg[m.id] ?? []).map(a => ({ id: a.id, url: a.url, fileName: a.fileName, fileType: a.fileType, fileSize: a.fileSize })),
      createdAt: m.createdAt.toISOString(),
    })),
    createdAt: conv.createdAt.toISOString(),
  }));
});

router.get("/conversations/:conversationId/messages", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = GetMessagesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  const userId = req.user.id;
  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, params.data.conversationId));
  if (!conv || (conv.farmerId !== userId && conv.restaurantId !== userId)) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const msgs = await db.select().from(messagesTable)
    .where(eq(messagesTable.conversationId, params.data.conversationId))
    .orderBy(messagesTable.createdAt);

  // Mark messages from the other party as read
  const unreadIds = msgs.filter(m => !m.isRead && m.senderId !== userId).map(m => m.id);
  if (unreadIds.length) {
    await db.update(messagesTable)
      .set({ isRead: true })
      .where(sql`${messagesTable.id} = ANY(ARRAY[${sql.join(unreadIds.map(id => sql`${id}`), sql`, `)}])`);
    // Notify the sender that their messages were read (real-time read receipts)
    const otherId = conv.farmerId === userId ? conv.restaurantId : conv.farmerId;
    sendToUser(otherId, {
      type: "read_receipt",
      conversationId: params.data.conversationId,
      messageIds: unreadIds,
    });
  }

  const msgIds = msgs.map(m => m.id);
  const msgAttachments = msgIds.length
    ? await db.select().from(messageAttachmentsTable)
        .where(sql`${messageAttachmentsTable.messageId} = ANY(ARRAY[${sql.join(msgIds.map(id => sql`${id}`), sql`, `)}])`)
    : [];
  const attachMap = msgAttachments.reduce<Record<string, typeof msgAttachments>>((acc, a) => {
    (acc[a.messageId] ??= []).push(a); return acc;
  }, {});
  const unreadIdSet = new Set(unreadIds);
  res.json(GetMessagesResponse.parse({
    messages: msgs.map(m => ({
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      senderName: null,
      content: m.content ?? null,
      messageType: m.messageType,
      isRead: unreadIdSet.has(m.id) ? true : (m.isRead ?? false),
      attachments: (attachMap[m.id] ?? []).map(a => ({ id: a.id, url: a.url, fileName: a.fileName, fileType: a.fileType, fileSize: a.fileSize })),
      createdAt: m.createdAt.toISOString(),
    })),
  }));
});

router.post("/conversations/:conversationId/messages", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = SendMessageParams.safeParse(req.params);
  const body = SendMessageBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid data" });
    return;
  }
  const userId = req.user.id;
  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, params.data.conversationId));
  if (!conv || (conv.farmerId !== userId && conv.restaurantId !== userId)) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const [msg] = await db.insert(messagesTable).values({
    id: crypto.randomUUID(),
    conversationId: params.data.conversationId,
    senderId: userId,
    content: body.data.content,
    messageType: "text",
  }).returning();
  await db.update(conversationsTable).set({ lastMessageAt: new Date() }).where(eq(conversationsTable.id, params.data.conversationId));

  res.status(201).json(SendMessageResponse.parse({
    id: msg.id,
    conversationId: msg.conversationId,
    senderId: msg.senderId,
    content: msg.content ?? "",
    createdAt: msg.createdAt,
  }));
});

export default router;
