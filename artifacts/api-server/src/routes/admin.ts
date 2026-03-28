import { Router, type IRouter, type Request, type Response } from "express";
import {
  db, usersTable, listingsTable, reportsTable,
} from "@workspace/db";
import { eq, desc, sql, isNull } from "drizzle-orm";
import { pgTable, varchar, text, timestamp } from "drizzle-orm/pg-core";
import crypto from "crypto";

// System settings table (inline, not in schema package)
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

// ── Public: GET /subscription/prices ─────────────────────────────────────────
router.get("/subscription/prices", async (req: Request, res: Response) => {
  try {
    const rows = await db.select().from(systemSettingsTable)
      .where(eq(systemSettingsTable.key, "farmer_subscription_price"));
    const rows2 = await db.select().from(systemSettingsTable)
      .where(eq(systemSettingsTable.key, "business_subscription_price"));
    res.json({
      farmer: rows[0]?.value ?? "9.99",
      business: rows2[0]?.value ?? "29.99",
    });
  } catch {
    res.json({ farmer: "9.99", business: "29.99" });
  }
});

// ── Public: GET /admin/settings/demo-mode ────────────────────────────────────
router.get("/admin/settings/demo-mode", async (req: Request, res: Response) => {
  try {
    const [row] = await db.select().from(systemSettingsTable).where(eq(systemSettingsTable.key, "demo_mode"));
    res.json({ enabled: row?.value === "true" });
  } catch {
    res.json({ enabled: false });
  }
});

// ── Admin: GET /admin/settings ────────────────────────────────────────────────
router.get("/admin/settings", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  try {
    const rows = await db.select().from(systemSettingsTable);
    const settings: Record<string, string> = {};
    for (const r of rows) settings[r.key] = r.value;
    res.json({
      demoMode: settings["demo_mode"] === "true",
      farmerSubscriptionPrice: settings["farmer_subscription_price"] ?? "9.99",
      businessSubscriptionPrice: settings["business_subscription_price"] ?? "29.99",
    });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

// ── Admin: PATCH /admin/settings ──────────────────────────────────────────────
router.patch("/admin/settings", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const body = req.body as {
    demoMode?: boolean;
    farmerSubscriptionPrice?: string;
    businessSubscriptionPrice?: string;
  };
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

// ── User-facing: POST /reports — submit a report ─────────────────────────────
router.post("/reports", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  const userId = req.user!.id;
  const { reportedUserId, reportedListingId, reason, description } = req.body as {
    reportedUserId?: string;
    reportedListingId?: string;
    reason: string;
    description?: string;
  };
  if (!reason || (!reportedUserId && !reportedListingId)) {
    res.status(400).json({ error: "Missing required fields: reason and at least one target" });
    return;
  }
  const [report] = await db.insert(reportsTable).values({
    id: crypto.randomUUID(),
    reporterId: userId,
    reportedUserId: reportedUserId ?? null,
    reportedListingId: reportedListingId ?? null,
    reason,
    description: description ?? null,
    status: "open",
  }).returning();
  res.status(201).json({ id: report.id, status: report.status, createdAt: report.createdAt.toISOString() });
});

// ── Admin: GET /admin/users ───────────────────────────────────────────────────
router.get("/admin/users", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const users = await db.select({
    id: usersTable.id,
    email: usersTable.email,
    firstName: usersTable.firstName,
    lastName: usersTable.lastName,
    role: usersTable.role,
    moderationStatus: usersTable.moderationStatus,
    moderationNote: usersTable.moderationNote,
    createdAt: usersTable.createdAt,
  }).from(usersTable).orderBy(desc(usersTable.createdAt)).limit(100);
  res.json({ users: users.map(u => ({ ...u, createdAt: u.createdAt.toISOString() })) });
});

// ── Admin: PATCH /admin/users/:id/moderation ─────────────────────────────────
router.patch("/admin/users/:id/moderation", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const id = String(req.params.id ?? "");
  const { moderationStatus, moderationNote } = req.body as {
    moderationStatus: "active" | "warned" | "suspended" | "banned";
    moderationNote?: string;
  };
  if (!["active", "warned", "suspended", "banned"].includes(moderationStatus)) {
    res.status(400).json({ error: "Invalid moderationStatus" });
    return;
  }
  await db.update(usersTable).set({
    moderationStatus,
    moderationNote: moderationNote ?? null,
    updatedAt: new Date(),
  }).where(eq(usersTable.id, id));
  res.json({ success: true });
});

// ── Admin: GET /admin/listings ────────────────────────────────────────────────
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
  }).from(listingsTable)
    .where(isNull(listingsTable.deletedAt))
    .orderBy(desc(listingsTable.createdAt))
    .limit(100);
  res.json({ listings: listings.map(l => ({ ...l, createdAt: l.createdAt.toISOString() })) });
});

// ── Admin: PATCH /admin/listings/:id/moderation ───────────────────────────────
router.patch("/admin/listings/:id/moderation", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const id = String(req.params.id ?? "");
  const { moderationStatus, moderationNote } = req.body as {
    moderationStatus: "active" | "flagged" | "under_review" | "removed";
    moderationNote?: string;
  };
  if (!["active", "flagged", "under_review", "removed"].includes(moderationStatus)) {
    res.status(400).json({ error: "Invalid moderationStatus" });
    return;
  }
  await db.update(listingsTable).set({
    moderationStatus,
    moderationNote: moderationNote ?? null,
    updatedAt: new Date(),
  }).where(eq(listingsTable.id, id));
  res.json({ success: true });
});

// ── Admin: GET /admin/reports ─────────────────────────────────────────────────
router.get("/admin/reports", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  if (!await checkAdmin(req.user!.id)) { res.status(403).json({ error: "Admin only" }); return; }
  const reports = await db.select().from(reportsTable).orderBy(desc(reportsTable.createdAt)).limit(100);
  res.json({
    reports: reports.map(r => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt?.toISOString() ?? null,
    })),
  });
});

// ── Admin: PATCH /admin/reports/:id ──────────────────────────────────────────
router.patch("/admin/reports/:id", async (req: Request, res: Response) => {
  if (!requireAuth(req, res)) return;
  const adminId = req.user!.id;
  if (!await checkAdmin(adminId)) { res.status(403).json({ error: "Admin only" }); return; }
  const id = String(req.params.id ?? "");
  const { status, adminNote } = req.body as {
    status: "under_review" | "resolved" | "dismissed";
    adminNote?: string;
  };
  if (!["under_review", "resolved", "dismissed"].includes(status)) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }
  await db.update(reportsTable).set({
    status,
    adminNote: adminNote ?? null,
    resolvedBy: status !== "under_review" ? adminId : null,
    updatedAt: new Date(),
  }).where(eq(reportsTable.id, id));
  res.json({ success: true });
});

export default router;
