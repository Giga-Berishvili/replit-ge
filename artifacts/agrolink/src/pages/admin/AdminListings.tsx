import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import {
  Package, CheckCircle2, XCircle, Clock, AlertCircle, RefreshCw,
  Eye, ChevronDown,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

type Listing = {
  id: string;
  productName: string;
  farmerId: string;
  status: string;
  moderationStatus: string;
  moderationNote: string | null;
  createdAt: string;
};

function statusLabel(s: string) {
  switch (s) {
    case "draft": return { label: "დრაფტი", color: "bg-muted text-muted-foreground" };
    case "pending_review": return { label: "მიმოხილვაში", color: "bg-amber-100 text-amber-800" };
    case "published": return { label: "გამოქვეყნებული", color: "bg-emerald-100 text-emerald-800" };
    case "archived": return { label: "არქივი", color: "bg-gray-100 text-gray-600" };
    default: return { label: s, color: "bg-muted text-muted-foreground" };
  }
}

function modLabel(s: string) {
  switch (s) {
    case "active": return { label: "აქტიური", color: "text-emerald-600" };
    case "flagged": return { label: "დროშა", color: "text-amber-600" };
    case "under_review": return { label: "განხილვა", color: "text-blue-600" };
    case "removed": return { label: "წაშლილი", color: "text-red-600" };
    default: return { label: s, color: "text-muted-foreground" };
  }
}

export default function AdminListings() {
  const { isLoading } = useAuthGuard(true);
  const qc = useQueryClient();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  const { data, isLoading: listingsLoading, refetch } = useQuery<{ listings: Listing[] }>({
    queryKey: ["admin-listings"],
    queryFn: async () => {
      const r = await fetch("/api/admin/listings", { credentials: "include" });
      if (!r.ok) throw new Error("Unauthorized");
      return r.json();
    },
    enabled: !isLoading,
  });

  const approveMut = useMutation({
    mutationFn: async (listingId: string) => {
      const r = await fetch(`/api/listings/${listingId}/approve`, {
        method: "POST",
        credentials: "include",
      });
      if (!r.ok) throw new Error("Failed to approve");
      return r.json();
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-listings"] }); refetch(); },
  });

  const moderateMut = useMutation({
    mutationFn: async ({ id, moderationStatus, moderationNote }: { id: string; moderationStatus: string; moderationNote?: string }) => {
      const r = await fetch(`/api/admin/listings/${id}/moderation`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moderationStatus, moderationNote }),
      });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-listings"] }); refetch(); },
  });

  const listings = data?.listings ?? [];
  const pending = listings.filter(l => l.status === "pending_review");
  const published = listings.filter(l => l.status === "published");
  const total = listings.length;

  if (isLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-4 max-w-4xl mx-auto">
          <div className="h-8 bg-muted rounded-xl w-48" />
          <div className="h-64 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <PageTransition>
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Package className="w-6 h-6 text-primary" /> განცხადებების მართვა
              </h1>
              <p className="text-muted-foreground text-sm mt-1">ადმინისტრატორის პანელი</p>
            </div>
            <Button variant="outline" onClick={() => refetch()} size="sm">
              <RefreshCw className="w-4 h-4 mr-1.5" /> განახლება
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: "სულ განცხადება", value: total, icon: Package, color: "text-primary bg-primary/10" },
              { label: "მიმოხილვაში", value: pending.length, icon: Clock, color: "text-amber-600 bg-amber-50" },
              { label: "გამოქვეყნებული", value: published.length, icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50" },
            ].map(({ label, value, icon: Icon, color }) => (
              <Card key={label} className="p-5 flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{listingsLoading ? "—" : value}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
                </div>
              </Card>
            ))}
          </div>

          {listingsLoading ? (
            <Card className="p-8 text-center text-muted-foreground">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-primary" />
              <p>იტვირთება...</p>
            </Card>
          ) : listings.length === 0 ? (
            <Card className="p-12 flex flex-col items-center text-center gap-4">
              <AlertCircle className="w-16 h-16 text-muted-foreground/20" />
              <div>
                <h2 className="text-lg font-bold text-muted-foreground">განცხადებები არ არის</h2>
                <p className="text-sm text-muted-foreground/70 mt-1">ფერმერების განცხადებები აქ გამოჩნდება</p>
              </div>
            </Card>
          ) : (
            <Card className="divide-y divide-border overflow-hidden">
              {listings.map((listing) => {
                const st = statusLabel(listing.status);
                const mod = modLabel(listing.moderationStatus);
                const isExpanded = expandedId === listing.id;
                return (
                  <div key={listing.id} className="p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-sm truncate">{listing.productName}</p>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${st.color}`}>
                            {st.label}
                          </span>
                          <span className={`text-xs font-medium ${mod.color}`}>
                            {mod.label}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          ID: {listing.id.slice(0, 8)}… · {new Date(listing.createdAt).toLocaleDateString("ka-GE")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {listing.status === "pending_review" && (
                          <Button
                            size="sm"
                            onClick={() => approveMut.mutate(listing.id)}
                            isLoading={approveMut.isPending}
                            className="text-xs"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> დამტკიცება
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setExpandedId(isExpanded ? null : listing.id)}
                          className="text-xs"
                        >
                          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                        </Button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-border space-y-4">
                        {listing.moderationNote && (
                          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                            <p className="text-xs font-medium text-amber-900 mb-0.5">ადმინის შენიშვნა</p>
                            <p className="text-sm text-amber-800">{listing.moderationNote}</p>
                          </div>
                        )}
                        <div>
                          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                            შენიშვნა (სურვილისამებრ)
                          </label>
                          <textarea
                            className="w-full border border-border rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 bg-background"
                            rows={2}
                            placeholder="შეიყვანეთ შენიშვნა..."
                            value={noteInputs[listing.id] ?? ""}
                            onChange={e => setNoteInputs(p => ({ ...p, [listing.id]: e.target.value }))}
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { status: "active", label: "✓ აქტიური", variant: "outline" as const },
                            { status: "flagged", label: "⚑ დროშა", variant: "outline" as const },
                            { status: "under_review", label: "👁 განხილვა", variant: "outline" as const },
                            { status: "removed", label: "✕ წაშლა", variant: "outline" as const },
                          ].map(({ status, label, variant }) => (
                            <Button
                              key={status}
                              variant={variant}
                              size="sm"
                              className="text-xs"
                              onClick={() => moderateMut.mutate({
                                id: listing.id,
                                moderationStatus: status,
                                moderationNote: noteInputs[listing.id],
                              })}
                              isLoading={moderateMut.isPending}
                            >
                              {label}
                            </Button>
                          ))}
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs"
                            onClick={() => window.open(`/listings/${listing.id}`, "_blank")}
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" /> ნახვა
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </Card>
          )}
        </div>
      </PageTransition>
    </AppLayout>
  );
}
