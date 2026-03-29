/**
 * Behavior event tracking hook.
 * Fire-and-forget — events never block the UI or throw errors to the user.
 */
import { useCallback, useRef } from "react";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
const endpoint = `${BASE}/api/behavior-event`;

type EventType = "search" | "view_listing" | "save_listing" | "click_category" | "start_chat";

interface BehaviorEventPayload {
  eventType: EventType;
  categoryId?: string | null;
  productId?: string | null;
  listingId?: string | null;
  queryText?: string | null;
  metadata?: Record<string, unknown> | null;
}

export function useBehaviorTracker() {
  const pendingRef = useRef<Set<string>>(new Set());

  const track = useCallback((payload: BehaviorEventPayload) => {
    // Dedup: don't fire the same view event twice in the same session
    if (payload.eventType === "view_listing" && payload.listingId) {
      const key = `view:${payload.listingId}`;
      if (pendingRef.current.has(key)) return;
      pendingRef.current.add(key);
    }
    if (payload.eventType === "search" && payload.queryText) {
      const key = `search:${payload.queryText}`;
      if (pendingRef.current.has(key)) return;
      pendingRef.current.add(key);
    }

    fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => {}); // swallow — never block UI
  }, []);

  return { track };
}
