import { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { Link } from "wouter";
import {
  ShieldAlert, Users, Package, Flag, Settings, ToggleLeft, ToggleRight,
  AlertTriangle, CheckCircle2, ChevronRight, BarChart3, DollarSign,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function AdminPanel() {
  const { userProfile, isLoading } = useAuthGuard(true);
  const { toast } = useToast();
  const [demoMode, setDemoMode] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [farmerPrice, setFarmerPrice] = useState("9.99");
  const [businessPrice, setBusinessPrice] = useState("29.99");
  const [settingsLoading, setSettingsLoading] = useState(true);

  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  useEffect(() => {
    fetch(`${base}/api/admin/settings`, { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) {
          setDemoMode(data.demoMode === true || data.demoMode === "true");
          if (data.farmerSubscriptionPrice) setFarmerPrice(data.farmerSubscriptionPrice);
          if (data.businessSubscriptionPrice) setBusinessPrice(data.businessSubscriptionPrice);
        }
      })
      .catch(() => {})
      .finally(() => setSettingsLoading(false));
  }, []);

  const toggleDemoMode = async () => {
    setDemoLoading(true);
    try {
      const r = await fetch(`${base}/api/admin/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ demoMode: !demoMode }),
      });
      if (r.ok) {
        setDemoMode(!demoMode);
        toast({
          title: !demoMode ? "Demo რეჟიმი ჩართულია" : "Demo რეჟიმი გამოირთო",
          description: !demoMode ? "ყველა მომხმარებელს გამოუჩნდება საიტის სტატუსი" : undefined,
        });
      }
    } catch {
      toast({ title: "შეცდომა", variant: "destructive" });
    } finally {
      setDemoLoading(false);
    }
  };

  const saveSubscriptionPrices = async () => {
    try {
      const r = await fetch(`${base}/api/admin/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          farmerSubscriptionPrice: farmerPrice,
          businessSubscriptionPrice: businessPrice,
        }),
      });
      if (r.ok) {
        toast({ title: "ფასები განახლდა" });
      } else {
        toast({ title: "შეცდომა", variant: "destructive" });
      }
    } catch {
      toast({ title: "შეცდომა", variant: "destructive" });
    }
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-4">
          <div className="h-10 bg-muted rounded-xl w-48" />
          <div className="grid grid-cols-2 gap-4">
            <div className="h-32 bg-muted rounded-2xl" />
            <div className="h-32 bg-muted rounded-2xl" />
          </div>
        </div>
      </AppLayout>
    );
  }

  if (userProfile?.role !== "admin") {
    return (
      <AppLayout>
        <div className="text-center py-20">
          <ShieldAlert className="w-16 h-16 text-destructive mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">წვდომა შეზღუდულია</h2>
          <p className="text-muted-foreground">ეს გვერდი მხოლოდ ადმინისტრატორებისთვისაა</p>
        </div>
      </AppLayout>
    );
  }

  const menuItems = [
    { href: "/admin/users", icon: Users, label: "მომხმარებლები", desc: "მომხმარებლების მართვა, მოდერაცია" },
    { href: "/admin/listings", icon: Package, label: "განცხადებები", desc: "განცხადებების მოდერაცია და კონტროლი" },
    { href: "/admin/reports", icon: Flag, label: "მოხსენებები", desc: "მომხმარებლის შეტყობინებები და საჩივრები" },
    { href: "/analytics", icon: BarChart3, label: "ანალიტიკა", desc: "სრული პლატფორმის სტატისტიკა" },
  ];

  return (
    <AppLayout>
      <PageTransition>
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <ShieldAlert className="w-7 h-7 text-primary" />
            <h1 className="text-3xl font-bold">ადმინ პანელი</h1>
          </div>
          <p className="text-muted-foreground">AgroLink Georgia-ს მართვის ცენტრი</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Demo Mode Card */}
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
              <button
                onClick={toggleDemoMode}
                disabled={demoLoading}
                className={`transition-colors ${demoMode ? "text-amber-500 hover:text-amber-600" : "text-muted-foreground hover:text-foreground"}`}
              >
                {demoMode ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
              </button>
            </div>
            <div className={`p-3 rounded-xl text-sm ${demoMode ? "bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-400 border border-amber-200 dark:border-amber-800" : "bg-muted text-muted-foreground"}`}>
              {demoMode ? (
                <p>ყველა მომხმარებელს ნაჩვენებია: <strong>"საიტი მუშაობს სატესტო რეჟიმში"</strong></p>
              ) : (
                <p>Demo რეჟიმი გამოირთული. ჩასართავად — ჩამრთველი.</p>
              )}
            </div>
          </Card>

          {/* Subscription Prices Card */}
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
              <div className="animate-pulse space-y-3">
                <div className="h-10 bg-muted rounded-xl" />
                <div className="h-10 bg-muted rounded-xl" />
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">ფერმერი (₾/თვე)</label>
                  <input
                    type="number"
                    value={farmerPrice}
                    onChange={e => setFarmerPrice(e.target.value)}
                    step="0.01"
                    min="0"
                    className="w-full border border-border rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-background"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">ბიზნესი (₾/თვე)</label>
                  <input
                    type="number"
                    value={businessPrice}
                    onChange={e => setBusinessPrice(e.target.value)}
                    step="0.01"
                    min="0"
                    className="w-full border border-border rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-background"
                  />
                </div>
                <Button size="sm" onClick={saveSubscriptionPrices} className="w-full">
                  <CheckCircle2 className="w-4 h-4 mr-2" /> ფასების შენახვა
                </Button>
              </div>
            )}
          </Card>
        </div>

        {/* Navigation Grid */}
        <div className="grid md:grid-cols-2 gap-4">
          {menuItems.map(item => (
            <Link key={item.href} href={item.href}>
              <Card className="p-5 hover:border-primary/40 transition-all cursor-pointer group flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <item.icon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="font-semibold">{item.label}</div>
                  <div className="text-xs text-muted-foreground">{item.desc}</div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
              </Card>
            </Link>
          ))}
        </div>
      </PageTransition>
    </AppLayout>
  );
}
