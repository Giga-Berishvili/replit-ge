import { Router, type IRouter, type Request, type Response } from "express";
import { db, notificationsTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import {
  ListNotificationsResponse, MarkNotificationReadParams, MarkNotificationReadResponse,
  MarkAllNotificationsReadResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/notifications", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const notifs = await db.select().from(notificationsTable)
    .where(eq(notificationsTable.userId, req.user.id))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(50);
  const unreadCount = notifs.filter(n => !n.isRead).length;
  res.json(ListNotificationsResponse.parse({
    notifications: notifs.map(n => ({
      id: n.id,
      userId: n.userId,
      type: n.type,
      title: n.title,
      body: n.body ?? null,
      data: n.data ?? null,
      isRead: n.isRead ?? false,
      createdAt: n.createdAt.toISOString(),
    })),
    unreadCount,
  }));
});

router.post("/notifications/read-all", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const result = await db.update(notificationsTable)
    .set({ isRead: true, readAt: new Date() })
    .where(and(eq(notificationsTable.userId, req.user.id), eq(notificationsTable.isRead, false)))
    .returning({ id: notificationsTable.id });
  res.json(MarkAllNotificationsReadResponse.parse({ success: true, updatedCount: result.length }));
});

router.post("/notifications/:notificationId/read", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const params = MarkNotificationReadParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }
  await db.update(notificationsTable).set({ isRead: true, readAt: new Date() })
    .where(and(eq(notificationsTable.id, params.data.notificationId), eq(notificationsTable.userId, req.user.id)));
  res.json(MarkNotificationReadResponse.parse({ success: true }));
});

export default router;
