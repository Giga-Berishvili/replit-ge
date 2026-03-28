import { Router, type IRouter, type Request, type Response } from "express";
import {
  db, usersTable, listingsTable, reportsTable,
} from "@workspace/db";
import { eq, desc, sql, isNull } from "drizzle-orm";
import crypto from "crypto";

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
