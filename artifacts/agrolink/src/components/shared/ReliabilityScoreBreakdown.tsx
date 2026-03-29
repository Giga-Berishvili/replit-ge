import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Truck, Clock, Star, MessageCircle, FileCheck, RefreshCw, Info } from "lucide-react";
import { Card } from "@/components/ui/design-system";

interface BreakdownItem {
  score: number;
  weight: number;
}

interface ReliabilityData {
  compositeScore: number;
  meetsMinimumThreshold: boolean;
  label: string;
  labelKa: string;
  labelColor: string;
  labelBg: string;
  breakdown: {
    deliveryReliability: BreakdownItem & { rawCompleted: number; rawCancelled: number };
    timeliness: BreakdownItem & { onTime: number; late: number };
    rating: BreakdownItem & { average: number | null; count: number };
    responseSpeed: BreakdownItem & { avgMinutes: number | null };
    contractCompletion: BreakdownItem & { completed: number; total: number };
  };
  lastCalculatedAt: string | null;
}

function fetchReliability(userId: string, base: string): Promise<ReliabilityData> {
  return fetch(`${base}/api/reliability/${userId}`, { credentials: "include" }).then(r => r.json());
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

function formatResponseTime(minutes: number | null): string {
  if (minutes === null) return "—";
  if (minutes < 60) return `${minutes} წთ`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}სთ ${m}წთ` : `${h} სთ`;
}

function getBarColor(score: number): string {
  if (score >= 85) return "bg-emerald-500";
  if (score >= 70) return "bg-blue-500";
  if (score >= 50) return "bg-amber-500";
  return "bg-red-500";
}

interface Props {
  userId: string;
}

export function ReliabilityScoreBreakdown({ userId }: Props) {
  const base = (typeof window !== "undefined" ? import.meta.env.BASE_URL : "/").replace(/\/$/, "");

  const { data, isLoading, refetch, isFetching } = useQuery<ReliabilityData>({
    queryKey: ["reliability", userId],
    queryFn: () => fetchReliability(userId, base),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <Card className="p-5 space-y-3 animate-pulse">
        <div className="h-4 bg-muted rounded w-1/3" />
        <div className="h-16 bg-muted rounded" />
      </Card>
    );
  }

  if (!data || !data.meetsMinimumThreshold) {
    return (
      <Card className="p-5">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Info className="w-4 h-4 shrink-0" />
          <p className="text-sm">
            სანდოობის ქულა ჯერ მიუწვდომელია — საჭიროა მინიმუმ 1 დასრულებული კონტრაქტი ან 3 შეფასება.
          </p>
        </div>
      </Card>
    );
  }

  const { compositeScore, breakdown } = data;
  const mainColor = getBarColor(compositeScore);

  const rows = [
    {
      icon: Truck,
      label: "მიწოდების სანდოობა",
      score: breakdown.deliveryReliability.score,
      weight: "35%",
      detail: `${breakdown.deliveryReliability.rawCompleted} წარმ. / ${breakdown.deliveryReliability.rawCompleted + breakdown.deliveryReliability.rawCancelled} სულ`,
    },
    {
      icon: Clock,
      label: "დროულობა",
      score: breakdown.timeliness.score,
      weight: "20%",
      detail: breakdown.timeliness.onTime + breakdown.timeliness.late > 0
        ? `${breakdown.timeliness.onTime} დროულად / ${breakdown.timeliness.onTime + breakdown.timeliness.late} სულ`
        : "მონაცემები არ არის",
    },
    {
      icon: Star,
      label: "შეფასებები",
      score: breakdown.rating.score,
      weight: "20%",
      detail: breakdown.rating.average
        ? `${breakdown.rating.average}★ (${breakdown.rating.count} შეფ.)`
        : "შეფასება არ არის",
    },
    {
      icon: MessageCircle,
      label: "პასუხის სიჩქარე",
      score: breakdown.responseSpeed.score,
      weight: "10%",
      detail: `საშ. ${formatResponseTime(breakdown.responseSpeed.avgMinutes)}`,
    },
    {
      icon: FileCheck,
      label: "კონტრ. შესრულება",
      score: breakdown.contractCompletion.score,
      weight: "15%",
      detail: `${breakdown.contractCompletion.completed} / ${breakdown.contractCompletion.total} კონტრ.`,
    },
  ];

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-primary" />
          <span className="font-semibold text-sm">სანდოობის ქულა</span>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="text-muted-foreground hover:text-foreground transition-colors"
          title="განახლება"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Composite score */}
      <div className="flex items-end gap-3">
        <div className="text-4xl font-bold tabular-nums leading-none">{compositeScore}</div>
        <div className="pb-0.5 space-y-0.5">
          <div className="text-sm text-muted-foreground">/100</div>
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-full ${data.labelBg} ${data.labelColor}`}
          >
            {data.labelKa}
          </span>
        </div>
      </div>

      {/* Main bar */}
      <ScoreBar score={compositeScore} color={mainColor} />

      {/* Breakdown rows */}
      <div className="space-y-3 pt-1">
        {rows.map(({ icon: Icon, label, score, weight, detail }) => (
          <div key={label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
                <span className="text-muted-foreground/60">({weight})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground/70 text-[11px]">{detail}</span>
                <span className="font-semibold text-foreground">{score}</span>
              </div>
            </div>
            <ScoreBar score={score} color={getBarColor(score)} />
          </div>
        ))}
      </div>

      {data.lastCalculatedAt && (
        <p className="text-[11px] text-muted-foreground/60 pt-1">
          ბოლო განახლება: {new Date(data.lastCalculatedAt).toLocaleDateString("ka-GE")}
        </p>
      )}
    </Card>
  );
}
