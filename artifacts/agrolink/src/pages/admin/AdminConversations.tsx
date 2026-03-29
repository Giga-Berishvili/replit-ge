import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, Button } from "@/components/ui/design-system";
import { MessageSquare, User, Search, RefreshCw, Lock, Unlock, Archive, Trash2, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface UserRef { id: string; firstName: string | null; lastName: string | null; email: string | null }
interface ConversationRow {
  id: string; farmerId: string; restaurantId: string; listingId: string | null;
  status: "active" | "archived" | "blocked";
  farmer: UserRef | null; restaurant: UserRef | null;
  lastMessageAt: string | null; createdAt: string;
}
interface MessageRow {
  id: string; conversationId: string; senderId: string; content: string | null;
  messageType: string; isRead: boolean | null; deletedAt: string | null; createdAt: string;
  sender: UserRef | null;
}

function userName(u: UserRef | null) {
  if (!u) return "—";
  const name = [u.firstName, u.lastName].filter(Boolean).join(" ");
  return name || u.email || u.id.slice(0, 8);
}

const STATUS_STYLE: Record<string, string> = {
  active: "bg-green-100 text-green-700",
  archived: "bg-muted text-muted-foreground",
  blocked: "bg-red-100 text-red-700",
};

export default function AdminConversations() {
  const { toast } = useToast();
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${base}/api/admin/conversations`, { credentials: "include" });
      if (r.ok) setConversations(await r.json().then(d => d.conversations));
    } catch { toast({ title: "შეცდომა", variant: "destructive" }); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const loadMessages = async (id: string) => {
    setSelectedId(id);
    setMessagesLoading(true);
    try {
      const r = await fetch(`${base}/api/admin/conversations/${id}/messages`, { credentials: "include" });
      if (r.ok) setMessages(await r.json().then(d => d.messages));
    } catch { toast({ title: "შეცდომა", variant: "destructive" }); }
    finally { setMessagesLoading(false); }
  };

  const updateStatus = async (id: string, status: "active" | "archived" | "blocked") => {
    try {
      const r = await fetch(`${base}/api/admin/conversations/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (r.ok) {
        setConversations(prev => prev.map(c => c.id === id ? { ...c, status } : c));
        toast({ title: `სტატუსი შეიცვალა: ${status}` });
      }
    } catch { toast({ title: "შეცდომა", variant: "destructive" }); }
  };

  const deleteMessage = async (msgId: string) => {
    try {
      const r = await fetch(`${base}/api/admin/messages/${msgId}`, { method: "DELETE", credentials: "include" });
      if (r.ok) {
        setMessages(prev => prev.map(m => m.id === msgId ? { ...m, deletedAt: new Date().toISOString() } : m));
        toast({ title: "შეტყობინება წაიშალა" });
      }
    } catch { toast({ title: "შეცდომა", variant: "destructive" }); }
  };

  const filtered = conversations.filter(c => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      userName(c.farmer).toLowerCase().includes(q) ||
      userName(c.restaurant).toLowerCase().includes(q) ||
      c.id.toLowerCase().includes(q)
    );
  });

  const selectedConv = selectedId ? conversations.find(c => c.id === selectedId) : null;

  return (
    <AdminLayout title="ჩატების კონტროლი">
      <div className="flex gap-4 h-[calc(100vh-120px)]">
        {/* Conversation list */}
        <div className="w-80 shrink-0 flex flex-col gap-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="ძებნა..."
                className="w-full pl-9 pr-3 py-2 border border-border rounded-xl text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <button onClick={load} className="p-2 rounded-xl border border-border hover:bg-muted">
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5">
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-16 bg-muted rounded-xl animate-pulse" />
              ))
            ) : filtered.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">ჩატი ვერ მოიძებნა</div>
            ) : filtered.map(conv => (
              <button
                key={conv.id}
                onClick={() => loadMessages(conv.id)}
                className={`w-full text-left p-3 rounded-xl border transition-all ${selectedId === conv.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/30 hover:bg-muted/50"}`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <MessageSquare className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${STATUS_STYLE[conv.status]}`}>
                    {conv.status}
                  </span>
                </div>
                <p className="text-xs font-medium truncate">{userName(conv.farmer)}</p>
                <p className="text-xs text-muted-foreground truncate">{userName(conv.restaurant)}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {conv.lastMessageAt ? new Date(conv.lastMessageAt).toLocaleDateString("ka-GE") : "—"}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Message viewer */}
        <div className="flex-1 flex flex-col gap-3 min-w-0">
          {selectedConv ? (
            <>
              <Card className="p-4 shrink-0">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[selectedConv.status]}`}>
                        {selectedConv.status}
                      </span>
                      <span className="text-xs text-muted-foreground">ID: {selectedConv.id.slice(0, 12)}...</span>
                    </div>
                    <div className="flex gap-4 text-sm">
                      <div><span className="text-muted-foreground">ფერმერი:</span> <span className="font-medium">{userName(selectedConv.farmer)}</span></div>
                      <div><span className="text-muted-foreground">ბიზნესი:</span> <span className="font-medium">{userName(selectedConv.restaurant)}</span></div>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {selectedConv.status !== "active" && (
                      <button onClick={() => updateStatus(selectedConv.id, "active")} title="გახსნა"
                        className="p-2 rounded-xl border border-border hover:bg-green-50 hover:border-green-300 hover:text-green-700 transition-colors">
                        <Unlock className="w-4 h-4" />
                      </button>
                    )}
                    {selectedConv.status !== "archived" && (
                      <button onClick={() => updateStatus(selectedConv.id, "archived")} title="არქივი"
                        className="p-2 rounded-xl border border-border hover:bg-muted transition-colors">
                        <Archive className="w-4 h-4" />
                      </button>
                    )}
                    {selectedConv.status !== "blocked" && (
                      <button onClick={() => updateStatus(selectedConv.id, "blocked")} title="დაბლოკვა"
                        className="p-2 rounded-xl border border-border hover:bg-red-50 hover:border-red-300 hover:text-red-700 transition-colors">
                        <Lock className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </Card>

              <div className="flex-1 overflow-y-auto space-y-2">
                {messagesLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-12 bg-muted rounded-xl animate-pulse" />
                  ))
                ) : messages.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground text-sm">შეტყობინება არ არის</div>
                ) : messages.map(msg => (
                  <div key={msg.id} className={`group flex gap-3 items-start ${msg.deletedAt ? "opacity-40" : ""}`}>
                    <div className="w-7 h-7 bg-muted rounded-full flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-3.5 h-3.5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline gap-2 mb-0.5">
                        <span className="text-xs font-semibold">{userName(msg.sender)}</span>
                        <span className="text-xs text-muted-foreground">{new Date(msg.createdAt).toLocaleString("ka-GE")}</span>
                        {msg.deletedAt && <span className="text-xs text-red-500">[წაშლილია]</span>}
                        {msg.messageType !== "text" && <span className="text-xs bg-muted px-1.5 py-0.5 rounded">{msg.messageType}</span>}
                      </div>
                      <p className="text-sm bg-muted/50 rounded-xl px-3 py-2 break-words">{msg.content || "—"}</p>
                    </div>
                    {!msg.deletedAt && (
                      <button onClick={() => deleteMessage(msg.id)}
                        className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-50 hover:text-red-600 transition-all shrink-0">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-14 h-14 bg-muted rounded-full flex items-center justify-center">
                <Eye className="w-6 h-6 text-muted-foreground" />
              </div>
              <div>
                <p className="font-semibold">ჩატის სანახავად</p>
                <p className="text-sm text-muted-foreground">მარცხნიდან აირჩიეთ ჩატი</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
