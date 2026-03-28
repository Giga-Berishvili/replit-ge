import { Router, type IRouter, type Request, type Response } from "express";
import { db, supportTicketsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import {
  GetSupportTicketsResponse,
  CreateSupportTicketBody, CreateSupportTicketResponse,
} from "@workspace/api-zod";
import crypto from "crypto";

const router: IRouter = Router();

router.get("/support/tickets", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const tickets = await db.select().from(supportTicketsTable)
    .where(eq(supportTicketsTable.userId, req.user.id))
    .orderBy(desc(supportTicketsTable.createdAt));
  res.json(GetSupportTicketsResponse.parse({
    tickets: tickets.map(t => ({
      id: t.id,
      subject: t.subject,
      description: t.description,
      status: t.status,
      adminNote: t.adminNote ?? null,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    })),
  }));
});

router.post("/support/tickets", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const parsed = CreateSupportTicketBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid data" });
    return;
  }
  const [ticket] = await db.insert(supportTicketsTable).values({
    id: crypto.randomUUID(),
    userId: req.user.id,
    subject: parsed.data.subject,
    description: parsed.data.description,
    status: "open",
  }).returning();
  res.status(201).json(CreateSupportTicketResponse.parse({
    id: ticket.id,
    subject: ticket.subject,
    status: ticket.status,
    createdAt: ticket.createdAt.toISOString(),
  }));
});

export default router;
