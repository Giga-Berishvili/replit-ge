import { motion } from "framer-motion";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/design-system";
import { Link } from "wouter";
import { cn } from "@/lib/utils";

interface CompletenessItem {
  label: string;
  done: boolean;
  href?: string;
}

interface ProfileCompletenessWidgetProps {
  score: number;
  items: CompletenessItem[];
  title?: string;
  className?: string;
  compact?: boolean;
}

export function ProfileCompletenessWidget({
  score,
  items,
  title = "პროფილის სისრულე",
  className,
  compact = false,
}: ProfileCompletenessWidgetProps) {
  const clampedScore = Math.max(0, Math.min(100, score));
  const color = clampedScore >= 80 ? "text-green-600" : clampedScore >= 50 ? "text-amber-600" : "text-red-500";
  const barColor = clampedScore >= 80 ? "bg-green-500" : clampedScore >= 50 ? "bg-amber-500" : "bg-red-400";

  return (
    <Card className={cn("p-5 overflow-hidden relative", className)}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-base">{title}</h3>
        <span className={cn("text-2xl font-bold tabular-nums", color)}>{clampedScore}%</span>
      </div>

      {/* Progress bar */}
      <div className="h-2 bg-muted rounded-full overflow-hidden mb-4">
        <motion.div
          className={cn("h-full rounded-full", barColor)}
          initial={{ width: 0 }}
          animate={{ width: `${clampedScore}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </div>

      {!compact && (
        <ul className="space-y-2">
          {items.map((item, i) => (
            <li key={i} className="flex items-center gap-2.5">
              {item.done ? (
                <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-muted-foreground shrink-0" />
              )}
              <span className={cn("text-sm flex-1", item.done ? "text-muted-foreground line-through" : "text-foreground")}>
                {item.label}
              </span>
              {!item.done && item.href && (
                <Link href={item.href}>
                  <span className="text-primary p-1 hover:bg-primary/10 rounded transition-colors">
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function ProfileCompletenessBar({
  score,
  className,
}: { score: number; className?: string }) {
  const clampedScore = Math.max(0, Math.min(100, score));
  const color = clampedScore >= 80 ? "bg-green-500" : clampedScore >= 50 ? "bg-amber-500" : "bg-red-400";
  const textColor = clampedScore >= 80 ? "text-green-600" : clampedScore >= 50 ? "text-amber-600" : "text-red-500";

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
        <motion.div
          className={cn("h-full rounded-full", color)}
          initial={{ width: 0 }}
          animate={{ width: `${clampedScore}%` }}
          transition={{ duration: 0.6 }}
        />
      </div>
      <span className={cn("text-xs font-bold tabular-nums shrink-0", textColor)}>{clampedScore}%</span>
    </div>
  );
}
