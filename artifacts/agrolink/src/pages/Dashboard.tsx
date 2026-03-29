import React, { useState as useLocalState } from "react";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ListingCard } from "@/components/shared/ListingCard";
import { ProfileCompletenessBar } from "@/components/shared/ProfileCompletenessWidget";
import {
  useGetVerificationStatus,
  useGetMyListings,
  useGetFarmerProfile,
  useGetRestaurantProfile,
  useGetDashboardStats,
  useGetSavedItems,
  useListContracts,
} from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { useBehaviorTracker } from "@/hooks/use-behavior-tracker";
import { PlusCircle, Search, ShieldAlert, FileText, TrendingUp, MessageSquare, Package, CheckCircle, ShieldCheck, Star, ArrowUp, Minus, ArrowDown, Heart, Handshake, ChevronRight, Sparkles, Flame, BrainCircuit, AlertCircle, Clock, ShoppingCart, Leaf, Loader2, Sprout, TrendingDown, BarChart2, Lightbulb } from "lucide-react";
import { Link } from "wouter";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
type RecommendedListing = {
  id: string; productName: string; farmerId: string; farmerName: string | null;
  farmName: string | null; farmerVerified: boolean; farmerProfileImageUrl: string | null;
  categoryId: string; productId: string | null; regionId: string | null; regionName: string | null;
  pricePerUnit: string | null; unitType: string | null; priceNegotiable: boolean;
  deliveryType: string; images: any[]; averageRating: null; reviewCount: number; publishedAt: string | null;
};
import { AgreementCalendar } from "@/components/shared/AgreementCalendar";

function useRecommendations(enabled: boolean) {
  return useQuery<{ listings: RecommendedListing[]; mode: string }>({
    queryKey: ["recommendations"],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/recommendations?limit=8`, { credentials: "include" });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

// ── Demand Forecast ────────────────────────────────────────────────────────────

type ForecastItem = {
  productName: string;
  estimatedQty: number;
  unit: string;
  daysUntil: number;
  urgency: "high" | "medium" | "low";
  confidence: "high" | "medium" | "low";
  lastOrderedAt: string | null;
  avgIntervalDays: number;
  orderCount: number;
  source: "contract" | "saved" | "seasonal";
  inSeasonNow: boolean;
};

type ForecastData = {
  items: ForecastItem[];
  season: { name: string; month: number };
  generatedAt: string;
  hasContractHistory: boolean;
};

function useForecast(enabled: boolean) {
  return useQuery<ForecastData>({
    queryKey: ["forecast"],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/forecast`, { credentials: "include" });
      if (!r.ok) throw new Error("forecast failed");
      return r.json();
    },
    enabled,
    staleTime: 15 * 60 * 1000,
  });
}

const URGENCY_CONFIG = {
  high:   { label: "სასწრაფო",    bg: "bg-rose-50",    border: "border-rose-200",    text: "text-rose-700",    dot: "bg-rose-500"   },
  medium: { label: "ამ კვირაში",  bg: "bg-amber-50",   border: "border-amber-200",   text: "text-amber-700",   dot: "bg-amber-500"  },
  low:    { label: "ახლო მომავ.", bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-700", dot: "bg-emerald-400"},
};

const CONFIDENCE_LABELS = {
  high:   { label: "↑ მაღალი",  className: "text-emerald-600" },
  medium: { label: "~ საშ.",     className: "text-amber-600"   },
  low:    { label: "≈ საორ.",    className: "text-muted-foreground" },
};

function UrgencyDot({ urgency }: { urgency: ForecastItem["urgency"] }) {
  return (
    <span className={`inline-block w-2 h-2 rounded-full shrink-0 ${URGENCY_CONFIG[urgency].dot}`} />
  );
}

function DemandForecastCard({ isRestaurant }: { isRestaurant: boolean }) {
  const { data, isLoading } = useForecast(isRestaurant);
  const [expanded, setExpanded] = useLocalState(false);

  if (!isRestaurant) return null;

  const items = data?.items ?? [];
  const visibleItems = expanded ? items : items.slice(0, 3);
  const hasMore = items.length > 3;

  return (
    <Card className="overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-border/60 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-violet-100 flex items-center justify-center">
            <BrainCircuit className="w-4 h-4 text-violet-600" />
          </div>
          <div>
            <h3 className="font-bold text-sm leading-tight">მოთხოვნის პროგნოზი</h3>
            <p className="text-[11px] text-muted-foreground leading-tight">
              {data?.season?.name ? `${data.season.name} · ` : ""}შემდეგ 2 კვირაში შეიძლება დაგჭირდეთ:
            </p>
          </div>
        </div>
        <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
          ასისტენტი
        </span>
      </div>

      {/* Body */}
      <div className="p-4">
        {isLoading ? (
          <div className="flex items-center gap-2 py-4 text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm">პროგნოზი მუშავდება...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center text-center py-6 gap-3">
            <ShoppingCart className="w-8 h-8 text-muted-foreground/40" />
            <div>
              <p className="text-sm font-medium">ჯერ ისტორია არ არის</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                პირველი შეთავაზების დასრულების შემდეგ პროგნოზი გამოჩნდება
              </p>
            </div>
            <Link href="/listings">
              <Button size="sm" variant="outline">კატალოგის ნახვა</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {!data?.hasContractHistory && (
              <div className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mb-3">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>პროგნოზი ემყარება სეზონს და შენახულ განცხადებებს. შეთავაზებების გააქტიურებით სიზუსტე გაიზრდება.</span>
              </div>
            )}

            {visibleItems.map((item, idx) => {
              const urg = URGENCY_CONFIG[item.urgency];
              const conf = CONFIDENCE_LABELS[item.confidence];
              return (
                <div
                  key={idx}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border ${urg.bg} ${urg.border} transition-all`}
                >
                  <UrgencyDot urgency={item.urgency} />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-foreground truncate">{item.productName}</span>
                      {item.inSeasonNow && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-700 bg-emerald-100 border border-emerald-200 rounded-full px-1.5 py-0.5 shrink-0">
                          <Leaf className="w-2.5 h-2.5" /> სეზონი
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      {item.estimatedQty > 0 ? (
                        <span className="text-xs text-muted-foreground">
                          ~{item.estimatedQty} {item.unit}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">რაოდენობა გასარკვევია</span>
                      )}
                      {item.orderCount > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                          · {item.orderCount} შეთ-ის საფუძველზე
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className={`text-[10px] font-semibold ${urg.text}`}>
                      {item.daysUntil <= 0 ? "დღეს!" : item.daysUntil === 1 ? "1 დღეში" : `${item.daysUntil} დღეში`}
                    </span>
                    <Link href={`/listings?q=${encodeURIComponent(item.productName)}`}>
                      <button className="text-[10px] text-primary hover:underline">
                        მოიძიე →
                      </button>
                    </Link>
                  </div>
                </div>
              );
            })}

            {hasMore && (
              <button
                onClick={() => setExpanded(e => !e)}
                className="w-full text-xs text-primary hover:underline py-1 text-center font-medium"
              >
                {expanded ? "ნაკლების ჩვენება ↑" : `კიდევ ${items.length - 3} პროდუქტი ↓`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      {items.length > 0 && (
        <div className="px-5 pb-3 flex items-center gap-1.5 text-[10px] text-muted-foreground border-t border-border/40 pt-2.5">
          <Clock className="w-3 h-3" />
          <span>პროგნოზი დაახლოებითია — საბოლოო გადაწყვეტილება თქვენია</span>
        </div>
      )}
    </Card>
  );
}

// ── Supply Planning (Farmer) ───────────────────────────────────────────────────

type SupplyInsight = {
  productName: string;
  listingId: string | null;
  trend: "up" | "stable" | "down";
  trendPercent: number;
  demand: "high" | "medium" | "low";
  action: "grow_more" | "maintain" | "reduce";
  message: string;
  signals: string[];
  weeklyViews: number;
  monthlyViews: number;
  weeklySaves: number;
  monthlyChats: number;
  monthlyContracts: number;
};

type SupplyPlanningData = {
  insights: SupplyInsight[];
  topProduct: string | null;
  hasData: boolean;
  generatedAt: string;
};

function useSupplyPlanning(enabled: boolean) {
  return useQuery<SupplyPlanningData>({
    queryKey: ["supply-planning"],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/supply-planning`, { credentials: "include" });
      if (!r.ok) throw new Error("supply-planning failed");
      return r.json();
    },
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}

const DEMAND_CONFIG = {
  high:   { label: "მაღალი მოთხოვნა", bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-700", dot: "bg-emerald-500" },
  medium: { label: "საშ. მოთხოვნა",   bg: "bg-amber-50",   border: "border-amber-200",   text: "text-amber-700",   dot: "bg-amber-400"  },
  low:    { label: "დაბალი მოთხოვნა", bg: "bg-rose-50",    border: "border-rose-200",    text: "text-rose-600",    dot: "bg-rose-400"   },
};

const ACTION_CONFIG = {
  grow_more: { label: "გაზარდეთ",  bg: "bg-emerald-100", text: "text-emerald-800", icon: <Sprout className="w-3 h-3" /> },
  maintain:  { label: "შეინარჩუნეთ", bg: "bg-sky-100",     text: "text-sky-800",     icon: <Minus className="w-3 h-3" />  },
  reduce:    { label: "შეამცირეთ", bg: "bg-rose-100",    text: "text-rose-800",    icon: <TrendingDown className="w-3 h-3" /> },
};

const TREND_ICON = {
  up:     <ArrowUp className="w-3.5 h-3.5 text-emerald-600" />,
  down:   <ArrowDown className="w-3.5 h-3.5 text-rose-500" />,
  stable: <Minus className="w-3.5 h-3.5 text-muted-foreground" />,
};

function SupplyPlanningCard({ isFarmer }: { isFarmer: boolean }) {
  const { data, isLoading } = useSupplyPlanning(isFarmer);
  const [period, setPeriod] = useLocalState<"weekly" | "monthly">("monthly");
  const [expanded, setExpanded] = useLocalState(false);

  if (!isFarmer) return null;

  const insights = data?.insights ?? [];
  const visibleInsights = expanded ? insights : insights.slice(0, 4);
  const hasMore = insights.length > 4;

  return (
    <Card className="overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-border/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
            <BarChart2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div>
            <h3 className="font-bold text-sm leading-tight">მოთხოვნის ანალიზი</h3>
            <p className="text-[11px] text-muted-foreground leading-tight">
              {data?.topProduct
                ? `ყველაზე მოთხოვნადი: ${data.topProduct}`
                : "თქვენი პროდუქტების ბაზრის სურათი"}
            </p>
          </div>
        </div>
        {/* Period toggle */}
        <div className="flex items-center rounded-full border border-border bg-muted p-0.5 shrink-0 text-[11px] font-medium">
          <button
            onClick={() => setPeriod("weekly")}
            className={`px-2.5 py-1 rounded-full transition-colors ${period === "weekly" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"}`}
          >
            კვირა
          </button>
          <button
            onClick={() => setPeriod("monthly")}
            className={`px-2.5 py-1 rounded-full transition-colors ${period === "monthly" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"}`}
          >
            თვე
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4">
        {isLoading ? (
          <div className="flex items-center gap-2 py-6 text-muted-foreground justify-center">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm">ანალიზი მუშავდება...</span>
          </div>
        ) : insights.length === 0 ? (
          <div className="flex flex-col items-center text-center py-8 gap-3">
            <Sprout className="w-9 h-9 text-muted-foreground/30" />
            <div>
              <p className="text-sm font-semibold">მონაცემები ჯერ არ არის</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-[260px]">
                განცხადებების გამოქვეყნების შემდეგ, მყიდველების ქმედებების მიხედვით, ანალიზი გამოჩნდება.
              </p>
            </div>
            <Link href="/listings/new">
              <Button size="sm" variant="outline">განცხადების დამატება</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            {!data?.hasData && (
              <div className="flex items-start gap-2 text-xs text-sky-700 bg-sky-50 border border-sky-200 rounded-xl px-3 py-2 mb-1">
                <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>ახლა მყიდველების ინტერაქცია ნაკლებია. მეტი განცხადება = მეტი მონაცემი.</span>
              </div>
            )}

            {visibleInsights.map((ins, idx) => {
              const dm = DEMAND_CONFIG[ins.demand];
              const ac = ACTION_CONFIG[ins.action];
              const viewCount = period === "weekly" ? ins.weeklyViews : ins.monthlyViews;
              const saves = ins.weeklySaves;

              return (
                <div
                  key={idx}
                  className={`rounded-xl border px-3.5 py-3 ${dm.bg} ${dm.border} space-y-2`}
                >
                  {/* Row 1: product + trend + demand badge */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      {TREND_ICON[ins.trend]}
                      <span className="text-sm font-bold truncate">{ins.productName}</span>
                      {ins.trendPercent !== 0 && (
                        <span className={`text-[10px] font-medium ${ins.trend === "up" ? "text-emerald-600" : ins.trend === "down" ? "text-rose-500" : "text-muted-foreground"}`}>
                          {ins.trend === "up" ? "+" : ""}{ins.trendPercent}%
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${dm.bg} ${dm.text} border ${dm.border}`}>
                        {dm.label}
                      </span>
                    </div>
                  </div>

                  {/* Row 2: insight message */}
                  <p className={`text-xs leading-snug ${dm.text}`}>{ins.message}</p>

                  {/* Row 3: stats + action */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                      {viewCount > 0 && <span>{viewCount} ნახვა</span>}
                      {ins.monthlyChats > 0 && <span>{ins.monthlyChats} შეტყობ.</span>}
                      {ins.monthlyContracts > 0 && <span>{ins.monthlyContracts} ხელშ.</span>}
                    </div>
                    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${ac.bg} ${ac.text}`}>
                      {ac.icon} {ac.label}
                    </span>
                  </div>
                </div>
              );
            })}

            {hasMore && (
              <button
                onClick={() => setExpanded(e => !e)}
                className="w-full text-xs text-primary hover:underline py-1 text-center font-medium"
              >
                {expanded ? "ნაკლების ჩვენება ↑" : `კიდევ ${insights.length - 4} პროდუქტი ↓`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-5 pb-3 pt-2 border-t border-border/40 flex items-center gap-1.5 text-[10px] text-muted-foreground">
        <Clock className="w-3 h-3" />
        <span>ეფუძნება ბოლო {period === "weekly" ? "7" : "30"} დღის მყიდველების ქმედებებს</span>
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const { userProfile, isLoading } = useAuthGuard(true);
  const isFarmer = userProfile?.role === "farmer";
  const isRestaurant = userProfile?.role === "restaurant";

  const { data: farmerProfile } = useGetFarmerProfile({ query: { enabled: isFarmer } });
  const { data: restaurantProfile } = useGetRestaurantProfile({ query: { enabled: isRestaurant } });
  const { data: stats } = useGetDashboardStats({ query: { enabled: !!userProfile, refetchInterval: 30000 } });

  const completenessScore = isFarmer
    ? (farmerProfile?.completenessScore ?? 0)
    : (restaurantProfile?.completenessScore ?? 0);

  const onboardingHref = isFarmer ? "/onboarding/farmer" : "/onboarding/restaurant";
  const hasProfile = isFarmer ? !!farmerProfile : !!restaurantProfile;

  if (isLoading || !userProfile) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-8">
          <div className="h-32 bg-muted rounded-2xl" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => <div key={i} className="h-40 bg-muted rounded-2xl" />)}
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <PageTransition>
        <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex-1">
            <h1 className="text-3xl font-bold mb-2">
              გამარჯობა, {userProfile.firstName || "მომხმარებელო"}
            </h1>
            <p className="text-muted-foreground mb-3">
              {isFarmer
                ? "აქ არის თქვენი ფერმის მართვის პანელი"
                : "მოძებნეთ და მართეთ თქვენი მომწოდებლები"}
            </p>
            {(farmerProfile || restaurantProfile) && (
              <div className="max-w-xs">
                <p className="text-xs text-muted-foreground mb-1">პროფილის სისრულე</p>
                <ProfileCompletenessBar score={completenessScore} />
              </div>
            )}
          </div>
          <div className="flex gap-2 shrink-0 flex-wrap">
            {!hasProfile && (
              <Link href={onboardingHref}>
                <Button variant="outline" className="shrink-0">
                  <PlusCircle className="mr-2 w-4 h-4" /> პროფილის შევსება
                </Button>
              </Link>
            )}
            {isFarmer && (
              <>
                <Link href="/my-listings">
                  <Button variant="outline" className="shrink-0"><Package className="mr-2 w-4 h-4" /> ჩემი განცხ.</Button>
                </Link>
                <Link href="/listings/new">
                  <Button className="shrink-0"><PlusCircle className="mr-2 w-5 h-5" /> ახალი განცხ.</Button>
                </Link>
              </>
            )}
          </div>
        </div>

        {isFarmer ? <FarmerDashboard stats={stats} /> : <RestaurantDashboard stats={stats} />}
      </PageTransition>
    </AppLayout>
  );
}

type StatsType = {
  conversationCount?: number;
  unreadMessageCount?: number;
  pendingContractCount?: number;
  listingCount?: number;
  publishedListingCount?: number;
  draftListingCount?: number;
  savedListingCount?: number;
  savedSuppliersCount?: number;
  listingInquiryCount?: number;
  savedByCount?: number;
  verificationStatus?: string;
} | undefined;

function StatCard({ label, value, icon, href, color = "primary", badge }: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  href?: string;
  color?: "primary" | "blue" | "purple" | "amber" | "emerald";
  badge?: React.ReactNode;
}) {
  const colorClasses = {
    primary: "bg-primary/10 text-primary",
    blue: "bg-blue-500/10 text-blue-600",
    purple: "bg-purple-500/10 text-purple-600",
    amber: "bg-amber-500/10 text-amber-600",
    emerald: "bg-emerald-500/10 text-emerald-600",
  };
  const content = (
    <Card className="p-6 hover:border-primary/40 transition-colors cursor-default">
      <div className="flex justify-between items-start mb-4">
        <div className={`p-3 rounded-xl ${colorClasses[color]}`}>{icon}</div>
        {badge}
      </div>
      <p className="text-3xl font-bold mb-1">{value}</p>
      <p className="text-muted-foreground font-medium text-sm">{label}</p>
    </Card>
  );
  if (href) return <Link href={href} className="block">{content}</Link>;
  return content;
}

const TRUST_SCORE: Record<string, number> = {
  not_started: 0, pending: 33, retry_required: 20, failed: 0, under_review: 67, verified: 100,
};

function TrustScoreRing({ status }: { status: string }) {
  const score = TRUST_SCORE[status] ?? 0;
  const r = 36;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score === 100 ? "#10b981" : score >= 60 ? "#f59e0b" : "#94a3b8";
  return (
    <div className="relative w-24 h-24 shrink-0">
      <svg width="96" height="96" viewBox="0 0 96 96" className="-rotate-90">
        <circle cx="48" cy="48" r={r} fill="none" stroke="#e2e8f0" strokeWidth="8" />
        <circle
          cx="48" cy="48" r={r} fill="none"
          stroke={color} strokeWidth="8"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.6s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-black leading-none">{score}</span>
        <span className="text-[9px] text-muted-foreground font-medium">ქულა</span>
      </div>
    </div>
  );
}

function FarmerDashboard({ stats }: { stats: StatsType }) {
  const { data: verifStatus } = useGetVerificationStatus();
  const { data: listings } = useGetMyListings();
  const vs = verifStatus?.status || "not_started";

  return (
    <div className="space-y-8">
      {vs !== "verified" && (
        <Card className="bg-amber-50 border-amber-200 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-2 bg-amber-100 rounded-full text-amber-600 shrink-0 mt-1">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-amber-900 mb-1">გაიარეთ ვერიფიკაცია</h3>
              <p className="text-amber-800 text-sm">
                თქვენი პროფილი არ არის ვერიფიცირებული. მყიდველების ნდობის მოსაპოვებლად ატვირთეთ პირადობის დამადასტურებელი საბუთი.
              </p>
            </div>
          </div>
          <Link href="/verification">
            <Button variant="outline" className="border-amber-300 text-amber-800 hover:bg-amber-100 shrink-0">
              დაწყება
            </Button>
          </Link>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        <StatCard
          label="გამოქვეყნებული"
          value={stats?.publishedListingCount ?? 0}
          icon={<FileText className="w-6 h-6" />}
          href="/my-listings"
          badge={<StatusBadge status={vs} />}
        />
        <StatCard
          label="მონახაზი"
          value={stats?.draftListingCount ?? 0}
          icon={<FileText className="w-6 h-6" />}
          href="/my-listings"
          color="purple"
        />
        <StatCard
          label="შეკითხვები"
          value={stats?.listingInquiryCount ?? 0}
          icon={<MessageSquare className="w-6 h-6" />}
          href="/messages"
          color="emerald"
        />
        <StatCard
          label="შენახული მყიდველების მიერ"
          value={stats?.savedByCount ?? 0}
          icon={<Heart className="w-6 h-6" />}
          color="amber"
        />
        <StatCard
          label="შეტყობინება"
          value={stats?.unreadMessageCount ?? 0}
          icon={<MessageSquare className="w-6 h-6" />}
          href="/messages"
          color="blue"
          badge={stats?.unreadMessageCount ? (
            <span className="w-5 h-5 rounded-full bg-destructive text-destructive-foreground text-xs flex items-center justify-center font-bold">
              {stats.unreadMessageCount}
            </span>
          ) : undefined}
        />
        <StatCard
          label="მომლოდინე შეთავაზება"
          value={stats?.pendingContractCount ?? 0}
          icon={<FileText className="w-6 h-6" />}
          href="/contracts"
          color="amber"
        />
      </div>

      {/* Trust Score Card */}
      <Card className="p-6 flex flex-col sm:flex-row items-center gap-6">
        <TrustScoreRing status={vs} />
        <div className="flex-1 text-center sm:text-left">
          <div className="flex items-center gap-2 mb-1 justify-center sm:justify-start">
            {vs === "verified"
              ? <ShieldCheck className="w-5 h-5 text-emerald-600" />
              : <Star className="w-5 h-5 text-amber-500" />
            }
            <h3 className="font-bold text-lg">
              {vs === "verified" ? "ნდობის ქულა: 100" : `ნდობის ქულა: ${TRUST_SCORE[vs] ?? 0}`}
            </h3>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            {vs === "verified"
              ? "თქვენი პროფილი სრულად ვერიფიცირებულია. მყიდველები უფრო სწრაფად გეკონტაქტებიან."
              : vs === "under_review"
              ? "ვერიფიკაცია განხილვის პროცესშია. სულ მალე სრულ ქულას მიიღებთ."
              : vs === "pending"
              ? "საბუთები წარდგენილია. ვერიფიკაციის დასრულების შემდეგ ქულა გაიზრდება."
              : "ვერიფიკაციის გავლა გაზრდის თქვენს ნდობის ქულას და მეტ მყიდველს მოიზიდავთ."}
          </p>
          {vs === "verified" ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-medium">
              <CheckCircle className="w-4 h-4" /> ვერიფიცირებული ფერმერი
            </div>
          ) : (
            <Link href="/verification">
              <Button size="sm">ქულის გაზრდა</Button>
            </Link>
          )}
        </div>
      </Card>

      {/* Supply Planning */}
      <SupplyPlanningCard isFarmer={true} />

      {/* Active Agreements */}
      <ActiveAgreementsSection isFarmer={true} />
    </div>
  );
}

function ActiveAgreementsSection({ isFarmer }: { isFarmer: boolean }) {
  const { data } = useListContracts();
  const agreements = (data?.contracts ?? []).filter(c => c.status === "both_approved");
  if (!agreements.length) return null;

  return (
    <Card className="overflow-hidden border-emerald-200">
      <div className="bg-emerald-50 border-b border-emerald-200 px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Handshake className="w-4 h-4 text-emerald-600" />
          <h3 className="font-bold text-sm text-emerald-800">მიღწეული შეთანხმებები ({agreements.length})</h3>
        </div>
        <Link href="/contracts">
          <button className="text-xs text-emerald-700 font-semibold hover:underline flex items-center gap-1">
            ყველა <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </Link>
      </div>
      <div className="p-4 space-y-2">
        {agreements.slice(0, 3).map(c => (
          <Link key={c.id} href={`/contracts/${c.id}`}>
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-emerald-50/50 hover:bg-emerald-50 border border-emerald-100 transition-colors cursor-pointer">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{c.productName || "შეთავაზება"}</p>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
          </Link>
        ))}
      </div>
    </Card>
  );
}

const MARKET_INSIGHTS = [
  { product: "პომიდორი", unit: "კგ", low: 1.5, high: 2.8, trend: "up" as const },
  { product: "კარტოფილი", unit: "კგ", low: 0.8, high: 1.4, trend: "stable" as const },
  { product: "კიტრი", unit: "კგ", low: 1.2, high: 2.0, trend: "down" as const },
  { product: "ვაშლი", unit: "კგ", low: 2.0, high: 3.5, trend: "up" as const },
];

const TrendIcon = ({ trend }: { trend: "up" | "down" | "stable" }) =>
  trend === "up" ? <ArrowUp className="w-3.5 h-3.5 text-emerald-600" />
  : trend === "down" ? <ArrowDown className="w-3.5 h-3.5 text-red-500" />
  : <Minus className="w-3.5 h-3.5 text-muted-foreground" />;

function RestaurantDashboard({ stats }: { stats: StatsType }) {
  const { data: recData, isLoading } = useRecommendations(true);
  const { data: savedItems } = useGetSavedItems();
  const savedListingIds = new Set((savedItems?.savedListings ?? []).map(s => s.listingId));
  const recommendations = recData?.listings ?? [];
  const recMode = recData?.mode ?? "popular";

  return (
    <div className="space-y-10">
      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="ჩატი"
          value={stats?.conversationCount ?? 0}
          icon={<MessageSquare className="w-6 h-6" />}
          href="/messages"
          color="blue"
          badge={stats?.unreadMessageCount ? (
            <span className="w-5 h-5 rounded-full bg-destructive text-destructive-foreground text-xs flex items-center justify-center font-bold">
              {stats.unreadMessageCount}
            </span>
          ) : undefined}
        />
        <StatCard
          label="შეთავაზება"
          value={stats?.pendingContractCount ?? 0}
          icon={<FileText className="w-6 h-6" />}
          href="/contracts"
          color="amber"
        />
        <StatCard
          label="შენახული"
          value={(stats?.savedSuppliersCount ?? 0) + (stats?.savedListingCount ?? 0)}
          icon={<Heart className="w-6 h-6" />}
          href="/saved"
          color="purple"
        />
        <StatCard
          label="ყველა პროდ."
          value={recommendations.length > 0 ? "↗" : "0"}
          icon={<Search className="w-6 h-6" />}
          href="/listings"
          color="emerald"
        />
      </div>

      {/* Recently Saved quick-access */}
      {(savedItems?.savedSuppliers?.length || savedItems?.savedListings?.length) ? (
        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
              <h3 className="font-bold text-sm">შენახული</h3>
            </div>
            <Link href="/saved">
              <button className="text-xs text-primary font-semibold hover:underline flex items-center gap-1">
                ყველა <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </Link>
          </div>
          <div className="divide-y divide-border/40">
            {/* Suppliers first */}
            {savedItems.savedSuppliers?.slice(0, 2).map(ss => (
              <Link key={ss.id} href={`/listings?farmerId=${ss.supplierId}`}>
                <div className="flex items-center gap-3 px-5 py-3 hover:bg-muted/40 transition-colors cursor-pointer group">
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-sm shrink-0">
                    {(ss.supplierName || "?").charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{ss.supplierName || "ფერმერი"}</p>
                    {ss.farmName && <p className="text-xs text-muted-foreground truncate">{ss.farmName}</p>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {ss.verificationStatus === "verified" && <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" />}
                    <ChevronRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </div>
              </Link>
            ))}
            {/* Then listings */}
            {savedItems.savedListings?.slice(0, 2).map(sl => (
              <Link key={sl.id} href={`/listings/${sl.listingId}`}>
                <div className="flex items-center gap-3 px-5 py-3 hover:bg-muted/40 transition-colors cursor-pointer group">
                  <div className="w-8 h-8 rounded-lg bg-muted overflow-hidden shrink-0">
                    {sl.imageUrl
                      ? <img src={sl.imageUrl} alt={sl.productName} className="w-full h-full object-cover" />
                      : <div className="w-full h-full flex items-center justify-center text-muted-foreground"><Package className="w-4 h-4" /></div>
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{sl.productName}</p>
                    <p className="text-xs text-muted-foreground truncate">{sl.farmerName || "ფერმერი"}{sl.pricePerUnit ? ` · ₾${sl.pricePerUnit}` : ""}</p>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </Link>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Active Agreements */}
      <ActiveAgreementsSection isFarmer={false} />

      {/* Demand Forecast */}
      <DemandForecastCard isRestaurant={true} />

      {/* Market Insight Snippet */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-base">ბაზრის ფასები (დღეს)</h3>
          </div>
          <span className="text-xs text-muted-foreground">სავარაუდო ფასები ₾-ში</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {MARKET_INSIGHTS.map(({ product, unit, low, high, trend }) => (
            <div key={product} className="rounded-xl border border-border/60 p-3 bg-muted/20">
              <p className="font-semibold text-sm mb-1">{product}</p>
              <p className="text-xs text-muted-foreground mb-2">{low.toFixed(1)} – {high.toFixed(1)} ₾/{unit}</p>
              <div className="flex items-center gap-1">
                <TrendIcon trend={trend} />
                <span className={`text-[10px] font-medium ${trend === "up" ? "text-emerald-600" : trend === "down" ? "text-red-500" : "text-muted-foreground"}`}>
                  {trend === "up" ? "მოთხოვნა ↑" : trend === "down" ? "მოთხოვნა ↓" : "სტაბილური"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Quick Search */}
      <Card className="p-6 md:p-10 bg-gradient-to-br from-primary/5 to-transparent border-primary/10">
        <h2 className="text-2xl font-bold mb-4">რას ეძებთ დღეს?</h2>
        <Link href="/listings" className="block">
          <div className="bg-background border-2 border-input rounded-xl p-4 flex items-center gap-3 text-muted-foreground hover:border-primary/50 transition-colors cursor-pointer shadow-sm">
            <Search className="w-5 h-5" />
            <span>მოძებნეთ პროდუქტები, მაგ: პომიდორი, ყველი...</span>
          </div>
        </Link>
      </Card>

      {/* Personalized Recommendations */}
      <div>
        <div className="flex justify-between items-end mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              {recMode === "personalized" ? (
                <><Sparkles className="w-5 h-5 text-primary" />
                <h2 className="text-xl font-bold">თქვენთვის შერჩეული</h2></>
              ) : (
                <><Flame className="w-5 h-5 text-amber-500" />
                <h2 className="text-xl font-bold">პოპულარული პროდუქტები</h2></>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {recMode === "personalized"
                ? "თქვენი გამოყენების ისტორიის მიხედვით"
                : "ყველაზე საიმედო და შეფასებული მომწოდებლები"}
            </p>
          </div>
          <Link href="/listings" className="text-primary font-semibold hover:underline text-sm">ყველას ნახვა →</Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map(i => <div key={i} className="h-72 bg-muted animate-pulse rounded-2xl" />)}
          </div>
        ) : recommendations.length ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recommendations.slice(0, 8).map(listing => (
              <ListingCard key={listing.id} listing={listing as any} savedListingIds={savedListingIds} />
            ))}
          </div>
        ) : (
          <Card className="p-12 text-center text-muted-foreground">ჯერჯერობით პროდუქტები არ მოიძებნა.</Card>
        )}
      </div>
    </div>
  );
}
