import { useEffect, useRef, useCallback, useState } from "react";
import { useAuth } from "@workspace/replit-auth-web";

export type WSMessage = {
  type: string;
  [key: string]: unknown;
};

function buildWsUrl(): string {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  return `${protocol}//${window.location.host}${base}/api/ws`;
}

export function useChatWebSocket(
  conversationId: string | undefined,
  onMessage: (msg: WSMessage) => void,
) {
  const { user } = useAuth();
  const wsRef = useRef<WebSocket | null>(null);
  const onMessageRef = useRef(onMessage);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCountRef = useRef(0);
  const unmountedRef = useRef(false);
  const [connected, setConnected] = useState(false);

  onMessageRef.current = onMessage;

  const send = useCallback((data: WSMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  const sendTyping = useCallback(() => {
    if (!conversationId) return;
    send({ type: "typing", conversationId });
  }, [send, conversationId]);

  const sendMessage = useCallback((
    content: string,
    messageType = "text",
    attachments?: Array<{ url: string; fileName?: string; fileType?: string; fileSize?: string }>,
  ) => {
    if (!conversationId) return;
    send({ type: "send_message", conversationId, content, messageType, attachments });
  }, [send, conversationId]);

  useEffect(() => {
    if (!user?.id || !conversationId) return;
    unmountedRef.current = false;
    retryCountRef.current = 0;

    function connect() {
      if (unmountedRef.current) return;
      const ws = new WebSocket(buildWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        retryCountRef.current = 0;
        setTimeout(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "join_conversation", conversationId }));
          }
        }, 100);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as WSMessage;
          if (msg.type === "auth_ok" || (msg.type === "joined" && msg.conversationId === conversationId)) {
            setConnected(true);
          }
          onMessageRef.current(msg);
        } catch {}
      };

      ws.onclose = () => {
        setConnected(false);
        if (unmountedRef.current) return;
        const delay = Math.min(1000 * 2 ** retryCountRef.current, 30000);
        retryCountRef.current++;
        retryRef.current = setTimeout(connect, delay);
      };

      ws.onerror = () => setConnected(false);
    }

    connect();

    return () => {
      unmountedRef.current = true;
      if (retryRef.current) clearTimeout(retryRef.current);
      wsRef.current?.close();
      setConnected(false);
    };
  }, [user?.id, conversationId]);

  return { connected, sendMessage, sendTyping };
}

// ── Singleton notification WebSocket ─────────────────────────────────────────
// Shared across all consumers so only one WS connection is ever open.
let _notifWs: WebSocket | null = null;
let _notifUserId: string | null = null;
let _notifRetryTimeout: ReturnType<typeof setTimeout> | null = null;
let _notifRetryCount = 0;
const _notifListeners = new Set<(msg: WSMessage) => void>();

function scheduleNotifReconnect(userId: string) {
  if (_notifRetryTimeout) return;
  const delay = Math.min(1000 * 2 ** _notifRetryCount, 30000);
  _notifRetryCount++;
  _notifRetryTimeout = setTimeout(() => {
    _notifRetryTimeout = null;
    if (_notifListeners.size > 0) ensureNotifWs(userId);
  }, delay);
}

function ensureNotifWs(userId: string) {
  if (_notifWs && _notifWs.readyState !== WebSocket.CLOSED && _notifUserId === userId) return;
  if (_notifWs) { _notifWs.close(); _notifWs = null; }
  _notifUserId = userId;
  const ws = new WebSocket(buildWsUrl());
  ws.onopen = () => { _notifRetryCount = 0; };
  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data) as WSMessage;
      _notifListeners.forEach(fn => fn(msg));
    } catch {}
  };
  ws.onclose = () => {
    if (_notifWs === ws) {
      _notifWs = null;
      if (_notifListeners.size > 0) scheduleNotifReconnect(userId);
    }
  };
  _notifWs = ws;
}

export function useNotificationsWebSocket(
  onMessage: (msg: WSMessage) => void,
) {
  const { user } = useAuth();
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  const listener = useCallback((msg: WSMessage) => {
    onMessageRef.current(msg);
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    _notifRetryCount = 0;
    ensureNotifWs(user.id);
    _notifListeners.add(listener);
    return () => {
      _notifListeners.delete(listener);
    };
  }, [user?.id, listener]);
}
