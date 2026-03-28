import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { BarChart3, TrendingUp, AlertCircle, DollarSign } from "lucide-react";

export default function AdminReports() {
  const { isLoading } = useAuthGuard(true);

  if (isLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-4 max-w-4xl mx-auto">
          <div className="h-8 bg-muted rounded-xl w-48" />
          <div className="h-64 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <PageTransition>
        <div className="max-w-4xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-primary" /> ანგარიშები და ანალიტიკა
            </h1>
            <p className="text-muted-foreground text-sm mt-1">ადმინისტრატორის პანელი</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: "ჯამური გარიგებები", value: "—", icon: DollarSign, color: "text-primary bg-primary/10" },
              { label: "ზრდა (30 დღე)", value: "—", icon: TrendingUp, color: "text-emerald-600 bg-emerald-50" },
              { label: "ოპენ ტიკეტი", value: "—", icon: AlertCircle, color: "text-amber-600 bg-amber-50" },
            ].map(({ label, value, icon: Icon, color }) => (
              <Card key={label} className="p-5 flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{value}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
                </div>
              </Card>
            ))}
          </div>

          <Card className="p-8 flex flex-col items-center text-center gap-4">
            <BarChart3 className="w-16 h-16 text-muted-foreground/20" />
            <div>
              <h2 className="text-lg font-bold text-muted-foreground">ანალიტიკა მალე გაიხსნება</h2>
              <p className="text-sm text-muted-foreground/70 mt-2">
                სრული ანგარიშებისა და ანალიტიკის ინტერფეისი კომინგ სუნ
              </p>
            </div>
          </Card>
        </div>
      </PageTransition>
    </AppLayout>
  );
}
