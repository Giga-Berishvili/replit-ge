import { Router, type IRouter, type Request, type Response } from "express";
import { db, contractsTable, contractFeedbackTable, conversationsTable, messagesTable, notificationsTable } from "@workspace/db";
import { eq, desc, or } from "drizzle-orm";
import {
  ListContractsResponse, CreateContractBody,
  GetContractParams, GetContractResponse, ContractActionParams, ContractActionBody, ContractActionResponse,
  ReviseContractParams, ReviseContractBody,
} from "@workspace/api-zod";
import crypto from "crypto";
import { requireRole } from "../middlewares/roleMiddleware";
import { sendToUser } from "../lib/ws-clients";

const router: IRouter = Router();

function generateGeorgianDraft(naturalRequest: string): string {
  const today = new Date().toLocaleDateString("ka-GE");
  return [
    "მიწოდების ხელშეკრულება",
    `გაფორმების თარიღი: ${today}`,
    "",
    "მხარეები:",
    "• მყიდველი (რესტორანი / HoReCa)",
    "• გამყიდველი (ფერმერი)",
    "",
    "1. საქონელი და პირობები",
    naturalRequest,
    "",
    "2. გამყიდველის ვალდებულებები",
    "   გამყიდველი ვალდებულია მიაწოდოს შეთანხმებული პროდუქტი შეთანხმებულ ვადაში.",
    "",
    "3. მყიდველის ვალდებულებები",
    "   მყიდველი ვალდებულია განახორციელოს გადახდა შეთანხმებული პირობების შესაბამისად.",
    "",
    "4. ვადა და შეწყვეტა",
    "   ხელშეკრულება ძალაში შედის ხელმოწერის მომენტიდან.",
    "",
    "5. დავის გადაწყვეტა",
    "   ნებისმიერი დავა წყდება ორმხრივი მოლაპარაკებით, საჭიროების შემთხვევაში — საარბიტრაჟო სასამართლოს გზით.",
    "",
    "⚠️ სამართლებრივი გაფრთხილება: ეს ხელშეკრულება AI-ის დახმარებით შეიქმნა. იურიდიულ ძალაში შესვლამდე მიმართეთ სამართლებრივ კონსულტანტს.",
  ].join("\n");
}

function generateSimpleSummary(naturalRequest: string): string {
  return naturalRequest.slice(0, 200);
}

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
    paymentTerms: contract.paymentTerms ?? null,
    breachHandling: contract.breachHandling ?? null,
    specialNotes: contract.specialNotes ?? null,
    draftGeorgian: contract.draftGeorgian ?? null,
    simpleSummary: contract.simpleSummary ?? null,
    legalWarnings: (contract.legalWarnings as string[]) ?? [],
    status: contract.status,
    naturalLanguageRequest: contract.naturalLanguageRequest ?? null,
    createdAt: contract.createdAt.toISOString(),
    updatedAt: contract.updatedAt.toISOString(),
  };
}

// ── List contracts ────────────────────────────────────────────────────────────
router.get("/contracts", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = req.user.id;
  const contracts = await db.select().from(contractsTable)
    .where(or(eq(contractsTable.buyerId, userId), eq(contractsTable.sellerId, userId)))
    .orderBy(desc(contractsTable.createdAt));
  res.json(ListContractsResponse.parse({
    contracts: contracts.map(c => ({
      id: c.id,
      conversationId: c.conversationId,
      buyerId: c.buyerId,
      sellerId: c.sellerId,
      productName: c.productName ?? null,
      status: c.status,
      createdAt: c.createdAt.toISOString(),
    })),
  }));
});

// ── Create contract — sends immediately to farmer ─────────────────────────────
router.post("/contracts", requireRole("restaurant"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const parsed = CreateContractBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const userId = req.user.id;

  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, parsed.data.conversationId));
  if (!conv) { res.status(404).json({ error: "Conversation not found" }); return; }
  if (conv.restaurantId !== userId) {
    res.status(403).json({ error: "Only the restaurant party can create a contract for this conversation" });
    return;
  }

  const {
    conversationId, listingId, naturalLanguageRequest,
    productName, quantity, unit, pricePerUnit,
    deliverySchedule, deliveryLocation, paymentTerms, draftGeorgian,
  } = parsed.data;

  // Use the client-generated draft if provided (matches what the user reviewed),
  // otherwise fall back to server-side generation.
  const finalDraft = draftGeorgian || generateGeorgianDraft(naturalLanguageRequest);
  const summary = generateSimpleSummary(naturalLanguageRequest);

  const [contract] = await db.insert(contractsTable).values({
    id: crypto.randomUUID(),
    conversationId,
    listingId: listingId ?? null,
    buyerId: userId,
    sellerId: conv.farmerId,
    naturalLanguageRequest,
    productName: productName ?? null,
    quantity: quantity ?? null,
    unit: unit ?? null,
    pricePerUnit: pricePerUnit ?? null,
    deliverySchedule: deliverySchedule ?? null,
    deliveryLocation: deliveryLocation ?? null,
    paymentTerms: paymentTerms ?? null,
    status: "sent_to_farmer",
    draftGeorgian: finalDraft,
    simpleSummary: summary,
    legalWarnings: ["ეს ხელშეკრულება AI-ის დახმარებით შეიქმნა. გირჩევთ, გადამოწმება მოახდინოთ იურიდიულ სპეციალისტთან."],
  }).returning();

  // Post a system message into the chat thread
  await db.insert(messagesTable).values({
    conversationId,
    senderId: userId,
    content: `📄 კონტრაქტის შეთავაზება გამოგზავნილია — "${summary.slice(0, 80)}"`,
    messageType: "contract_action",
  }).catch((e) => console.error("[contracts]", e));

  // Notify the farmer
  await db.insert(notificationsTable).values({
    userId: conv.farmerId,
    type: "contract_action",
    title: "კონტრაქტის შეთავაზება",
    body: `მყიდველმა გამოგიგზავნათ კონტრაქტი განსახილველად.`,
    data: { contractId: contract.id, conversationId: parsed.data.conversationId },
  }).catch((e) => console.error("[contracts]", e));

  // Push real-time notification to farmer
  sendToUser(conv.farmerId, {
    type: "notification",
    notificationType: "contract_action",
    contractId: contract.id,
    conversationId: parsed.data.conversationId,
  });
  // Trigger chat refresh for both participants
  const chatRefresh = { type: "message_sent", conversationId: parsed.data.conversationId };
  sendToUser(conv.farmerId, chatRefresh);
  sendToUser(conv.restaurantId, chatRefresh);

  res.status(201).json(GetContractResponse.parse(buildContractPayload(contract)));
});

// ── Get contract detail ───────────────────────────────────────────────────────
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
  res.json(GetContractResponse.parse(buildContractPayload(contract)));
});

// ── Revise contract — buyer updates in-place when farmer requested revision ────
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
    res.status(409).json({ error: "Contract is not in revision_requested status" });
    return;
  }

  const finalDraft = body.data.draftGeorgian || generateGeorgianDraft(body.data.naturalLanguageRequest);

  const [updated] = await db.update(contractsTable).set({
    naturalLanguageRequest: body.data.naturalLanguageRequest,
    productName: body.data.productName ?? contract.productName,
    quantity: body.data.quantity ?? contract.quantity,
    unit: body.data.unit ?? contract.unit,
    pricePerUnit: body.data.pricePerUnit ?? contract.pricePerUnit,
    deliverySchedule: body.data.deliverySchedule ?? contract.deliverySchedule,
    deliveryLocation: body.data.deliveryLocation ?? contract.deliveryLocation,
    paymentTerms: body.data.paymentTerms ?? contract.paymentTerms,
    draftGeorgian: finalDraft,
    simpleSummary: generateSimpleSummary(body.data.naturalLanguageRequest),
    status: "sent_to_farmer",
    updatedAt: new Date(),
  }).where(eq(contractsTable.id, params.data.contractId)).returning();

  // Post system message
  await db.insert(messagesTable).values({
    conversationId: contract.conversationId,
    senderId: userId,
    content: "📄 კონტრაქტი განახლდა და ხელახლა გაიგზავნა ფერმერთან",
    messageType: "contract_action",
  }).catch((e) => console.error("[contracts]", e));

  // Notify the farmer
  await db.insert(notificationsTable).values({
    userId: contract.sellerId,
    type: "contract_action",
    title: "კონტრაქტი განახლდა",
    body: "მყიდველმა შეასწორა კონტრაქტი — გთხოვთ გადახედოთ.",
    data: { contractId: contract.id, conversationId: contract.conversationId },
  }).catch((e) => console.error("[contracts]", e));

  sendToUser(contract.sellerId, { type: "notification", notificationType: "contract_action", contractId: contract.id });
  // Trigger chat refresh for both participants
  const reviseRefresh = { type: "message_sent", conversationId: contract.conversationId };
  sendToUser(contract.sellerId, reviseRefresh);
  sendToUser(contract.buyerId, reviseRefresh);

  res.json(GetContractResponse.parse(buildContractPayload(updated)));
});

// ── Contract action ───────────────────────────────────────────────────────────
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

  if (isFarmer) {
    // Farmer can act when contract is sent_to_farmer or revision_requested
    if (!["sent_to_farmer", "revision_requested"].includes(contract.status)) {
      res.status(409).json({ error: "Contract is not awaiting farmer response" });
      return;
    }
    const farmerMap: Record<string, typeof contract.status> = {
      accepted: "farmer_accepted",
      rejected: "farmer_rejected",
      revision_requested: "revision_requested",
    };
    newStatus = farmerMap[body.data.action] ?? contract.status;
    notifyUserId = contract.buyerId;
    notifTitle = body.data.action === "accepted" ? "ფერმერმა დაეთანხმა კონტრაქტს" : body.data.action === "rejected" ? "ფერმერმა უარყო კონტრაქტი" : "ფერმერი ითხოვს კორექტირებას";
    notifBody = body.data.note || "";
  } else if (isBuyer) {
    // Buyer can give final approval when farmer has accepted
    if (contract.status !== "farmer_accepted") {
      res.status(409).json({ error: "Contract is not awaiting buyer final approval" });
      return;
    }
    if (body.data.action === "accepted") {
      newStatus = "both_approved";
    } else if (body.data.action === "rejected") {
      newStatus = "cancelled";
    } else {
      newStatus = "sent_to_farmer"; // Re-send for revision
    }
    notifyUserId = contract.sellerId;
    notifTitle = newStatus === "both_approved"
      ? "კონტრაქტი ორივე მხარემ დაამტკიცა"
      : newStatus === "sent_to_farmer"
        ? "მყიდველი ითხოვს ხელახლა განხილვას"
        : "კონტრაქტი გაუქმდა";
    notifBody = body.data.note || "";
  }

  const [updated] = await db.update(contractsTable)
    .set({ status: newStatus, updatedAt: new Date() })
    .where(eq(contractsTable.id, params.data.contractId))
    .returning();

  await db.insert(contractFeedbackTable).values({
    id: crypto.randomUUID(),
    contractId: contract.id,
    userId,
    action: body.data.action,
    note: body.data.note ?? null,
  }).catch((e) => console.error("[contracts]", e));

  // Post a system message into the conversation
  const statusLabel: Record<string, string> = {
    farmer_accepted: "ფერმერმა მიიღო კონტრაქტი",
    farmer_rejected: "ფერმერმა უარყო კონტრაქტი",
    revision_requested: "კონტრაქტი კორექტირებას ელოდება",
    both_approved: "✅ კონტრაქტი ძალაშია — ორივე მხარემ დაამტკიცა",
    cancelled: "კონტრაქტი გაუქმდა",
  };
  if (statusLabel[newStatus]) {
    await db.insert(messagesTable).values({
      conversationId: contract.conversationId,
      senderId: userId,
      content: statusLabel[newStatus],
      messageType: "system",
    }).catch((e) => console.error("[contracts]", e));
  }

  // Notify the other party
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
  // Trigger chat refresh for both participants so system message appears live
  const actionRefresh = { type: "message_sent", conversationId: contract.conversationId };
  sendToUser(contract.sellerId, actionRefresh);
  sendToUser(contract.buyerId, actionRefresh);

  res.json(ContractActionResponse.parse(buildContractPayload(updated)));
});

export default router;
