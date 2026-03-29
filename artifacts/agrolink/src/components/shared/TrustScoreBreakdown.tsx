import { Shield, ShieldCheck, Star, TrendingUp, User, Zap, Info, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/design-system";
import { useTrustScore, type TrustData } from "./TrustScoreBadge";

interface Props {
  userId: string;
}

function ScoreBar({ score, color }: { score: number; color: string }) {
  return (
    <div className="h-1.5 bg-muted rounded-full overflow-hidden w-full">
      <div
        className={`h-full rounded-full transition-all duration-700 ${color}`}
        style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
      />
    </div>
  );
}

function getBarColor(score: number) {
  if (score >= 80) return "bg-emerald-500";
  if (score >= 60) return "bg-blue-500";
  if (score >= 40) return "bg-amber-500";
  return "bg-rose-500";
}

type ComponentRow = {
  key: string;
  icon: React.ReactNode;
  label: string;
  score: number;
  weight: number;
  detail: string;
};

function buildRows(d: TrustData): ComponentRow[] {
  const { components: c } = d;
  return [
    {
      key: "verification",
      icon: c.verification.verified
        ? <ShieldCheck className="w-4 h-4 text-emerald-600" />
        : <Shield className="w-4 h-4 text-muted-foreground" />,
      label: "ვერიფიკაცია",
      score: c.verification.score,
      weight: c.verification.weight,
      detail: c.verification.label,
    },
    {
      key: "reliability",
      icon: <TrendingUp className="w-4 h-4 text-blue-600" />,
      label: "საიმედოობა",
      score: c.reliability.score,
      weight: c.reliability.weight,
      detail: c.reliability.hasData ? `${c.reliability.compositeScore}/100` : "მონაცემი არ არის",
    },
    {
      key: "rating",
      icon: <Star className="w-4 h-4 text-amber-500" />,
      label: "შეფასება",
      score: c.rating.score,
      weight: c.rating.weight,
      detail: c.rating.average !== null
        ? `${c.rating.average.toFixed(1)} ⭐ (${c.rating.count})`
        : "შეფასება არ არის",
    },
    {
      key: "completeness",
      icon: <User className="w-4 h-4 text-violet-600" />,
      label: "პროფილი",
      score: c.completeness.score,
      weight: c.completeness.weight,
      detail: `${c.completeness.percentage}% სავსე`,
    },
    {
      key: "activity",
      icon: <Zap className="w-4 h-4 text-orange-500" />,
      label: "აქტივობა",
      score: c.activity.score,
      weight: c.activity.weight,
      detail: `${c.activity.recentListings} განცხ. · ${c.activity.recentConversations} საუბარი`,
    },
  ];
}

const LABEL_RING: Record<string, { ring: string; ringBg: string }> = {
  "text-emerald-700": { ring: "stroke-emerald-500", ringBg: "stroke-emerald-100" },
  "text-blue-700":    { ring: "stroke-blue-500",    ringBg: "stroke-blue-100"    },
  "text-amber-700":   { ring: "stroke-amber-500",   ringBg: "stroke-amber-100"   },
  "text-rose-700":    { ring: "stroke-rose-500",     ringBg: "stroke-rose-100"    },
};

function TrustRing({ score, color }: { score: number; color: string }) {
  const r = 28;
  const circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  const ring = LABEL_RING[color] ?? LABEL_RING["text-emerald-700"];

  return (
    <div className="relative w-20 h-20 shrink-0">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" className={ring.ringBg} />
        <circle
          cx="32" cy="32" r={r} fill="none" strokeWidth="6"
          className={ring.ring}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.8s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-xl font-bold leading-none ${color}`}>{score}</span>
        <span className="text-[9px] text-muted-foreground font-medium mt-0.5">/ 100</span>
      </div>
    </div>
  );
}

export function TrustScoreBreakdown({ userId }: Props) {
  const { data, isLoading, refetch, isFetching } = useTrustScore(userId);

  if (isLoading) {
    return (
      <Card className="p-5 space-y-3 animate-pulse">
        <div className="h-4 bg-muted rounded w-1/3" />
        <div className="h-20 bg-muted rounded" />
      </Card>
    );
  }

  if (!data) return null;

  const rows = buildRows(data);
  const { color, bg, border } = data;

  return (
    <Card className="overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-border/60 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-sky-100 flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-sky-700" />
          </div>
          <div>
            <h3 className="font-bold text-sm leading-tight">ნდობის ქულა</h3>
            <p className="text-[11px] text-muted-foreground leading-tight">
              5 სიგნალის კომბინაცია
            </p>
          </div>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="text-muted-foreground hover:text-foreground transition-colors"
          title="განახლება"
        >
          <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Score ring + label */}
      <div className={`px-5 py-5 flex items-center gap-5 ${bg} border-b ${border}`}>
        <TrustRing score={data.score} color={color} />
        <div>
          <div className={`text-xl font-bold ${color}`}>{data.labelKa}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{data.label}</div>
          {data.dataLevel !== "full" && (
            <div className="flex items-center gap-1.5 mt-2 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
              <Info className="w-3 h-3 shrink-0" />
              <span>
                {data.dataLevel === "minimal"
                  ? "ახალი ანგარიში — ჯერ ქულა სრული არ არის"
                  : "ქულა გაიზრდება მეტი გამოცდილებით"}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Breakdown rows */}
      <div className="px-5 py-4 space-y-3.5">
        {rows.map(row => (
          <div key={row.key} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {row.icon}
                <span className="text-sm font-medium truncate">{row.label}</span>
                <span className="text-[11px] text-muted-foreground shrink-0">
                  ({Math.round(row.weight * 100)}%)
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] text-muted-foreground">{row.detail}</span>
                <span className="text-sm font-bold w-8 text-right">{row.score}</span>
              </div>
            </div>
            <ScoreBar score={row.score} color={getBarColor(row.score)} />
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="px-5 pb-4 pt-1 border-t border-border/40 text-[10px] text-muted-foreground flex items-center gap-1.5">
        <Info className="w-3 h-3 shrink-0" />
        <span>
          ქულა ავტომატურად განახლდება კონტრაქტების, შეფასებებისა და პროფილის მონაცემების მიხედვით.
        </span>
      </div>
    </Card>
  );
}
