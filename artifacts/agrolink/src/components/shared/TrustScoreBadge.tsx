import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, Shield } from "lucide-react";

const BASE = (typeof window !== "undefined" ? import.meta.env.BASE_URL : "/").replace(/\/$/, "");

export type TrustData = {
  userId: string;
  score: number;
  label: string;
  labelKa: string;
  color: string;
  bg: string;
  border: string;
  dataLevel: "full" | "partial" | "minimal";
  hasFullData: boolean;
  components: {
    verification: { score: number; weight: number; status: string; label: string; verified: boolean };
    reliability:  { score: number; weight: number; compositeScore: number; hasData: boolean };
    rating:       { score: number; weight: number; average: number | null; count: number };
    completeness: { score: number; weight: number; percentage: number };
    activity:     { score: number; weight: number; recentListings: number; recentConversations: number };
  };
  meta: { totalContracts: number; ratingCount: number };
};

export function useTrustScore(userId: string, enabled = true) {
  return useQuery<TrustData>({
    queryKey: ["trust-score", userId],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/trust-score/${userId}`, { credentials: "include" });
      if (!r.ok) throw new Error("trust-score failed");
      return r.json();
    },
    enabled: !!userId && enabled,
    staleTime: 10 * 60 * 1000,
  });
}

interface Props {
  userId: string;
  size?: "xs" | "sm" | "md";
  showScore?: boolean;
}

// Tailwind-safe color maps
const COLOR_MAP: Record<string, string> = {
  "text-emerald-700": "text-emerald-700",
  "text-blue-700":    "text-blue-700",
  "text-amber-700":   "text-amber-700",
  "text-rose-700":    "text-rose-700",
};
const BG_MAP: Record<string, string> = {
  "bg-emerald-50": "bg-emerald-50",
  "bg-blue-50":    "bg-blue-50",
  "bg-amber-50":   "bg-amber-50",
  "bg-rose-50":    "bg-rose-50",
};
const BORDER_MAP: Record<string, string> = {
  "border-emerald-200": "border-emerald-200",
  "border-blue-200":    "border-blue-200",
  "border-amber-200":   "border-amber-200",
  "border-rose-200":    "border-rose-200",
};

export function TrustScoreBadge({ userId, size = "sm", showScore = true }: Props) {
  const { data } = useTrustScore(userId);

  if (!data) return null;

  // Only show badge if user has at least minimal profile data
  if (data.dataLevel === "minimal" && data.score < 10) return null;

  const textColor  = COLOR_MAP[data.color]  ?? "text-emerald-700";
  const bgColor    = BG_MAP[data.bg]        ?? "bg-emerald-50";
  const borderColor = BORDER_MAP[data.border] ?? "border-emerald-200";

  const Icon = data.components.verification.verified ? ShieldCheck : Shield;

  const sizeClass = size === "xs"
    ? "text-[10px] px-1.5 py-0.5 gap-0.5"
    : size === "sm"
    ? "text-[11px] px-2 py-0.5 gap-1"
    : "text-xs px-2.5 py-1 gap-1.5";
  const iconSize = size === "xs" ? "w-2.5 h-2.5" : "w-3 h-3";

  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold border ${bgColor} ${textColor} ${borderColor} ${sizeClass}`}
      title={`Trust Score: ${data.score}/100 · ${data.label}${data.dataLevel !== "full" ? " (partial data)" : ""}`}
    >
      <Icon className={iconSize} />
      {showScore && <span>{data.score}</span>}
      <span>{data.labelKa}</span>
      {data.dataLevel !== "full" && (
        <span className="opacity-60">*</span>
      )}
    </span>
  );
}
