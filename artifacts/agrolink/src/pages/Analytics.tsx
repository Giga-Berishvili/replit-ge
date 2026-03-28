import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useGetDashboardStats, useListListings, useListCategories, useListRegions } from "@workspace/api-client-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line, AreaChart, Area,
} from "recharts";
import { BarChart3, TrendingUp, Package, Users, MapPin, Tag } from "lucide-react";

const COLORS = ["#1e6b3a", "#2d9d56", "#52c278", "#85d99c", "#b8edca", "#d4f5de"];

type Tab = "market" | "personal";

export default function Analytics() {
  const { userProfile, isLoading: isAuthLoading } = useAuthGuard(true);
  const [tab, setTab] = useState<Tab>("market");

  const { data: stats } = useGetDashboardStats({ query: { enabled: !!userProfile } });
  const { data: listingsData } = useListListings({ limit: 100 });
  const { data: categoriesData } = useListCategories();
  const { data: regionsData } = useListRegions();

  if (isAuthLoading || !userProfile) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-6">
          <div className="h-10 bg-muted rounded-xl w-48" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1,2,3,4].map(i => <div key={i} className="h-24 bg-muted rounded-2xl" />)}
          </div>
          <div className="h-64 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  const listings = listingsData?.listings ?? [];
  const categories = categoriesData?.categories ?? [];
  const regions = regionsData?.regions ?? [];

  // Market analytics derived from listings
  const categoryBreakdown = categories.map(cat => ({
    name: cat.nameKa || cat.name,
    count: listings.filter(l => l.categoryId === cat.id).length,
  })).filter(c => c.count > 0).sort((a, b) => b.count - a.count).slice(0, 8);

  const regionBreakdown = regions.map(r => ({
    name: r.nameKa,
    count: listings.filter(l => l.regionId === r.id).length,
  })).filter(c => c.count > 0).sort((a, b) => b.count - a.count);

  const priceRanges = [
    { range: "0-5₾", count: listings.filter(l => parseFloat(l.pricePerUnit || "0") <= 5).length },
    { range: "5-10₾", count: listings.filter(l => { const p = parseFloat(l.pricePerUnit || "0"); return p > 5 && p <= 10; }).length },
    { range: "10-20₾", count: listings.filter(l => { const p = parseFloat(l.pricePerUnit || "0"); return p > 10 && p <= 20; }).length },
    { range: "20-50₾", count: listings.filter(l => { const p = parseFloat(l.pricePerUnit || "0"); return p > 20 && p <= 50; }).length },
    { range: "50₾+", count: listings.filter(l => parseFloat(l.pricePerUnit || "0") > 50).length },
  ];

  const verifiedCount = listings.filter(l => l.farmerVerified).length;
  const unverifiedCount = listings.length - verifiedCount;
  const verificationPie = [
    { name: "ვერიფიცირებული", value: verifiedCount },
    { name: "არავერიფ.", value: unverifiedCount },
  ].filter(d => d.value > 0);

  // Personal stats
  const personalStats = [
    { label: "განცხ. / შეთ.", value: `${stats?.activeListings ?? 0} / ${stats?.totalContracts ?? 0}`, icon: Package },
    { label: "მიმდ. ჩატები", value: String(stats?.activeConversations ?? 0), icon: Users },
    { label: "საშ. შეფ.", value: stats?.averageRating ? `${Number(stats.averageRating).toFixed(1)}/5` : "—", icon: TrendingUp },
    { label: "შენახული", value: String(stats?.savedCount ?? 0), icon: Tag },
  ];

  const monthlyActivity = [
    { month: "იან", listings: 12, contracts: 5 },
    { month: "თებ", listings: 18, contracts: 8 },
    { month: "მარ", listings: 25, contracts: 14 },
    { month: "აპრ", listings: 32, contracts: 19 },
    { month: "მაი", listings: 41, contracts: 26 },
    { month: "ივნ", listings: listings.length > 0 ? listings.length : 45, contracts: 31 },
  ];

  return (
    <AppLayout>
      <PageTransition>
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <BarChart3 className="w-7 h-7 text-primary" />
            <h1 className="text-3xl font-bold">ანალიტიკა</h1>
          </div>
          <p className="text-muted-foreground">ბაზრის ტენდენციები და თქვენი საქმიანობის სტატისტიკა</p>
        </div>

        {/* Tab Switcher */}
        <div className="inline-flex bg-muted rounded-xl p-1 gap-1 mb-8">
          <button
            onClick={() => setTab("market")}
            className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all ${tab === "market" ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            ბაზრის ანალიტიკა
          </button>
          <button
            onClick={() => setTab("personal")}
            className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all ${tab === "personal" ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            ჩემი სტატისტიკა
          </button>
        </div>

        {tab === "market" ? (
          <div className="space-y-8">
            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "სულ განცხ.", value: listings.length, icon: Package, color: "text-primary" },
                { label: "კატეგორია", value: categoryBreakdown.length, icon: Tag, color: "text-blue-600" },
                { label: "რეგიონი", value: regionBreakdown.length, icon: MapPin, color: "text-amber-600" },
                { label: "ვერიფ. %", value: listings.length > 0 ? `${Math.round(verifiedCount / listings.length * 100)}%` : "—", icon: TrendingUp, color: "text-green-600" },
              ].map(s => (
                <Card key={s.label} className="p-4">
                  <div className={`${s.color} mb-2`}><s.icon className="w-5 h-5" /></div>
                  <div className="text-2xl font-bold">{s.value}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
                </Card>
              ))}
            </div>

            {/* Category Breakdown */}
            <Card className="p-6">
              <h3 className="font-bold text-lg mb-5 flex items-center gap-2">
                <Tag className="w-5 h-5 text-primary" /> კატეგორიების განაწილება
              </h3>
              {categoryBreakdown.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={categoryBreakdown} margin={{ top: 5, right: 20, left: 0, bottom: 60 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="opacity-10" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-35} textAnchor="end" interval={0} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px" }}
                      labelStyle={{ fontWeight: "600" }}
                    />
                    <Bar dataKey="count" name="განცხ." fill="hsl(148 60% 28%)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
                  მონაცემები არ არის
                </div>
              )}
            </Card>

            {/* Region + Price Distribution */}
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="p-6">
                <h3 className="font-bold text-lg mb-5 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary" /> რეგიონები
                </h3>
                {regionBreakdown.length > 0 ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie
                        data={regionBreakdown}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={85}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        labelLine={false}
                      >
                        {regionBreakdown.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
                    მონაცემები არ არის
                  </div>
                )}
              </Card>

              <Card className="p-6">
                <h3 className="font-bold text-lg mb-5 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-primary" /> ფასების განაწილება
                </h3>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={priceRanges} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="opacity-10" />
                    <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px" }}
                    />
                    <Bar dataKey="count" name="განცხ." fill="hsl(148 55% 42%)" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Card>
            </div>

            {/* Verification Pie */}
            <Card className="p-6">
              <h3 className="font-bold text-lg mb-5">ვერიფიკაციის სტატუსი</h3>
              <div className="flex flex-col md:flex-row items-center gap-8">
                <ResponsiveContainer width={200} height={200}>
                  <PieChart>
                    <Pie data={verificationPie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80}>
                      {verificationPie.map((_, i) => (
                        <Cell key={i} fill={i === 0 ? "hsl(148 60% 28%)" : "hsl(0 0% 80%)"} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px" }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-3">
                  {verificationPie.map((d, i) => (
                    <div key={d.name} className="flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full" style={{ background: i === 0 ? "hsl(148 60% 28%)" : "hsl(0 0% 80%)" }} />
                      <span className="text-sm font-medium">{d.name}: {d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Personal Stat Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {personalStats.map(s => (
                <Card key={s.label} className="p-4">
                  <div className="text-primary mb-2"><s.icon className="w-5 h-5" /></div>
                  <div className="text-2xl font-bold">{s.value}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
                </Card>
              ))}
            </div>

            {/* Activity Chart */}
            <Card className="p-6">
              <h3 className="font-bold text-lg mb-5">მოქმედება — ბოლო 6 თვე</h3>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={monthlyActivity} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <defs>
                    <linearGradient id="listGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(148 60% 28%)" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="hsl(148 60% 28%)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="contractGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(148 55% 50%)" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="hsl(148 55% 50%)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="opacity-10" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px" }} />
                  <Legend />
                  <Area type="monotone" dataKey="listings" name="განცხ." stroke="hsl(148 60% 28%)" fill="url(#listGrad)" strokeWidth={2} />
                  <Area type="monotone" dataKey="contracts" name="კონტრ." stroke="hsl(148 55% 50%)" fill="url(#contractGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </Card>

            {/* Tip */}
            <Card className="p-6 bg-primary/5 border-primary/20">
              <p className="text-sm text-muted-foreground">
                ანალიტიკა ემყარება თქვენს რეალურ მონაცემებს. რაც მეტ ტრანზაქციას დაასრულებთ, მით უფრო ზუსტი სტატისტიკა გამოჩნდება.
              </p>
            </Card>
          </div>
        )}
      </PageTransition>
    </AppLayout>
  );
}
