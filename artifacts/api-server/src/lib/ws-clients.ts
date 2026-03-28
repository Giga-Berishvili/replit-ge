import { WebSocket } from "ws";

export interface AuthedWS extends WebSocket {
  userId?: string;
  userName?: string;
  conversationId?: string;
  isAlive?: boolean;
}

const clients = new Map<string, Set<AuthedWS>>();

export function addClient(userId: string, ws: AuthedWS) {
  if (!clients.has(userId)) clients.set(userId, new Set());
  clients.get(userId)!.add(ws);
}

export function removeClient(userId: string, ws: AuthedWS) {
  clients.get(userId)?.delete(ws);
  if (clients.get(userId)?.size === 0) clients.delete(userId);
}

export function sendToUser(userId: string, data: unknown) {
  const userClients = clients.get(userId);
  if (!userClients) return;
  const payload = JSON.stringify(data);
  for (const ws of userClients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}
