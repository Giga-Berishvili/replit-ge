import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, TrendingUp } from "lucide-react";

interface ReliabilityData {
  compositeScore: number;
  meetsMinimumThreshold: boolean;
  label: string;
  labelKa: string;
  labelColor: string;
  labelBg: string;
}

interface ReliabilityBadgeProps {
  userId: string;
  size?: "sm" | "md";
  showLabel?: boolean;
}

function fetchReliability(userId: string, base: string): Promise<ReliabilityData> {
  return fetch(`${base}/api/reliability/${userId}`, { credentials: "include" }).then(r => r.json());
}

export function ReliabilityBadge({ userId, size = "md", showLabel = true }: ReliabilityBadgeProps) {
  const base = (typeof window !== "undefined" ? import.meta.env.BASE_URL : "/").replace(/\/$/, "");

  const { data } = useQuery<ReliabilityData>({
    queryKey: ["reliability", userId],
    queryFn: () => fetchReliability(userId, base),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
  });

  if (!data || !data.meetsMinimumThreshold) return null;

  const isSm = size === "sm";

  const colorMap: Record<string, string> = {
    "text-emerald-700": "text-emerald-700",
    "text-blue-700": "text-blue-700",
    "text-amber-700": "text-amber-700",
    "text-red-700": "text-red-700",
  };
  const bgMap: Record<string, string> = {
    "bg-emerald-100": "bg-emerald-100 dark:bg-emerald-900/30",
    "bg-blue-100": "bg-blue-100 dark:bg-blue-900/30",
    "bg-amber-100": "bg-amber-100 dark:bg-amber-900/30",
    "bg-red-100": "bg-red-100 dark:bg-red-900/30",
  };

  const textColor = colorMap[data.labelColor] ?? "text-emerald-700";
  const bgColor = bgMap[data.labelBg] ?? "bg-emerald-100";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold ${bgColor} ${textColor} ${
        isSm ? "text-xs px-2 py-0.5" : "text-xs px-2.5 py-1"
      }`}
      title={`Supplier Reliability Score: ${data.compositeScore}/100`}
    >
      <TrendingUp className={isSm ? "w-3 h-3" : "w-3.5 h-3.5"} />
      <span>{data.compositeScore}/100</span>
      {showLabel && <span>· {data.labelKa}</span>}
    </span>
  );
}
