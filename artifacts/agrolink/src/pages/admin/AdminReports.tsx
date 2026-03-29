import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import {
  Flag, CheckCircle2, Clock, XCircle, RefreshCw, ChevronDown, AlertCircle,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

type Report = {
  id: string;
  reporterId: string;
  targetType: string;
  targetId: string;
  reason: string;
  description: string | null;
  status: string;
  adminNote: string | null;
  resolvedBy: string | null;
  createdAt: string;
  updatedAt: string | null;
};

function statusBadge(s: string) {
  switch (s) {
    case "under_review": return { label: "განხილვაში", color: "bg-amber-100 text-amber-800" };
    case "resolved": return { label: "გადაწყვეტილი", color: "bg-emerald-100 text-emerald-800" };
    case "dismissed": return { label: "უარყოფილი", color: "bg-gray-100 text-gray-600" };
    default: return { label: s, color: "bg-muted text-muted-foreground" };
  }
}

function targetTypeLabel(t: string) {
  switch (t) {
    case "listing": return "განცხადება";
    case "user": return "მომხმარებელი";
    case "farmer": return "ფერმერი";
    default: return t;
  }
}

function reasonLabel(r: string) {
  switch (r) {
    case "spam": return "სპამი";
    case "fraud": return "თაღლითობა";
    case "inappropriate": return "შეუსაბამო კონტენტი";
    case "wrong_category": return "არასწორი კატეგორია";
    case "other": return "სხვა";
    default: return r;
  }
}

export default function AdminReports() {
  const { isLoading } = useAuthGuard(true);
  const qc = useQueryClient();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  const { data, isLoading: reportsLoading, refetch } = useQuery<{ reports: Report[] }>({
    queryKey: ["admin-reports"],
    queryFn: async () => {
      const r = await fetch("/api/admin/reports", { credentials: "include" });
      if (!r.ok) throw new Error("Unauthorized");
      return r.json();
    },
    enabled: !isLoading,
  });

  const resolveMut = useMutation({
    mutationFn: async ({ id, status, adminNote }: { id: string; status: string; adminNote?: string }) => {
      const r = await fetch(`/api/admin/reports/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminNote }),
      });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-reports"] }); refetch(); },
  });

  const reports = data?.reports ?? [];
  const pending = reports.filter(r => r.status === "under_review");
  const resolved = reports.filter(r => r.status === "resolved");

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
                <Flag className="w-6 h-6 text-primary" /> ანგარიშები და ჩივილები
              </h1>
              <p className="text-muted-foreground text-sm mt-1">ადმინისტრატორის პანელი</p>
            </div>
            <Button variant="outline" onClick={() => refetch()} size="sm">
              <RefreshCw className="w-4 h-4 mr-1.5" /> განახლება
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: "სულ ანგარიში", value: reports.length, icon: Flag, color: "text-primary bg-primary/10" },
              { label: "განხილვაში", value: pending.length, icon: Clock, color: "text-amber-600 bg-amber-50" },
              { label: "გადაწყვეტილი", value: resolved.length, icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50" },
            ].map(({ label, value, icon: Icon, color }) => (
              <Card key={label} className="p-5 flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{reportsLoading ? "—" : value}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
                </div>
              </Card>
            ))}
          </div>

          {reportsLoading ? (
            <Card className="p-8 text-center text-muted-foreground">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-primary" />
              <p>იტვირთება...</p>
            </Card>
          ) : reports.length === 0 ? (
            <Card className="p-12 flex flex-col items-center text-center gap-4">
              <AlertCircle className="w-16 h-16 text-muted-foreground/20" />
              <div>
                <h2 className="text-lg font-bold text-muted-foreground">ანგარიშები არ არის</h2>
                <p className="text-sm text-muted-foreground/70 mt-1">მომხმარებლების ჩივილები აქ გამოჩნდება</p>
              </div>
            </Card>
          ) : (
            <Card className="divide-y divide-border overflow-hidden">
              {reports.map((report) => {
                const badge = statusBadge(report.status);
                const isExpanded = expandedId === report.id;
                return (
                  <div key={report.id} className="p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${badge.color}`}>
                            {badge.label}
                          </span>
                          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                            {targetTypeLabel(report.targetType)}
                          </span>
                          <p className="text-sm font-medium">{reasonLabel(report.reason)}</p>
                        </div>
                        {report.description && (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">{report.description}</p>
                        )}
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {new Date(report.createdAt).toLocaleDateString("ka-GE")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {report.status === "under_review" && (
                          <Button
                            size="sm"
                            onClick={() => resolveMut.mutate({ id: report.id, status: "resolved" })}
                            isLoading={resolveMut.isPending}
                            className="text-xs"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> გადაჭრა
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setExpandedId(isExpanded ? null : report.id)}
                          className="text-xs"
                        >
                          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                        </Button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-border space-y-4">
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-muted-foreground font-medium mb-0.5">სამიზნე ID</p>
                            <p className="font-mono">{report.targetId.slice(0, 12)}…</p>
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-muted-foreground font-medium mb-0.5">მომხმარებელი</p>
                            <p className="font-mono">{report.reporterId.slice(0, 12)}…</p>
                          </div>
                        </div>
                        {report.description && (
                          <div className="bg-muted/30 rounded-lg p-3">
                            <p className="text-xs font-medium text-muted-foreground mb-1">დეტალები</p>
                            <p className="text-sm">{report.description}</p>
                          </div>
                        )}
                        {report.adminNote && (
                          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                            <p className="text-xs font-medium text-blue-900 mb-0.5">ადმინის შენიშვნა</p>
                            <p className="text-sm text-blue-800">{report.adminNote}</p>
                          </div>
                        )}
                        <div>
                          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                            ადმინის შენიშვნა
                          </label>
                          <textarea
                            className="w-full border border-border rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 bg-background"
                            rows={2}
                            placeholder="შეიყვანეთ შენიშვნა..."
                            value={noteInputs[report.id] ?? ""}
                            onChange={e => setNoteInputs(p => ({ ...p, [report.id]: e.target.value }))}
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { status: "under_review", label: "👁 განხილვა" },
                            { status: "resolved", label: "✓ გადაჭრა" },
                            { status: "dismissed", label: "✕ უარყოფა" },
                          ].map(({ status, label }) => (
                            <Button
                              key={status}
                              variant="outline"
                              size="sm"
                              className="text-xs"
                              onClick={() => resolveMut.mutate({
                                id: report.id,
                                status,
                                adminNote: noteInputs[report.id],
                              })}
                              isLoading={resolveMut.isPending}
                            >
                              {label}
                            </Button>
                          ))}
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
