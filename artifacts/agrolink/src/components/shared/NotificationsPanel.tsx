import { useState, useRef, useEffect } from "react";
import { Bell, X, Check, MessageSquare, FileText, ShieldCheck, Star } from "lucide-react";
import { Button } from "@/components/ui/design-system";
import { useListNotifications, useMarkNotificationRead, useMarkAllNotificationsRead, getListNotificationsQueryKey } from "@workspace/api-client-react";
import { formatDistanceToNow } from "date-fns";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useNotificationsWebSocket } from "@/hooks/use-websocket";

const NOTIF_ICONS: Record<string, React.ReactNode> = {
  new_message: <MessageSquare className="w-4 h-4" />,
  contract_action: <FileText className="w-4 h-4" />,
  listing_status: <ShieldCheck className="w-4 h-4" />,
  verification_update: <ShieldCheck className="w-4 h-4" />,
  review_received: <Star className="w-4 h-4" />,
  system: <Bell className="w-4 h-4" />,
};

const NOTIF_HREF: Record<string, (data: Record<string, unknown>) => string> = {
  new_message: (d) => d.conversationId ? `/messages/${d.conversationId}` : "/messages",
  contract_action: (d) => d.contractId ? `/contracts/${d.contractId}` : "/contracts",
  listing_status: (d) => d.listingId ? `/listings/${d.listingId}` : "/my-listings",
  verification_update: () => "/verification",
  review_received: () => "/profile",
  system: () => "/dashboard",
};

interface NotificationsPanelProps {
  side?: "sidebar" | "header";
}

export default function NotificationsPanel({ side = "header" }: NotificationsPanelProps) {
  const [open, setOpen] = useState(false);
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const panelWidth = 384;
    const panelMaxHeight = window.innerHeight * 0.7;
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const openUp = spaceBelow < 200 && spaceAbove > spaceBelow;
    let left = rect.left;
    if (left + panelWidth > window.innerWidth - 12) {
      left = window.innerWidth - panelWidth - 12;
    }
    if (left < 8) left = 8;
    setPanelStyle({
      position: "fixed",
      left,
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 8, maxHeight: Math.min(spaceAbove, panelMaxHeight) }
        : { top: rect.bottom + 8, maxHeight: Math.min(spaceBelow, panelMaxHeight) }
      ),
      width: Math.min(panelWidth, window.innerWidth - 24),
      zIndex: 9999,
    });
  }, [open]);
  const { data: notifsData, refetch } = useListNotifications({ query: { enabled: true } });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  useNotificationsWebSocket((msg) => {
    if (msg.type === "new_message" || msg.type === "notification") {
      refetch();
      queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
    }
  });

  const notifications = notifsData?.notifications ?? [];
  const unreadCount = notifications.filter(n => !n.isRead).length;

  const handleMarkRead = (id: string) => {
    markRead.mutate({ notificationId: id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() })
    });
  };

  const handleMarkAllRead = () => {
    markAllRead.mutate(undefined, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() })
    });
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-full hover:bg-muted transition-colors"
        aria-label="შეტყობინებები"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div style={panelStyle} className="bg-background rounded-2xl shadow-2xl border border-border/60 flex flex-col overflow-hidden">
            
            <div className="flex items-center justify-between p-4 border-b border-border/60 shrink-0">
              <h3 className="font-bold">შეტყობინებები {unreadCount > 0 && <span className="text-xs bg-destructive text-destructive-foreground px-1.5 py-0.5 rounded-full ml-1">{unreadCount}</span>}</h3>
              <div className="flex gap-2">
                {unreadCount > 0 && (
                  <button onClick={handleMarkAllRead} className="text-xs text-primary hover:underline">ყველა წაკითხული</button>
                )}
                <button onClick={() => setOpen(false)} className="p-1 hover:bg-muted rounded-full">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {!notifications.length ? (
                <div className="p-8 text-center text-muted-foreground">
                  <Bell className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">შეტყობინებები არ არის</p>
                </div>
              ) : (
                notifications.map((notif) => {
                  const href = NOTIF_HREF[notif.type]?.(notif.data as Record<string, unknown> ?? {}) ?? "/dashboard";
                  const Icon = NOTIF_ICONS[notif.type] ?? <Bell className="w-4 h-4" />;
                  return (
                    <div key={notif.id} className={`relative flex gap-3 p-4 hover:bg-muted/50 transition-colors border-b border-border/40 last:border-0 ${!notif.isRead ? "bg-primary/3" : ""}`}>
                      <Link href={href} onClick={() => { handleMarkRead(notif.id); setOpen(false); }} className="flex gap-3 flex-1 min-w-0">
                        <div className={`p-2 rounded-xl shrink-0 ${notif.isRead ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}>
                          {Icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium leading-tight ${!notif.isRead ? "text-foreground" : "text-muted-foreground"}`}>
                            {notif.title}
                          </p>
                          {notif.body && <p className="text-xs text-muted-foreground mt-0.5 truncate">{notif.body}</p>}
                          <p className="text-[10px] text-muted-foreground mt-1">
                            {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
                          </p>
                        </div>
                      </Link>
                      {!notif.isRead && (
                        <button
                          onClick={() => handleMarkRead(notif.id)}
                          className="shrink-0 p-1 hover:bg-muted rounded-full text-muted-foreground hover:text-primary"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!notif.isRead && (
                        <div className="absolute left-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-primary" />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
