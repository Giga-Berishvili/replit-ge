import { Router, type IRouter, type Request, type Response } from "express";
import { db, contractsTable, contractFeedbackTable, conversationsTable, messagesTable, notificationsTable } from "@workspace/db";
import { eq, desc, or } from "drizzle-orm";
import { recalculateReliabilityScore } from "../lib/reliabilityScore";
import {
  ListContractsResponse, CreateContractBody,
  GetContractParams, GetContractResponse, ContractActionParams, ContractActionBody, ContractActionResponse,
  ReviseContractParams, ReviseContractBody,
} from "@workspace/api-zod";
import crypto from "crypto";
import { requireRole } from "../middlewares/roleMiddleware";
import { sendToUser } from "../lib/ws-clients";

const router: IRouter = Router();

function buildContractPayload(contract: typeof contractsTable.$inferSelect) {
  return {
    id: contract.id,
    conversationId: contract.conversationId,
    buyerId: contract.buyerId,
    sellerId: contract.sellerId,
    productName: contract.productName ?? null,
    quantity: contract.quantity?.toString() ?? null,
    unit: contract.unit ?? null,
    pricePerUnit: contract.pricePerUnit?.toString() ?? null,
    deliverySchedule: contract.deliverySchedule ?? null,
    deliveryLocation: contract.deliveryLocation ?? null,
    deliveryStartDate: contract.deliveryStartDate ?? null,
    paymentTerms: contract.paymentTerms ?? null,
    breachHandling: contract.breachHandling ?? null,
    specialNotes: contract.specialNotes ?? null,
    farmerCounterNote: contract.farmerCounterNote ?? null,
    draftGeorgian: contract.draftGeorgian ?? null,
    simpleSummary: contract.simpleSummary ?? null,
    legalWarnings: (contract.legalWarnings as string[]) ?? [],
    status: contract.status,
    naturalLanguageRequest: contract.naturalLanguageRequest ?? null,
    createdAt: contract.createdAt.toISOString(),
    updatedAt: contract.updatedAt.toISOString(),
  };
}

// ── List proposals ─────────────────────────────────────────────────────────────
router.get("/contracts", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = req.user.id;
  const contracts = await db.select().from(contractsTable)
    .where(or(eq(contractsTable.buyerId, userId), eq(contractsTable.sellerId, userId)))
    .orderBy(desc(contractsTable.createdAt));
  res.json({
    contracts: contracts.map(c => ({
      id: c.id,
      conversationId: c.conversationId,
      buyerId: c.buyerId,
      sellerId: c.sellerId,
      productName: c.productName ?? null,
      status: c.status,
      createdAt: c.createdAt.toISOString(),
    })),
  });
});

// ── Create proposal — sends to farmer immediately ──────────────────────────────
router.post("/contracts", requireRole("restaurant"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const parsed = CreateContractBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const userId = req.user.id;

  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, parsed.data.conversationId));
  if (!conv) { res.status(404).json({ error: "Conversation not found" }); return; }
  if (conv.restaurantId !== userId) {
    res.status(403).json({ error: "Only the restaurant party can create a proposal for this conversation" });
    return;
  }

  const {
    conversationId, listingId,
    productName, quantity, unit, pricePerUnit,
    deliveryStartDate, deliverySchedule, deliveryLocation,
    paymentTerms, breachHandling, specialNotes,
  } = parsed.data;

  const productSummary = productName
    ? `${productName}${quantity ? ` — ${quantity}${unit || ""}` : ""}${pricePerUnit ? ` × ${pricePerUnit}₾` : ""}`
    : "შეთავაზება";

  const [contract] = await db.insert(contractsTable).values({
    id: crypto.randomUUID(),
    conversationId,
    listingId: listingId ?? null,
    buyerId: userId,
    sellerId: conv.farmerId,
    productName: productName ?? null,
    quantity: quantity ?? null,
    unit: unit ?? null,
    pricePerUnit: pricePerUnit ?? null,
    deliveryStartDate: deliveryStartDate ?? null,
    deliverySchedule: deliverySchedule ?? null,
    deliveryLocation: deliveryLocation ?? null,
    paymentTerms: paymentTerms ?? null,
    breachHandling: breachHandling ?? null,
    specialNotes: specialNotes ?? null,
    status: "sent_to_farmer",
    simpleSummary: productSummary,
    legalWarnings: [],
  }).returning();

  // Post formatted proposal card message into chat
  await db.insert(messagesTable).values({
    conversationId,
    senderId: userId,
    content: contract.id,
    messageType: "contract_action",
  }).catch((e) => console.error("[contracts]", e));

  // Notify the farmer
  await db.insert(notificationsTable).values({
    userId: conv.farmerId,
    type: "contract_action",
    title: "შეთავაზება მიღებულია",
    body: `მყიდველმა გამოგიგზავნათ შეთავაზება: ${productSummary}`,
    data: { contractId: contract.id, conversationId },
  }).catch((e) => console.error("[contracts]", e));

  sendToUser(conv.farmerId, {
    type: "notification",
    notificationType: "contract_action",
    contractId: contract.id,
    conversationId,
  });
  const chatRefresh = { type: "message_sent", conversationId };
  sendToUser(conv.farmerId, chatRefresh);
  sendToUser(conv.restaurantId, chatRefresh);

  res.status(201).json(buildContractPayload(contract));
});

// ── Get proposal detail ────────────────────────────────────────────────────────
router.get("/contracts/:contractId", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = GetContractParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const userId = req.user.id;
  const [contract] = await db.select().from(contractsTable).where(eq(contractsTable.id, params.data.contractId));
  if (!contract || (contract.buyerId !== userId && contract.sellerId !== userId)) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(buildContractPayload(contract));
});

// ── Revise proposal — buyer updates all fields when farmer counter-proposed ────
router.post("/contracts/:contractId/revise", requireRole("restaurant"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = ReviseContractParams.safeParse(req.params);
  const body = ReviseContractBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const userId = req.user.id;

  const [contract] = await db.select().from(contractsTable).where(eq(contractsTable.id, params.data.contractId));
  if (!contract || contract.buyerId !== userId) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  if (contract.status !== "revision_requested") {
    res.status(409).json({ error: "Proposal is not in revision_requested status" });
    return;
  }

  const productSummary = body.data.productName
    ? `${body.data.productName}${body.data.quantity ? ` — ${body.data.quantity}${body.data.unit || ""}` : ""}${body.data.pricePerUnit ? ` × ${body.data.pricePerUnit}₾` : ""}`
    : (contract.simpleSummary ?? "შეთავაზება");

  const [updated] = await db.update(contractsTable).set({
    productName: body.data.productName ?? contract.productName,
    quantity: body.data.quantity ?? contract.quantity,
    unit: body.data.unit ?? contract.unit,
    pricePerUnit: body.data.pricePerUnit ?? contract.pricePerUnit,
    deliveryStartDate: body.data.deliveryStartDate ?? contract.deliveryStartDate,
    deliverySchedule: body.data.deliverySchedule ?? contract.deliverySchedule,
    deliveryLocation: body.data.deliveryLocation ?? contract.deliveryLocation,
    paymentTerms: body.data.paymentTerms ?? contract.paymentTerms,
    breachHandling: body.data.breachHandling ?? contract.breachHandling,
    specialNotes: body.data.specialNotes ?? contract.specialNotes,
    simpleSummary: productSummary,
    farmerCounterNote: null,
    status: "sent_to_farmer",
    updatedAt: new Date(),
  }).where(eq(contractsTable.id, params.data.contractId)).returning();

  // Post new proposal card message (update)
  await db.insert(messagesTable).values({
    conversationId: contract.conversationId,
    senderId: userId,
    content: contract.id,
    messageType: "contract_action",
  }).catch((e) => console.error("[contracts]", e));

  await db.insert(notificationsTable).values({
    userId: contract.sellerId,
    type: "contract_action",
    title: "შეთავაზება განახლდა",
    body: "მყიდველმა გამოაგზავნა შეთავაზების განახლება — გთხოვთ გადახედოთ.",
    data: { contractId: contract.id, conversationId: contract.conversationId },
  }).catch((e) => console.error("[contracts]", e));

  sendToUser(contract.sellerId, { type: "notification", notificationType: "contract_action", contractId: contract.id });
  const reviseRefresh = { type: "message_sent", conversationId: contract.conversationId };
  sendToUser(contract.sellerId, reviseRefresh);
  sendToUser(contract.buyerId, reviseRefresh);

  res.json(buildContractPayload(updated));
});

// ── Proposal action ────────────────────────────────────────────────────────────
router.post("/contracts/:contractId/action", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const params = ContractActionParams.safeParse(req.params);
  const body = ContractActionBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const userId = req.user.id;

  const [contract] = await db.select().from(contractsTable).where(eq(contractsTable.id, params.data.contractId));
  if (!contract || (contract.buyerId !== userId && contract.sellerId !== userId)) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const isFarmer = contract.sellerId === userId;
  const isBuyer = contract.buyerId === userId;

  let newStatus = contract.status;
  let notifyUserId: string | null = null;
  let notifTitle = "";
  let notifBody = "";
  let farmerCounterNote: string | null = contract.farmerCounterNote;

  if (isFarmer) {
    if (!["sent_to_farmer", "revision_requested"].includes(contract.status)) {
      res.status(409).json({ error: "Proposal is not awaiting farmer response" });
      return;
    }
    const farmerMap: Record<string, typeof contract.status> = {
      accepted: "farmer_accepted",
      rejected: "farmer_rejected",
      revision_requested: "revision_requested",
    };
    newStatus = farmerMap[body.data.action] ?? contract.status;
    if (body.data.action === "revision_requested") {
      farmerCounterNote = body.data.note ?? null;
    }
    notifyUserId = contract.buyerId;
    notifTitle = body.data.action === "accepted"
      ? "ფერმერმა მიიღო შეთავაზება"
      : body.data.action === "rejected"
        ? "ფერმერმა უარყო შეთავაზება"
        : "ფერმერი ითხოვს ცვლილებებს";
    notifBody = body.data.note || "";
  } else if (isBuyer) {
    if (contract.status !== "farmer_accepted") {
      res.status(409).json({ error: "Proposal is not awaiting buyer final approval" });
      return;
    }
    if (body.data.action === "accepted") {
      newStatus = "both_approved";
    } else if (body.data.action === "rejected") {
      newStatus = "cancelled";
    } else {
      newStatus = "sent_to_farmer";
    }
    notifyUserId = contract.sellerId;
    notifTitle = newStatus === "both_approved"
      ? "შეთანხმება მიღწეულია"
      : newStatus === "sent_to_farmer"
        ? "მყიდველი ითხოვს ხელახლა განხილვას"
        : "შეთავაზება გაუქმდა";
    notifBody = body.data.note || "";
  }

  const updateData: Partial<typeof contractsTable.$inferInsert> = {
    status: newStatus,
    updatedAt: new Date(),
  };
  if (isFarmer && body.data.action === "revision_requested") {
    updateData.farmerCounterNote = farmerCounterNote ?? undefined;
  }
  if (newStatus === "both_approved") {
    updateData.buyerApprovedAt = new Date();
    updateData.farmerApprovedAt = new Date();
  }

  const [updated] = await db.update(contractsTable)
    .set(updateData)
    .where(eq(contractsTable.id, params.data.contractId))
    .returning();

  await db.insert(contractFeedbackTable).values({
    id: crypto.randomUUID(),
    contractId: contract.id,
    userId,
    action: body.data.action,
    note: body.data.note ?? null,
  }).catch((e) => console.error("[contracts]", e));

  const statusLabel: Record<string, string> = {
    farmer_accepted: "ფერმერმა მიიღო შეთავაზება",
    farmer_rejected: "ფერმერმა უარყო შეთავაზება",
    revision_requested: body.data.note
      ? `ფერმერი ითხოვს ცვლილებებს: ${body.data.note}`
      : "ფერმერი ითხოვს ცვლილებებს",
    both_approved: "შეთანხმება მიღწეულია",
    cancelled: "შეთავაზება გაუქმდა",
  };
  if (statusLabel[newStatus]) {
    await db.insert(messagesTable).values({
      conversationId: contract.conversationId,
      senderId: userId,
      content: statusLabel[newStatus],
      messageType: "system",
    }).catch((e) => console.error("[contracts]", e));
  }

  if (notifyUserId) {
    await db.insert(notificationsTable).values({
      userId: notifyUserId,
      type: "contract_action",
      title: notifTitle,
      body: notifBody || undefined,
      data: { contractId: contract.id, conversationId: contract.conversationId },
    }).catch((e) => console.error("[contracts]", e));
    sendToUser(notifyUserId, { type: "notification", notificationType: "contract_action", contractId: contract.id });
  }
  const actionRefresh = { type: "message_sent", conversationId: contract.conversationId };
  sendToUser(contract.sellerId, actionRefresh);
  sendToUser(contract.buyerId, actionRefresh);

  res.json(buildContractPayload(updated));

  // Fire-and-forget reliability score recalculation on terminal states
  if (newStatus === "both_approved" || newStatus === "cancelled") {
    recalculateReliabilityScore(contract.sellerId).catch(() => {});
  }
});

export default router;
