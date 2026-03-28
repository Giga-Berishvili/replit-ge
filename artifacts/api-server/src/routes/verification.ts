import { Router, type IRouter, type Request, type Response } from "express";
import { db, verificationRecordsTable, verificationAppealsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  GetVerificationStatusResponse, SubmitVerificationBody, SubmitVerificationResponse,
  CreateVerificationAppealBody, CreateVerificationAppealResponse,
} from "@workspace/api-zod";
import { kycProvider } from "../kyc/index";
import crypto from "crypto";

const router: IRouter = Router();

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

router.post("/verification/submit", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const parsed = SubmitVerificationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid data" });
    return;
  }
  const kycResult = await kycProvider.submit({
    userId: req.user.id,
    idImageUrl: parsed.data.idImageUrl,
    selfieUrl: parsed.data.selfieUrl,
  });

  const [existing] = await db.select().from(verificationRecordsTable).where(eq(verificationRecordsTable.userId, req.user.id));
  let record;
  if (existing) {
    [record] = await db.update(verificationRecordsTable).set({
      status: kycResult.status,
      idImageUrl: parsed.data.idImageUrl ?? existing.idImageUrl,
      selfieUrl: parsed.data.selfieUrl ?? existing.selfieUrl,
      rejectionReason: kycResult.rejectionReason ?? null,
      updatedAt: new Date(),
    }).where(eq(verificationRecordsTable.userId, req.user.id)).returning();
  } else {
    [record] = await db.insert(verificationRecordsTable).values({
      id: crypto.randomUUID(),
      userId: req.user.id,
      status: kycResult.status,
      idImageUrl: parsed.data.idImageUrl,
      selfieUrl: parsed.data.selfieUrl,
      rejectionReason: kycResult.rejectionReason ?? null,
    }).returning();
  }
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

export default router;
