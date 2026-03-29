import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, Button } from "@/components/ui/design-system";
import { ShieldCheck, ShieldX, Clock, RefreshCw, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface UserRef { id: string; firstName: string | null; lastName: string | null; email: string | null }
interface VerificationRow {
  id: string; userId: string; status: string;
  idImageUrl: string | null; selfieUrl: string | null;
  rejectionReason: string | null; verifiedAt: string | null; reviewedAt: string | null;
  createdAt: string; updatedAt: string;
  user: UserRef | null;
}

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  pending:      { label: "მოლოდინი", color: "bg-amber-100 text-amber-700" },
  under_review: { label: "განხილვაში", color: "bg-blue-100 text-blue-700" },
  verified:     { label: "ვერიფიცირებული", color: "bg-green-100 text-green-700" },
  failed:       { label: "უარყოფილია", color: "bg-red-100 text-red-700" },
  retry_required: { label: "განმეორება", color: "bg-orange-100 text-orange-700" },
};

function userName(u: UserRef | null) {
  if (!u) return "—";
  const name = [u.firstName, u.lastName].filter(Boolean).join(" ");
  return name || u.email || "—";
}

export default function AdminVerification() {
  const { toast } = useToast();
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  const [records, setRecords] = useState<VerificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<VerificationRow | null>(null);
  const [updating, setUpdating] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${base}/api/admin/verification`, { credentials: "include" });
      if (r.ok) setRecords(await r.json().then(d => d.records));
    } catch { toast({ title: "შეცდომა", variant: "destructive" }); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const updateStatus = async (id: string, status: string) => {
    setUpdating(true);
    try {
      const r = await fetch(`${base}/api/admin/verification/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, rejectionReason: rejectionReason || undefined }),
      });
      if (r.ok) {
        const updated = { ...selected!, status, rejectionReason: rejectionReason || null, reviewedAt: new Date().toISOString() };
        setSelected(updated as VerificationRow);
        setRecords(prev => prev.map(r => r.id === id ? updated as VerificationRow : r));
        toast({ title: "სტატუსი განახლდა" });
        setRejectionReason("");
      }
    } catch { toast({ title: "შეცდომა", variant: "destructive" }); }
    finally { setUpdating(false); }
  };

  const filtered = records.filter(r => {
    if (!search) return true;
    const q = search.toLowerCase();
    return userName(r.user).toLowerCase().includes(q) || r.user?.email?.toLowerCase().includes(q);
  });

  return (
    <AdminLayout title="ვერიფიკაციის მართვა">
      <div className="max-w-6xl">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
          {Object.entries(STATUS_CONFIG).map(([status, cfg]) => {
            const count = records.filter(r => r.status === status).length;
            return (
              <Card key={status} className="p-3 text-center">
                <p className="text-xl font-bold">{count}</p>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cfg.color}`}>{cfg.label}</span>
              </Card>
            );
          })}
        </div>

        <div className="flex gap-4">
          {/* List */}
          <div className="flex-1 min-w-0">
            <div className="flex gap-2 mb-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="მომხმარებლის ძებნა..."
                  className="w-full pl-9 pr-3 py-2 border border-border rounded-xl text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <button onClick={load} className="p-2 rounded-xl border border-border hover:bg-muted">
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>

            <div className="space-y-2">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-16 bg-muted rounded-xl animate-pulse" />)
              ) : filtered.map(record => {
                const cfg = STATUS_CONFIG[record.status] ?? { label: record.status, color: "bg-muted text-muted-foreground" };
                return (
                  <button
                    key={record.id}
                    onClick={() => { setSelected(record); setRejectionReason(""); }}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${selected?.id === record.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/30 hover:bg-muted/30"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{userName(record.user)}</p>
                        <p className="text-xs text-muted-foreground truncate">{record.user?.email}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cfg.color}`}>{cfg.label}</span>
                        <span className="text-xs text-muted-foreground">{new Date(record.createdAt).toLocaleDateString("ka-GE")}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detail pane */}
          {selected && (
            <div className="w-80 shrink-0">
              <Card className="p-5 space-y-4">
                <div>
                  <h3 className="font-bold mb-1">{userName(selected.user)}</h3>
                  <p className="text-xs text-muted-foreground">{selected.user?.email}</p>
                  <div className="flex gap-2 mt-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_CONFIG[selected.status]?.color ?? "bg-muted"}`}>
                      {STATUS_CONFIG[selected.status]?.label ?? selected.status}
                    </span>
                  </div>
                </div>

                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>გაგზავნა: {new Date(selected.createdAt).toLocaleString("ka-GE")}</p>
                  {selected.reviewedAt && <p>განხილვა: {new Date(selected.reviewedAt).toLocaleString("ka-GE")}</p>}
                  {selected.verifiedAt && <p>ვერიფ.: {new Date(selected.verifiedAt).toLocaleString("ka-GE")}</p>}
                </div>

                {/* Document images */}
                <div className="space-y-3">
                  {selected.idImageUrl && (
                    <div>
                      <p className="text-xs font-medium mb-1.5">📄 ID დოკუმენტი</p>
                      <img
                        src={selected.idImageUrl}
                        alt="ID Document"
                        className="w-full rounded-xl border border-border object-contain max-h-48 bg-muted cursor-zoom-in"
                        onClick={() => {
                          const w = window.open("", "_blank");
                          if (w) { w.document.write(`<html><body style="margin:0;background:#000"><img src="${selected.idImageUrl}" style="max-width:100%;max-height:100vh;display:block;margin:auto"></body></html>`); }
                        }}
                      />
                    </div>
                  )}
                  {selected.selfieUrl && (
                    <div>
                      <p className="text-xs font-medium mb-1.5">🤳 სელფი</p>
                      <img
                        src={selected.selfieUrl}
                        alt="Selfie"
                        className="w-full rounded-xl border border-border object-contain max-h-48 bg-muted cursor-zoom-in"
                        onClick={() => {
                          const w = window.open("", "_blank");
                          if (w) { w.document.write(`<html><body style="margin:0;background:#000"><img src="${selected.selfieUrl}" style="max-width:100%;max-height:100vh;display:block;margin:auto"></body></html>`); }
                        }}
                      />
                    </div>
                  )}
                  {!selected.idImageUrl && !selected.selfieUrl && (
                    <p className="text-xs text-muted-foreground">ფოტოები არ არის</p>
                  )}
                </div>

                {selected.rejectionReason && (
                  <div className="bg-red-50 border border-red-100 rounded-xl p-3">
                    <p className="text-xs font-medium text-red-700 mb-1">უარყოფის მიზეზი:</p>
                    <p className="text-xs text-red-600">{selected.rejectionReason}</p>
                  </div>
                )}

                {/* Rejection reason input */}
                {["pending", "under_review"].includes(selected.status) && (
                  <div>
                    <label className="text-xs font-medium block mb-1.5">უარყოფის მიზეზი (თუ უარყოფთ)</label>
                    <textarea
                      value={rejectionReason}
                      onChange={e => setRejectionReason(e.target.value)}
                      placeholder="არასრული ინფო, ბუნდოვანი ფოტო..."
                      rows={2}
                      className="w-full border border-border rounded-xl px-3 py-2 text-xs bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                    />
                  </div>
                )}

                {/* Action buttons */}
                <div className="space-y-2">
                  {selected.status !== "under_review" && (
                    <Button size="sm" variant="outline" className="w-full" disabled={updating}
                      onClick={() => updateStatus(selected.id, "under_review")}>
                      <Clock className="w-3.5 h-3.5 mr-1.5" /> განხილვაში გადატანა
                    </Button>
                  )}
                  {selected.status !== "verified" && (
                    <Button size="sm" className="w-full bg-green-600 hover:bg-green-700" disabled={updating}
                      onClick={() => updateStatus(selected.id, "verified")}>
                      <ShieldCheck className="w-3.5 h-3.5 mr-1.5" /> ვერიფიკაციის დამტკიცება
                    </Button>
                  )}
                  {!["failed", "retry_required"].includes(selected.status) && (
                    <Button size="sm" variant="outline" className="w-full border-red-200 text-red-600 hover:bg-red-50" disabled={updating}
                      onClick={() => updateStatus(selected.id, "failed")}>
                      <ShieldX className="w-3.5 h-3.5 mr-1.5" /> უარყოფა
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="w-full border-orange-200 text-orange-600 hover:bg-orange-50" disabled={updating}
                    onClick={() => updateStatus(selected.id, "retry_required")}>
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> ხელახლა ატვირთვა
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
