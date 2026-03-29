import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import app from "./app";
import { logger } from "./lib/logger";
import { getSession, SESSION_COOKIE } from "./lib/auth";
import { addClient, removeClient, sendToUser, type AuthedWS } from "./lib/ws-clients";
import { db, conversationsTable, messagesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error("PORT environment variable is required but was not provided.");
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

function parseCookies(header: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  for (const part of header.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx < 0) continue;
    const name = part.slice(0, eqIdx).trim();
    const value = part.slice(eqIdx + 1).trim();
    try { cookies[name] = decodeURIComponent(value); } catch { cookies[name] = value; }
  }
  return cookies;
}

const httpServer = createServer(app);
const wss = new WebSocketServer({ noServer: true });

httpServer.on("upgrade", async (req, socket, head) => {
  const urlPath = req.url?.split("?")[0] ?? "";
  if (urlPath !== "/api/ws") {
    socket.destroy();
    return;
  }

  const cookies = parseCookies(req.headers.cookie ?? "");
  const sid = cookies[SESSION_COOKIE];
  if (!sid) {
    socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
    socket.destroy();
    return;
  }

  const session = await getSession(sid).catch(() => null);
  if (!session?.user?.id) {
    socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
    socket.destroy();
    return;
  }

  const user = session.user;

  wss.handleUpgrade(req, socket, head, (ws: AuthedWS) => {
    ws.userId = user.id;
    ws.userName = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email;
    ws.isAlive = true;

    addClient(user.id, ws);
    ws.send(JSON.stringify({ type: "auth_ok", userId: user.id }));

    ws.on("pong", () => { ws.isAlive = true; });

    ws.on("message", async (raw) => {
      let msg: Record<string, unknown>;
      try { msg = JSON.parse(raw.toString()) as Record<string, unknown>; } catch { return; }

      if (msg.type === "join_conversation") {
        const convId = msg.conversationId as string;
        if (!convId) return;
        const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, convId));
        if (!conv || (conv.farmerId !== user.id && conv.restaurantId !== user.id)) return;
        ws.conversationId = convId;
        ws.send(JSON.stringify({ type: "joined", conversationId: convId }));
        return;
      }

      if (msg.type === "send_message") {
        const convId = msg.conversationId as string;
        const content = (msg.content as string)?.trim();
        if (!convId || !content) return;

        const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, convId));
        if (!conv || (conv.farmerId !== user.id && conv.restaurantId !== user.id)) return;

        const [saved] = await db.insert(messagesTable).values({
          id: crypto.randomUUID(),
          conversationId: convId,
          senderId: user.id,
          content,
          messageType: (msg.messageType as string) ?? "text",
        }).returning();

        await db.update(conversationsTable)
          .set({ lastMessageAt: new Date() })
          .where(eq(conversationsTable.id, convId));

        const payload = {
          type: "new_message",
          conversationId: convId,
          message: {
            id: saved.id,
            conversationId: saved.conversationId,
            senderId: saved.senderId,
            content: saved.content,
            messageType: saved.messageType,
            createdAt: saved.createdAt?.toISOString(),
            isRead: false,
            attachments: [],
          },
        };

        const otherId = conv.farmerId === user.id ? conv.restaurantId : conv.farmerId;
        sendToUser(user.id, payload);
        sendToUser(otherId, payload);
        return;
      }

      if (msg.type === "typing") {
        const convId = (msg.conversationId as string) || ws.conversationId;
        if (!convId) return;
        const [conv] = await db
          .select({ farmerId: conversationsTable.farmerId, restaurantId: conversationsTable.restaurantId })
          .from(conversationsTable)
          .where(eq(conversationsTable.id, convId));
        if (!conv) return;
        const otherId = conv.farmerId === user.id ? conv.restaurantId : conv.farmerId;
        sendToUser(otherId, {
          type: "typing",
          conversationId: convId,
          userId: user.id,
          userName: ws.userName,
        });
      }

      if (msg.type === "read_receipt") {
        const convId = (msg.conversationId as string) || ws.conversationId;
        const messageIds = msg.messageIds as string[] | undefined;
        if (!convId || !messageIds?.length) return;
        const [conv] = await db
          .select({ farmerId: conversationsTable.farmerId, restaurantId: conversationsTable.restaurantId })
          .from(conversationsTable)
          .where(eq(conversationsTable.id, convId));
        if (!conv) return;
        const otherId = conv.farmerId === user.id ? conv.restaurantId : conv.farmerId;
        sendToUser(otherId, { type: "read_receipt", conversationId: convId, messageIds });
      }
    });

    ws.on("close", () => {
      removeClient(user.id, ws);
    });

    ws.on("error", () => {
      removeClient(user.id, ws);
    });
  });
});

const pingInterval = setInterval(() => {
  wss.clients.forEach((rawWs) => {
    const ws = rawWs as AuthedWS;
    if (ws.readyState !== WebSocket.OPEN) return;
    if (!ws.isAlive) { ws.terminate(); return; }
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

wss.on("close", () => clearInterval(pingInterval));

httpServer.listen(port, (err?: Error) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }
  logger.info({ port }, "Server listening");
});
