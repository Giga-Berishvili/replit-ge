import { Router, type IRouter, type Request, type Response } from "express";
import {
  db, usersTable, listingsTable, reportsTable,
  conversationsTable, messagesTable,
  verificationRecordsTable, verificationAppealsTable,
  reviewsTable,
} from "@workspace/db";
import { eq, desc, sql, isNull, count, and, ilike, or } from "drizzle-orm";
import { pgTable, varchar, text, timestamp } from "drizzle-orm/pg-core";
import crypto from "crypto";

const systemSettingsTable = pgTable("system_settings", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

const router: IRouter = Router();

function requireAuth(req: Request, res: Response): boolean {
  if (!req.isAuthenticated() || !req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

async function checkAdmin(userId: string): Promise<boolean> {
  const [user] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, userId));
  return user?.role === "admin";
}

// ── Public endpoints ──────────────────────────────────────────────────────────

router.get("/subscription/prices", async (_req: Request, res: Response) => {
  try {
    const rows = await db.select().from(systemSettingsTable)
      .where(eq(systemSettingsTable.key, "farmer_subscription_price"));
    const rows2 = await db.select().from(systemSettingsTable)
      .where(eq(systemSettingsTable.key, "business_subscription_price"));
    res.json({ farmer: rows[0]?.value ?? "9.99", business: rows2[0]?.value ?? "29.99" });
  } catch {
    res.json({ farmer: "9.99", business: "29.99" });
  }
});

router.get("/admin/settings/demo-mode", async (_req: Request, res: Response) => {
  try {
    const [row] = await db.select().from(systemSettingsTable).where(eq(systemSettingsTable.key, "demo_mode"));
    res.json({ enabled: row?.value === "true" });
  } catch {
    res.json({ enabled: false });
  }
});

// ── Admin: Settings ───────────────────────────────────────────────────────────

router.get("/admin/settings", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const rows = await db.select().from(systemSettingsTable);
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({
    demoMode: settings["demo_mode"] === "true",
    farmerSubscriptionPrice: settings["farmer_subscription_price"] ?? "9.99",
    businessSubscriptionPrice: settings["business_subscription_price"] ?? "29.99",
  });
});

router.patch("/admin/settings", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const body = req.body as { demoMode?: boolean; farmerSubscriptionPrice?: string; businessSubscriptionPrice?: string };
  const updates: { key: string; value: string }[] = [];
  if (body.demoMode !== undefined) updates.push({ key: "demo_mode", value: String(body.demoMode) });
  if (body.farmerSubscriptionPrice) updates.push({ key: "farmer_subscription_price", value: body.farmerSubscriptionPrice });
  if (body.businessSubscriptionPrice) updates.push({ key: "business_subscription_price", value: body.businessSubscriptionPrice });
  for (const u of updates) {
    await db.insert(systemSettingsTable).values(u)
      .onConflictDoUpdate({ target: systemSettingsTable.key, set: { value: u.value, updatedAt: new Date() } });
  }
  res.json({ success: true });
});

// ── Admin: Stats ──────────────────────────────────────────────────────────────

router.get("/admin/stats", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const [
    [{ totalUsers }],
    [{ totalListings }],
    [{ totalConversations }],
    [{ pendingVerifications }],
    [{ openReports }],
    [{ publishedListings }],
    [{ pendingListings }],
  ] = await Promise.all([
    db.select({ totalUsers: count() }).from(usersTable),
    db.select({ totalListings: count() }).from(listingsTable).where(isNull(listingsTable.deletedAt)),
    db.select({ totalConversations: count() }).from(conversationsTable),
    db.select({ pendingVerifications: count() }).from(verificationRecordsTable).where(eq(verificationRecordsTable.status, "pending")),
    db.select({ openReports: count() }).from(reportsTable).where(eq(reportsTable.status, "open")),
    db.select({ publishedListings: count() }).from(listingsTable).where(and(eq(listingsTable.status, "published"), isNull(listingsTable.deletedAt))),
    db.select({ pendingListings: count() }).from(listingsTable).where(and(eq(listingsTable.status, "pending_review"), isNull(listingsTable.deletedAt))),
  ]);
  res.json({ totalUsers, totalListings, totalConversations, pendingVerifications, openReports, publishedListings, pendingListings });
});

// ── Admin: Users ──────────────────────────────────────────────────────────────

router.get("/admin/users", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const search = typeof req.query.search === "string" ? req.query.search : "";
  const users = await db.select({
    id: usersTable.id,
    email: usersTable.email,
    firstName: usersTable.firstName,
    lastName: usersTable.lastName,
    role: usersTable.role,
    moderationStatus: usersTable.moderationStatus,
    moderationNote: usersTable.moderationNote,
    createdAt: usersTable.createdAt,
  }).from(usersTable)
    .where(search ? or(
      ilike(usersTable.email, `%${search}%`),
      ilike(usersTable.firstName, `%${search}%`),
      ilike(usersTable.lastName, `%${search}%`),
    ) : undefined)
    .orderBy(desc(usersTable.createdAt))
    .limit(200);
  res.json({ users: users.map(u => ({ ...u, createdAt: u.createdAt.toISOString() })) });
});

router.patch("/admin/users/:id/moderation", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const id = String(req.params.id ?? "");
  const { moderationStatus, moderationNote, role } = req.body as {
    moderationStatus?: "active" | "warned" | "suspended" | "banned";
    moderationNote?: string;
    role?: string;
  };
  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (moderationStatus && ["active", "warned", "suspended", "banned"].includes(moderationStatus)) {
    updateData.moderationStatus = moderationStatus;
  }
  if (moderationNote !== undefined) updateData.moderationNote = moderationNote;
  if (role && ["farmer", "restaurant", "admin"].includes(role)) updateData.role = role;
  await db.update(usersTable).set(updateData as Parameters<typeof db.update>[0] extends unknown ? never : unknown).where(eq(usersTable.id, id));
  res.json({ success: true });
});

// ── Admin: Listings ───────────────────────────────────────────────────────────

router.get("/admin/listings", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const listings = await db.select({
    id: listingsTable.id,
    productName: listingsTable.productName,
    farmerId: listingsTable.farmerId,
    status: listingsTable.status,
    moderationStatus: listingsTable.moderationStatus,
    moderationNote: listingsTable.moderationNote,
    createdAt: listingsTable.createdAt,
    categoryId: listingsTable.categoryId,
    pricePerUnit: listingsTable.pricePerUnit,
    unitType: listingsTable.unitType,
  }).from(listingsTable)
    .where(isNull(listingsTable.deletedAt))
    .orderBy(desc(listingsTable.createdAt))
    .limit(200);
  res.json({ listings: listings.map(l => ({ ...l, createdAt: l.createdAt.toISOString() })) });
});

router.patch("/admin/listings/:id/moderation", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const id = String(req.params.id ?? "");
  const { moderationStatus, moderationNote } = req.body as {
    moderationStatus: "active" | "flagged" | "under_review" | "removed";
    moderationNote?: string;
  };
  if (!["active", "flagged", "under_review", "removed"].includes(moderationStatus)) {
    res.status(400).json({ error: "Invalid moderationStatus" }); return;
  }
  await db.update(listingsTable).set({ moderationStatus, moderationNote: moderationNote ?? null, updatedAt: new Date() }).where(eq(listingsTable.id, id));
  res.json({ success: true });
});

// ── Admin: Reports ────────────────────────────────────────────────────────────

router.post("/reports", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  const userId = req.user!.id;
  const { reportedUserId, reportedListingId, reason, description } = req.body as {
    reportedUserId?: string; reportedListingId?: string; reason: string; description?: string;
  };
  if (!reason || (!reportedUserId && !reportedListingId)) {
    res.status(400).json({ error: "Missing required fields" }); return;
  }
  const [report] = await db.insert(reportsTable).values({
    id: crypto.randomUUID(), reporterId: userId, reportedUserId: reportedUserId ?? null,
    reportedListingId: reportedListingId ?? null, reason, description: description ?? null, status: "open",
  }).returning();
  res.status(201).json({ id: report.id, status: report.status, createdAt: report.createdAt.toISOString() });
});

router.get("/admin/reports", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const reports = await db.select().from(reportsTable).orderBy(desc(reportsTable.createdAt)).limit(200);
  res.json({ reports: reports.map(r => ({ ...r, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt?.toISOString() ?? null })) });
});

router.patch("/admin/reports/:id", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const id = String(req.params.id ?? "");
  const { status, adminNote } = req.body as { status: "under_review" | "resolved" | "dismissed"; adminNote?: string };
  if (!["under_review", "resolved", "dismissed"].includes(status)) {
    res.status(400).json({ error: "Invalid status" }); return;
  }
  await db.update(reportsTable).set({ status, adminNote: adminNote ?? null, resolvedBy: status !== "under_review" ? req.user!.id : null, updatedAt: new Date() }).where(eq(reportsTable.id, id));
  res.json({ success: true });
});

// ── Admin: Conversations ──────────────────────────────────────────────────────

router.get("/admin/conversations", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const conversations = await db
    .select({
      id: conversationsTable.id,
      farmerId: conversationsTable.farmerId,
      restaurantId: conversationsTable.restaurantId,
      listingId: conversationsTable.listingId,
      status: conversationsTable.status,
      lastMessageAt: conversationsTable.lastMessageAt,
      createdAt: conversationsTable.createdAt,
    })
    .from(conversationsTable)
    .orderBy(desc(conversationsTable.lastMessageAt))
    .limit(200);

  const farmerIds = [...new Set(conversations.map(c => c.farmerId))];
  const restaurantIds = [...new Set(conversations.map(c => c.restaurantId))];
  const allUserIds = [...new Set([...farmerIds, ...restaurantIds])];

  const userRows = allUserIds.length > 0
    ? await db.select({ id: usersTable.id, firstName: usersTable.firstName, lastName: usersTable.lastName, email: usersTable.email })
        .from(usersTable)
        .where(sql`${usersTable.id} = ANY(ARRAY[${sql.join(allUserIds.map(id => sql`${id}`), sql`, `)}]::text[])`)
    : [];

  const userMap = Object.fromEntries(userRows.map(u => [u.id, u]));

  res.json({
    conversations: conversations.map(c => ({
      ...c,
      farmer: userMap[c.farmerId] ?? null,
      restaurant: userMap[c.restaurantId] ?? null,
      lastMessageAt: c.lastMessageAt?.toISOString() ?? null,
      createdAt: c.createdAt.toISOString(),
    })),
  });
});

router.get("/admin/conversations/:id/messages", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const id = String(req.params.id ?? "");
  const messages = await db.select().from(messagesTable)
    .where(eq(messagesTable.conversationId, id))
    .orderBy(messagesTable.createdAt)
    .limit(500);

  const senderIds = [...new Set(messages.map(m => m.senderId))];
  const senders = senderIds.length > 0
    ? await db.select({ id: usersTable.id, firstName: usersTable.firstName, lastName: usersTable.lastName })
        .from(usersTable)
        .where(sql`${usersTable.id} = ANY(ARRAY[${sql.join(senderIds.map(id => sql`${id}`), sql`, `)}]::text[])`)
    : [];
  const senderMap = Object.fromEntries(senders.map(s => [s.id, s]));

  res.json({
    messages: messages.map(m => ({
      ...m,
      sender: senderMap[m.senderId] ?? null,
      createdAt: m.createdAt.toISOString(),
      deletedAt: m.deletedAt?.toISOString() ?? null,
    })),
  });
});

router.patch("/admin/conversations/:id", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const id = String(req.params.id ?? "");
  const { status } = req.body as { status: "active" | "archived" | "blocked" };
  if (!["active", "archived", "blocked"].includes(status)) {
    res.status(400).json({ error: "Invalid status" }); return;
  }
  await db.update(conversationsTable).set({ status, updatedAt: new Date() }).where(eq(conversationsTable.id, id));
  res.json({ success: true });
});

router.delete("/admin/messages/:id", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const id = String(req.params.id ?? "");
  await db.update(messagesTable).set({ deletedAt: new Date() }).where(eq(messagesTable.id, id));
  res.json({ success: true });
});

// ── Admin: Verification ───────────────────────────────────────────────────────

router.get("/admin/verification", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const records = await db.select().from(verificationRecordsTable).orderBy(desc(verificationRecordsTable.createdAt)).limit(200);
  const userIds = [...new Set(records.map(r => r.userId))];
  const users = userIds.length > 0
    ? await db.select({ id: usersTable.id, firstName: usersTable.firstName, lastName: usersTable.lastName, email: usersTable.email })
        .from(usersTable)
        .where(sql`${usersTable.id} = ANY(ARRAY[${sql.join(userIds.map(id => sql`${id}`), sql`, `)}]::text[])`)
    : [];
  const userMap = Object.fromEntries(users.map(u => [u.id, u]));

  res.json({
    records: records.map(r => ({
      ...r,
      user: userMap[r.userId] ?? null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      reviewedAt: r.reviewedAt?.toISOString() ?? null,
      verifiedAt: r.verifiedAt?.toISOString() ?? null,
    })),
  });
});

router.patch("/admin/verification/:id", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const id = String(req.params.id ?? "");
  const { status, rejectionReason } = req.body as {
    status: "pending" | "verified" | "failed" | "retry_required" | "under_review";
    rejectionReason?: string;
  };
  if (!["pending", "verified", "failed", "retry_required", "under_review"].includes(status)) {
    res.status(400).json({ error: "Invalid status" }); return;
  }
  await db.update(verificationRecordsTable).set({
    status,
    rejectionReason: rejectionReason ?? null,
    reviewedAt: new Date(),
    verifiedAt: status === "verified" ? new Date() : undefined,
    updatedAt: new Date(),
  }).where(eq(verificationRecordsTable.id, id));
  res.json({ success: true });
});

// ── Admin: Reviews Moderation ─────────────────────────────────────────────────

router.get("/admin/reviews", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const { status = "all" } = req.query as { status?: string };
  const rows = await db.select({
    id: reviewsTable.id,
    reviewerId: reviewsTable.reviewerId,
    revieweeId: reviewsTable.revieweeId,
    rating: reviewsTable.rating,
    comment: reviewsTable.comment,
    tags: reviewsTable.tags,
    moderationStatus: reviewsTable.moderationStatus,
    moderationNote: reviewsTable.moderationNote,
    conversationId: reviewsTable.conversationId,
    createdAt: reviewsTable.createdAt,
  }).from(reviewsTable)
    .where(status !== "all" ? eq(reviewsTable.moderationStatus, status as "pending" | "approved" | "flagged" | "removed") : undefined)
    .orderBy(desc(reviewsTable.createdAt));

  const userIds = [...new Set([...rows.map(r => r.reviewerId), ...rows.map(r => r.revieweeId)])];
  const users = userIds.length > 0
    ? await db.select({ id: usersTable.id, firstName: usersTable.firstName, lastName: usersTable.lastName, email: usersTable.email }).from(usersTable).where(or(...userIds.map(id => eq(usersTable.id, id))))
    : [];
  const userMap: Record<string, { name: string; email: string }> = {};
  for (const u of users) {
    userMap[u.id] = { name: `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || u.email, email: u.email };
  }

  res.json({
    reviews: rows.map(r => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      reviewerName: userMap[r.reviewerId]?.name ?? r.reviewerId,
      reviewerEmail: userMap[r.reviewerId]?.email ?? "",
      revieweeName: userMap[r.revieweeId]?.name ?? r.revieweeId,
      revieweeEmail: userMap[r.revieweeId]?.email ?? "",
    })),
    total: rows.length,
  });
});

router.patch("/admin/reviews/:id", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const { id } = req.params;
  const { moderationStatus, moderationNote } = req.body as { moderationStatus: string; moderationNote?: string };
  if (!["pending", "approved", "flagged", "removed"].includes(moderationStatus)) {
    res.status(400).json({ error: "Invalid status" }); return;
  }
  await db.update(reviewsTable).set({
    moderationStatus: moderationStatus as "pending" | "approved" | "flagged" | "removed",
    moderationNote: moderationNote ?? null,
    updatedAt: new Date(),
  }).where(eq(reviewsTable.id, id));
  res.json({ success: true });
});

// ── Admin: Database Browser ───────────────────────────────────────────────────

const ALLOWED_TABLES = [
  "users", "farmer_profiles", "restaurant_profiles", "listings", "listing_images",
  "listing_documents", "conversations", "messages", "contracts", "reviews",
  "notifications", "verification_records", "verification_appeals", "reports",
  "product_categories", "products", "regions", "municipalities",
  "support_tickets", "system_settings", "saved_listings", "saved_suppliers",
  "market_prices",
] as const;

router.get("/admin/database/tables", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  try {
    const counts = await Promise.all(
      ALLOWED_TABLES.map(async tableName => {
        try {
          const result = await db.execute(sql.raw(`SELECT COUNT(*) as count FROM "${tableName}"`));
          return { name: tableName, count: Number((result.rows[0] as Record<string, unknown>)?.count ?? 0) };
        } catch {
          return { name: tableName, count: -1 };
        }
      })
    );
    res.json({ tables: counts });
  } catch (e) {
    res.status(500).json({ error: "Failed to fetch tables" });
  }
});

router.get("/admin/database/tables/:table", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const table = req.params.table as string;
  if (!ALLOWED_TABLES.includes(table as typeof ALLOWED_TABLES[number])) {
    res.status(403).json({ error: "Table not allowed" }); return;
  }
  const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? "50"), 10)));
  const offset = (page - 1) * limit;
  const search = typeof req.query.search === "string" && req.query.search ? req.query.search : null;

  try {
    const countResult = await db.execute(sql.raw(`SELECT COUNT(*) as count FROM "${table}"`));
    const total = Number((countResult.rows[0] as Record<string, unknown>)?.count ?? 0);

    const colsResult = await db.execute(sql.raw(
      `SELECT column_name, data_type FROM information_schema.columns WHERE table_name = '${table}' AND table_schema = 'public' ORDER BY ordinal_position`
    ));
    const columns = (colsResult.rows as Array<{ column_name: string; data_type: string }>).map(r => ({ name: r.column_name, type: r.data_type }));

    let query = `SELECT * FROM "${table}"`;
    if (search) {
      const textCols = columns.filter(c => ["character varying", "text", "uuid"].includes(c.data_type)).slice(0, 5).map(c => `"${c.name}"::text ILIKE '%${search.replace(/'/g, "''")}%'`);
      if (textCols.length > 0) query += ` WHERE ${textCols.join(" OR ")}`;
    }
    query += ` ORDER BY 1 LIMIT ${limit} OFFSET ${offset}`;

    const result = await db.execute(sql.raw(query));
    res.json({ rows: result.rows, columns, total, page, limit });
  } catch (e) {
    res.status(500).json({ error: `Failed to query table: ${String(e)}` });
  }
});

router.patch("/admin/database/tables/:table/:id", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const { table, id } = req.params;
  if (!ALLOWED_TABLES.includes(table as typeof ALLOWED_TABLES[number])) {
    res.status(403).json({ error: "Table not allowed" }); return;
  }
  const fields = req.body as Record<string, unknown>;
  delete fields.id; delete fields.created_at;

  const colsResult = await db.execute(sql.raw(
    `SELECT column_name FROM information_schema.columns WHERE table_name = '${table}' AND table_schema = 'public'`
  ));
  const allowedCols = new Set((colsResult.rows as Array<{ column_name: string }>).map(r => r.column_name));

  const setClauses = Object.entries(fields)
    .filter(([k]) => allowedCols.has(k) && k !== "id")
    .map(([k, v]) => {
      if (v === null) return `"${k}" = NULL`;
      if (typeof v === "boolean") return `"${k}" = ${v}`;
      if (typeof v === "number") return `"${k}" = ${v}`;
      return `"${k}" = '${String(v).replace(/'/g, "''")}'`;
    });

  if (setClauses.length === 0) { res.status(400).json({ error: "No valid fields to update" }); return; }
  await db.execute(sql.raw(`UPDATE "${table}" SET ${setClauses.join(", ")} WHERE id = '${id.replace(/'/g, "''")}'`));
  res.json({ success: true });
});

router.delete("/admin/database/tables/:table/:id", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const { table, id } = req.params;
  if (!ALLOWED_TABLES.includes(table as typeof ALLOWED_TABLES[number])) {
    res.status(403).json({ error: "Table not allowed" }); return;
  }
  try {
    await db.execute(sql.raw(`DELETE FROM "${table}" WHERE id = '${id.replace(/'/g, "''")}'`));
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: `Delete failed: ${String(e)}` });
  }
});

export default router;
