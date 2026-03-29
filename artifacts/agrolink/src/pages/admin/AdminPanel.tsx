import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, Button } from "@/components/ui/design-system";
import { Link } from "wouter";
import {
  Users, Package, Flag, MessageSquare, ShieldCheck,
  Database, ToggleLeft, ToggleRight, AlertTriangle, CheckCircle2,
  DollarSign, TrendingUp, Clock,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Stats {
  totalUsers: number;
  totalListings: number;
  totalConversations: number;
  pendingVerifications: number;
  openReports: number;
  publishedListings: number;
  pendingListings: number;
}

export default function AdminPanel() {
  const { toast } = useToast();
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  const [stats, setStats] = useState<Stats | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [farmerPrice, setFarmerPrice] = useState("9.99");
  const [businessPrice, setBusinessPrice] = useState("29.99");
  const [settingsLoading, setSettingsLoading] = useState(true);

  useEffect(() => {
    fetch(`${base}/api/admin/settings`, { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) {
          setDemoMode(data.demoMode === true || data.demoMode === "true");
          if (data.farmerSubscriptionPrice) setFarmerPrice(data.farmerSubscriptionPrice);
          if (data.businessSubscriptionPrice) setBusinessPrice(data.businessSubscriptionPrice);
        }
      }).catch(() => {}).finally(() => setSettingsLoading(false));

    fetch(`${base}/api/admin/stats`, { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setStats(data); })
      .catch(() => {});
  }, []);

  const toggleDemoMode = async () => {
    setDemoLoading(true);
    try {
      const r = await fetch(`${base}/api/admin/settings`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ demoMode: !demoMode }),
      });
      if (r.ok) {
        setDemoMode(p => !p);
        toast({ title: !demoMode ? "Demo რეჟიმი ჩართულია" : "Demo რეჟიმი გამოირთო" });
      }
    } catch { toast({ title: "შეცდომა", variant: "destructive" }); }
    finally { setDemoLoading(false); }
  };

  const saveSubscriptionPrices = async () => {
    try {
      const r = await fetch(`${base}/api/admin/settings`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ farmerSubscriptionPrice: farmerPrice, businessSubscriptionPrice: businessPrice }),
      });
      if (r.ok) toast({ title: "ფასები განახლდა" });
      else toast({ title: "შეცდომა", variant: "destructive" });
    } catch { toast({ title: "შეცდომა", variant: "destructive" }); }
  };

  const statCards = stats ? [
    { label: "მომხმარებლები", value: stats.totalUsers, icon: Users, href: "/admin/users", color: "bg-blue-50 text-blue-600" },
    { label: "განცხადებები", value: stats.totalListings, icon: Package, href: "/admin/listings", color: "bg-green-50 text-green-600" },
    { label: "ჩატები", value: stats.totalConversations, icon: MessageSquare, href: "/admin/conversations", color: "bg-purple-50 text-purple-600" },
    { label: "ვერიფიკაცია მოლოდინი", value: stats.pendingVerifications, icon: ShieldCheck, href: "/admin/verification", color: "bg-amber-50 text-amber-600" },
    { label: "გახსნილი მოხსენებები", value: stats.openReports, icon: Flag, href: "/admin/reports", color: "bg-red-50 text-red-600" },
    { label: "გამოქვეყნებული", value: stats.publishedListings, icon: TrendingUp, href: "/admin/listings", color: "bg-emerald-50 text-emerald-600" },
    { label: "განხილვაში", value: stats.pendingListings, icon: Clock, href: "/admin/listings", color: "bg-orange-50 text-orange-600" },
    { label: "მონაცემთა ბაზა", value: "→", icon: Database, href: "/admin/database", color: "bg-slate-50 text-slate-600" },
  ] : [];

  return (
    <AdminLayout title="დეშბორდი">
      <div className="max-w-5xl space-y-6">
        {/* Stats grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {stats ? statCards.map(card => (
            <Link key={card.href + card.label} href={card.href}>
              <Card className="p-4 hover:border-primary/40 cursor-pointer transition-all group">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${card.color}`}>
                  <card.icon className="w-4 h-4" />
                </div>
                <p className="text-2xl font-bold">{card.value}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{card.label}</p>
              </Card>
            </Link>
          )) : (
            Array.from({ length: 8 }).map((_, i) => (
              <Card key={i} className="p-4 animate-pulse">
                <div className="w-9 h-9 bg-muted rounded-xl mb-3" />
                <div className="h-7 bg-muted rounded mb-1 w-12" />
                <div className="h-3 bg-muted rounded w-20" />
              </Card>
            ))
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Demo mode */}
          <Card className="p-6">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${demoMode ? "bg-amber-100 text-amber-700" : "bg-muted text-muted-foreground"}`}>
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold">Demo რეჟიმი</h3>
                  <p className="text-xs text-muted-foreground">საიტი სატესტო რეჟიმში</p>
                </div>
              </div>
              <button onClick={toggleDemoMode} disabled={demoLoading}
                className={`transition-colors ${demoMode ? "text-amber-500" : "text-muted-foreground hover:text-foreground"}`}>
                {demoMode ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
              </button>
            </div>
            <div className={`p-3 rounded-xl text-sm ${demoMode ? "bg-amber-50 text-amber-800 border border-amber-200" : "bg-muted text-muted-foreground"}`}>
              {demoMode ? <p>ჩართულია: <strong>"საიტი მუშაობს სატესტო რეჟიმში"</strong></p> : <p>Demo რეჟიმი გამოირთული.</p>}
            </div>
          </Card>

          {/* Subscription Prices */}
          <Card className="p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <DollarSign className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold">გამოწერის ფასები</h3>
                <p className="text-xs text-muted-foreground">თვიური გამოწერა</p>
              </div>
            </div>
            {settingsLoading ? (
              <div className="animate-pulse space-y-3"><div className="h-10 bg-muted rounded-xl" /><div className="h-10 bg-muted rounded-xl" /></div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">ფერმერი (₾/თვე)</label>
                  <input type="number" value={farmerPrice} onChange={e => setFarmerPrice(e.target.value)} step="0.01" min="0"
                    className="w-full border border-border rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-background" />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">ბიზნესი (₾/თვე)</label>
                  <input type="number" value={businessPrice} onChange={e => setBusinessPrice(e.target.value)} step="0.01" min="0"
                    className="w-full border border-border rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-background" />
                </div>
                <Button size="sm" onClick={saveSubscriptionPrices} className="w-full">
                  <CheckCircle2 className="w-4 h-4 mr-2" /> ფასების შენახვა
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}
