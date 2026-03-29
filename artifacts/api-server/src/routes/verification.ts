import { Router, type IRouter, type Request, type Response } from "express";
import { db, verificationRecordsTable, verificationAppealsTable, verificationMobileSessionsTable } from "@workspace/db";
import { eq, and, gt } from "drizzle-orm";
import {
  GetVerificationStatusResponse, SubmitVerificationResponse,
  CreateVerificationAppealBody, CreateVerificationAppealResponse,
} from "@workspace/api-zod";
import { kycProvider } from "../kyc/index";
import crypto from "crypto";
import multer from "multer";

const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

function bufferToDataUrl(buf: Buffer, mimeType: string): string {
  return `data:${mimeType};base64,${buf.toString("base64")}`;
}

// In-memory store: userId → pending verification images
// Cleared after successful submit. Survives across multiple uploads (last upload wins per type).
const pendingVerificationUploads = new Map<string, { idImageUrl?: string; selfieUrl?: string }>();

router.get("/verification/status", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [record] = await db.select().from(verificationRecordsTable).where(eq(verificationRecordsTable.userId, req.user.id));
  if (!record) {
    res.json(GetVerificationStatusResponse.parse({ id: null, status: "not_started", rejectionReason: null, verifiedAt: null }));
    return;
  }
  res.json(GetVerificationStatusResponse.parse({
    id: record.id,
    status: record.status,
    rejectionReason: record.rejectionReason ?? null,
    verifiedAt: record.verifiedAt?.toISOString() ?? null,
  }));
});

// POST /api/verification/submit
// Accepts optional { sessionToken } for QR/mobile flow.
// For desktop flow, reads images from pendingVerificationUploads (set during upload-image).
router.post("/verification/submit", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  let idImageUrl: string | null = null;
  let selfieUrl: string | null = null;

  const { sessionToken } = req.body as { sessionToken?: string };

  if (sessionToken) {
    // QR/mobile flow: read images from the mobile session
    const [session] = await db.select().from(verificationMobileSessionsTable).where(
      and(
        eq(verificationMobileSessionsTable.token, sessionToken),
        gt(verificationMobileSessionsTable.expiresAt, new Date()),
      )
    );
    if (!session || session.userId !== req.user.id) {
      res.status(400).json({ error: "Invalid or expired mobile session" });
      return;
    }
    idImageUrl = session.idImageUrl ?? null;
    selfieUrl = session.selfieUrl ?? null;
  } else {
    // Desktop flow: read from in-memory pending store
    const pending = pendingVerificationUploads.get(req.user.id);
    idImageUrl = pending?.idImageUrl ?? null;
    selfieUrl = pending?.selfieUrl ?? null;
  }

  if (!idImageUrl || !selfieUrl) {
    res.status(400).json({ error: "Both ID photo and selfie are required. Please upload both images first." });
    return;
  }

  const kycResult = await kycProvider.submit({
    userId: req.user.id,
    idImageUrl,
    selfieUrl,
  });

  const [existing] = await db.select().from(verificationRecordsTable).where(eq(verificationRecordsTable.userId, req.user.id));
  let record;
  if (existing) {
    [record] = await db.update(verificationRecordsTable).set({
      status: kycResult.status,
      idImageUrl,
      selfieUrl,
      rejectionReason: kycResult.rejectionReason ?? null,
      updatedAt: new Date(),
    }).where(eq(verificationRecordsTable.userId, req.user.id)).returning();
  } else {
    [record] = await db.insert(verificationRecordsTable).values({
      id: crypto.randomUUID(),
      userId: req.user.id,
      status: kycResult.status,
      idImageUrl,
      selfieUrl,
      rejectionReason: kycResult.rejectionReason ?? null,
    }).returning();
  }

  // Clean up pending uploads for this user
  pendingVerificationUploads.delete(req.user.id);

  res.json(SubmitVerificationResponse.parse({
    id: record.id,
    status: record.status,
    rejectionReason: record.rejectionReason ?? null,
    verifiedAt: record.verifiedAt?.toISOString() ?? null,
  }));
});

router.post("/verification/appeal", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const parsed = CreateVerificationAppealBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid data" });
    return;
  }
  const [record] = await db.select().from(verificationRecordsTable).where(eq(verificationRecordsTable.userId, req.user.id));
  if (!record) {
    res.status(404).json({ error: "No verification record found" });
    return;
  }
  if (record.status !== "failed" && record.status !== "retry_required") {
    res.status(403).json({ error: "Appeals are only allowed when verification has failed or requires retry" });
    return;
  }
  const [appeal] = await db.insert(verificationAppealsTable).values({
    id: crypto.randomUUID(),
    userId: req.user.id,
    verificationId: record.id,
    reason: parsed.data.reason,
    documentUrls: parsed.data.documentUrls ? JSON.stringify(parsed.data.documentUrls) : null,
    status: "pending",
  }).returning();
  res.status(201).json(CreateVerificationAppealResponse.parse({
    id: appeal.id,
    status: appeal.status,
    createdAt: appeal.createdAt.toISOString(),
  }));
});

// ── Mobile session endpoints ──

// POST /api/verification/mobile-session — create a QR-linked upload session (requires desktop auth)
router.post("/verification/mobile-session", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  // Expire any existing session for this user
  await db.delete(verificationMobileSessionsTable)
    .where(eq(verificationMobileSessionsTable.userId, req.user.id));

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

  await db.insert(verificationMobileSessionsTable).values({
    token,
    userId: req.user.id,
    status: "pending",
    expiresAt,
  });

  res.json({ token, expiresAt: expiresAt.toISOString() });
});

// GET /api/verification/mobile-session/:token — poll session status (no auth, token is the credential)
router.get("/verification/mobile-session/:token", async (req: Request, res: Response) => {
  const { token } = req.params;
  const [session] = await db.select().from(verificationMobileSessionsTable).where(
    and(
      eq(verificationMobileSessionsTable.token, token),
      gt(verificationMobileSessionsTable.expiresAt, new Date()),
    )
  );
  if (!session) {
    res.status(404).json({ error: "Session not found or expired" });
    return;
  }
  res.json({
    status: session.status,
    idImageUrl: session.idImageUrl ?? null,
    selfieUrl: session.selfieUrl ?? null,
    expiresAt: session.expiresAt.toISOString(),
  });
});

// POST /api/verification/upload-image — desktop authenticated file upload
// Stores image server-side; returns { type, done } without sending base64 back to client.
router.post("/verification/upload-image", upload.single("file"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }
  const type = (req.body as { type?: string }).type;
  if (!type || !["id", "selfie"].includes(type)) {
    res.status(400).json({ error: "Missing type (id or selfie)" });
    return;
  }
  const mime = req.file.mimetype || "image/jpeg";
  const url = bufferToDataUrl(req.file.buffer, mime);
  const userId = req.user.id;
  const existing = pendingVerificationUploads.get(userId) ?? {};
  if (type === "id") {
    pendingVerificationUploads.set(userId, { ...existing, idImageUrl: url });
  } else {
    pendingVerificationUploads.set(userId, { ...existing, selfieUrl: url });
  }
  const updated = pendingVerificationUploads.get(userId)!;
  res.json({ type, done: true, idDone: !!updated.idImageUrl, selfieDone: !!updated.selfieUrl });
});

// POST /api/verification/mobile-session/:token/upload-image — mobile token-auth file upload
router.post("/verification/mobile-session/:token/upload-image", upload.single("file"), async (req: Request, res: Response) => {
  const { token } = req.params;
  const { type } = req.body as { type?: "id" | "selfie" };

  if (!req.file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }
  if (!type || !["id", "selfie"].includes(type)) {
    res.status(400).json({ error: "Missing type (id or selfie)" });
    return;
  }

  const [session] = await db.select().from(verificationMobileSessionsTable).where(
    and(
      eq(verificationMobileSessionsTable.token, token),
      gt(verificationMobileSessionsTable.expiresAt, new Date()),
    )
  );
  if (!session) {
    res.status(404).json({ error: "Session not found or expired" });
    return;
  }

  const mime = req.file.mimetype || "image/jpeg";
  const imageUrl = bufferToDataUrl(req.file.buffer, mime);

  const idImageUrl = type === "id" ? imageUrl : (session.idImageUrl ?? null);
  const selfieUrl = type === "selfie" ? imageUrl : (session.selfieUrl ?? null);
  const newStatus = idImageUrl && selfieUrl ? "complete" : idImageUrl || selfieUrl ? "partial" : "pending";

  const [updated] = await db.update(verificationMobileSessionsTable).set({
    idImageUrl: idImageUrl ?? undefined,
    selfieUrl: selfieUrl ?? undefined,
    status: newStatus as "pending" | "partial" | "complete",
    updatedAt: new Date(),
  }).where(eq(verificationMobileSessionsTable.token, token)).returning();

  res.json({
    url: imageUrl,
    status: updated.status,
    idImageUrl: updated.idImageUrl ?? null,
    selfieUrl: updated.selfieUrl ?? null,
  });
});

// PATCH /api/verification/mobile-session/:token — mobile device uploads image URLs
router.patch("/verification/mobile-session/:token", async (req: Request, res: Response) => {
  const { token } = req.params;
  const { idImageUrl, selfieUrl } = req.body as { idImageUrl?: string; selfieUrl?: string };

  const [session] = await db.select().from(verificationMobileSessionsTable).where(
    and(
      eq(verificationMobileSessionsTable.token, token),
      gt(verificationMobileSessionsTable.expiresAt, new Date()),
    )
  );
  if (!session) {
    res.status(404).json({ error: "Session not found or expired" });
    return;
  }

  const newIdImageUrl = idImageUrl ?? session.idImageUrl ?? null;
  const newSelfieUrl = selfieUrl ?? session.selfieUrl ?? null;
  const newStatus = newIdImageUrl && newSelfieUrl ? "complete" : newIdImageUrl || newSelfieUrl ? "partial" : "pending";

  const [updated] = await db.update(verificationMobileSessionsTable).set({
    idImageUrl: newIdImageUrl ?? undefined,
    selfieUrl: newSelfieUrl ?? undefined,
    status: newStatus as "pending" | "partial" | "complete",
    updatedAt: new Date(),
  }).where(eq(verificationMobileSessionsTable.token, token)).returning();

  res.json({
    status: updated.status,
    idImageUrl: updated.idImageUrl ?? null,
    selfieUrl: updated.selfieUrl ?? null,
  });
});

export default router;
