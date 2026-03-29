import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import {
  Users, ShieldCheck, Store, UserX, RefreshCw, ChevronDown, AlertCircle,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

type AdminUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: string | null;
  moderationStatus: string;
  moderationNote: string | null;
  createdAt: string;
};

function roleLabel(r: string | null) {
  switch (r) {
    case "farmer": return { label: "ფერმერი", color: "bg-emerald-100 text-emerald-800", icon: "🌾" };
    case "restaurant": return { label: "ბიზნესი", color: "bg-blue-100 text-blue-800", icon: "🏢" };
    case "admin": return { label: "ადმინი", color: "bg-purple-100 text-purple-800", icon: "🛡" };
    default: return { label: "უროლო", color: "bg-muted text-muted-foreground", icon: "👤" };
  }
}

function statusColor(s: string) {
  switch (s) {
    case "active": return "text-emerald-600";
    case "warned": return "text-amber-600";
    case "suspended": return "text-orange-600";
    case "banned": return "text-red-600";
    default: return "text-muted-foreground";
  }
}

function statusLabel(s: string) {
  switch (s) {
    case "active": return "აქტიური";
    case "warned": return "გაფრთხილებული";
    case "suspended": return "შეჩერებული";
    case "banned": return "დაბლოკილი";
    default: return s;
  }
}

export default function AdminUsers() {
  const { isLoading } = useAuthGuard(true);
  const qc = useQueryClient();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  const { data, isLoading: usersLoading, refetch } = useQuery<{ users: AdminUser[] }>({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const r = await fetch("/api/admin/users", { credentials: "include" });
      if (!r.ok) throw new Error("Unauthorized");
      return r.json();
    },
    enabled: !isLoading,
  });

  const moderateMut = useMutation({
    mutationFn: async ({ id, moderationStatus, moderationNote }: { id: string; moderationStatus: string; moderationNote?: string }) => {
      const r = await fetch(`/api/admin/users/${id}/moderation`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moderationStatus, moderationNote }),
      });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-users"] }); refetch(); },
  });

  const users = data?.users ?? [];
  const farmers = users.filter(u => u.role === "farmer");
  const businesses = users.filter(u => u.role === "restaurant");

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
                <Users className="w-6 h-6 text-primary" /> მომხმარებლების მართვა
              </h1>
              <p className="text-muted-foreground text-sm mt-1">ადმინისტრატორის პანელი</p>
            </div>
            <Button variant="outline" onClick={() => refetch()} size="sm">
              <RefreshCw className="w-4 h-4 mr-1.5" /> განახლება
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: "სულ მომხმარებელი", value: users.length, icon: Users, color: "text-primary bg-primary/10" },
              { label: "ფერმერი", value: farmers.length, icon: ShieldCheck, color: "text-emerald-600 bg-emerald-50" },
              { label: "ბიზნესი", value: businesses.length, icon: Store, color: "text-blue-600 bg-blue-50" },
            ].map(({ label, value, icon: Icon, color }) => (
              <Card key={label} className="p-5 flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{usersLoading ? "—" : value}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
                </div>
              </Card>
            ))}
          </div>

          {usersLoading ? (
            <Card className="p-8 text-center text-muted-foreground">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-primary" />
              <p>იტვირთება...</p>
            </Card>
          ) : users.length === 0 ? (
            <Card className="p-12 flex flex-col items-center text-center gap-4">
              <AlertCircle className="w-16 h-16 text-muted-foreground/20" />
              <div>
                <h2 className="text-lg font-bold text-muted-foreground">მომხმარებლები არ არიან</h2>
                <p className="text-sm text-muted-foreground/70 mt-1">მომხმარებლები გამოჩნდებიან რეგისტრაციისას</p>
              </div>
            </Card>
          ) : (
            <Card className="divide-y divide-border overflow-hidden">
              {users.map((user) => {
                const role = roleLabel(user.role);
                const isExpanded = expandedId === user.id;
                const name = [user.firstName, user.lastName].filter(Boolean).join(" ") || "სახელი არ არის";
                return (
                  <div key={user.id} className="p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-lg">{role.icon}</span>
                          <p className="font-semibold text-sm">{name}</p>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${role.color}`}>
                            {role.label}
                          </span>
                          <span className={`text-xs font-medium ${statusColor(user.moderationStatus)}`}>
                            {statusLabel(user.moderationStatus)}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {user.email} · {new Date(user.createdAt).toLocaleDateString("ka-GE")}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setExpandedId(isExpanded ? null : user.id)}
                        className="text-xs shrink-0"
                      >
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                      </Button>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-border space-y-4">
                        {user.moderationNote && (
                          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                            <p className="text-xs font-medium text-amber-900 mb-0.5">ადმინის შენიშვნა</p>
                            <p className="text-sm text-amber-800">{user.moderationNote}</p>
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
                            value={noteInputs[user.id] ?? ""}
                            onChange={e => setNoteInputs(p => ({ ...p, [user.id]: e.target.value }))}
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { status: "active", label: "✓ აქტიური" },
                            { status: "warned", label: "⚠ გაფრთხ." },
                            { status: "suspended", label: "⏸ შეჩერება" },
                            { status: "banned", label: "✕ დაბლოკვა" },
                          ].map(({ status, label }) => (
                            <Button
                              key={status}
                              variant="outline"
                              size="sm"
                              className="text-xs"
                              onClick={() => moderateMut.mutate({
                                id: user.id,
                                moderationStatus: status,
                                moderationNote: noteInputs[user.id],
                              })}
                              isLoading={moderateMut.isPending}
                            >
                              {label}
                            </Button>
                          ))}
                        </div>
                        {user.moderationStatus !== "active" && (
                          <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">
                            <UserX className="w-3.5 h-3.5 shrink-0" />
                            ეს მომხმარებელი შეზღუდულია
                          </div>
                        )}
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
