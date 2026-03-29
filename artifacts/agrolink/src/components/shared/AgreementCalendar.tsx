import { useMemo } from "react";
import { Calendar, Truck, Clock, CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/design-system";

const SCHEDULE_LABELS: Record<string, string> = {
  one_time: "ერთჯერადი",
  weekly: "ყოველ კვირა",
  biweekly: "ყოველ 2 კვირა",
  monthly: "ყოველ თვე",
};

interface Delivery {
  date: Date;
  daysFromNow: number;
}

function computeDeliveries(startDate: string, schedule: string, count = 6): Delivery[] {
  const start = new Date(startDate);
  if (isNaN(start.getTime())) return [];

  const now = new Date();
  const deliveries: Delivery[] = [];

  const intervalDays = schedule === "weekly" ? 7 : schedule === "biweekly" ? 14 : schedule === "monthly" ? 30 : null;

  if (!intervalDays || schedule === "one_time") {
    const daysFromNow = Math.ceil((start.getTime() - now.getTime()) / (1000 * 86400));
    return [{ date: start, daysFromNow }];
  }

  let current = new Date(start);
  for (let i = 0; i < count; i++) {
    const daysFromNow = Math.ceil((current.getTime() - now.getTime()) / (1000 * 86400));
    deliveries.push({ date: new Date(current), daysFromNow });
    current.setDate(current.getDate() + intervalDays);
  }
  return deliveries;
}

interface Props {
  deliveryStartDate?: string | null;
  deliverySchedule?: string | null;
  quantity?: string | null;
  unit?: string | null;
  productName?: string | null;
  isFarmer: boolean;
}

export function AgreementCalendar({ deliveryStartDate, deliverySchedule, quantity, unit, productName, isFarmer }: Props) {
  const deliveries = useMemo(() => {
    if (!deliveryStartDate || !deliverySchedule) return [];
    return computeDeliveries(deliveryStartDate, deliverySchedule);
  }, [deliveryStartDate, deliverySchedule]);

  if (!deliveryStartDate || !deliverySchedule) {
    return (
      <Card className="p-6 text-center">
        <Calendar className="w-8 h-8 text-muted-foreground mx-auto mb-3 opacity-40" />
        <p className="text-sm text-muted-foreground">კალენდარი: მიწოდების თარიღი არ არის მითითებული</p>
      </Card>
    );
  }

  const nextDelivery = deliveries.find(d => d.daysFromNow >= 0);

  return (
    <Card className="overflow-hidden">
      <div className="bg-emerald-50 border-b border-emerald-200 px-5 py-3 flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
        <h3 className="font-bold text-sm text-emerald-800">მიწოდების კალენდარი</h3>
      </div>

      {/* Farmer view: countdown + next delivery */}
      {isFarmer && nextDelivery && (
        <div className="px-5 py-4 bg-primary/5 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-primary/10 rounded-2xl">
              <Truck className="w-6 h-6 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">შემდეგი მიწოდება</p>
              <p className="font-bold text-lg">
                {nextDelivery.daysFromNow === 0
                  ? "დღეს"
                  : nextDelivery.daysFromNow === 1
                    ? "ხვალ"
                    : `${nextDelivery.daysFromNow} დღეში`}
              </p>
              <p className="text-xs text-muted-foreground">
                {nextDelivery.date.toLocaleDateString("ka-GE", { weekday: "long", day: "numeric", month: "long" })}
              </p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-xs text-muted-foreground">მოსამზადებელი</p>
              <p className="font-bold text-primary">{quantity} {unit}</p>
              <p className="text-xs text-muted-foreground">{productName}</p>
            </div>
          </div>
        </div>
      )}

      {/* Schedule grid */}
      <div className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <Clock className="w-3.5 h-3.5 text-muted-foreground" />
          <p className="text-xs text-muted-foreground font-medium">
            {SCHEDULE_LABELS[deliverySchedule || ""] || deliverySchedule} — {quantity} {unit} პერ მიწოდება
          </p>
        </div>

        <div className="space-y-2">
          {deliveries.map((d, i) => {
            const isPast = d.daysFromNow < 0;
            const isNext = !isPast && deliveries.findIndex(x => x.daysFromNow >= 0) === i;
            return (
              <div
                key={i}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm ${
                  isNext
                    ? "bg-primary/5 border border-primary/20"
                    : isPast
                      ? "opacity-40"
                      : "bg-muted/20"
                }`}
              >
                <div className={`w-2 h-2 rounded-full shrink-0 ${
                  isPast ? "bg-muted-foreground" : isNext ? "bg-primary" : "bg-emerald-400"
                }`} />
                <span className="font-medium flex-1">
                  {d.date.toLocaleDateString("ka-GE", { weekday: "short", day: "numeric", month: "short" })}
                </span>
                <span className="text-xs text-muted-foreground">
                  {quantity} {unit}
                </span>
                {isNext && (
                  <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                    შემდეგი
                  </span>
                )}
                {isPast && (
                  <CheckCircle2 className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
