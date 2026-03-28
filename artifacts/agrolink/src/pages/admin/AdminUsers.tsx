import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { Users, ShieldCheck, AlertCircle, Clock } from "lucide-react";

export default function AdminUsers() {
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
              <Users className="w-6 h-6 text-primary" /> მომხმარებლების მართვა
            </h1>
            <p className="text-muted-foreground text-sm mt-1">ადმინისტრატორის პანელი</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: "სულ მომხმარებელი", value: "—", icon: Users, color: "text-primary bg-primary/10" },
              { label: "ვერიფიცირებული", value: "—", icon: ShieldCheck, color: "text-emerald-600 bg-emerald-50" },
              { label: "მოლოდინში", value: "—", icon: Clock, color: "text-amber-600 bg-amber-50" },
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
            <AlertCircle className="w-16 h-16 text-muted-foreground/20" />
            <div>
              <h2 className="text-lg font-bold text-muted-foreground">ადმინ პანელი მალე გაიხსნება</h2>
              <p className="text-sm text-muted-foreground/70 mt-2">
                მომხმარებლების მართვის სრული ინტერფეისი კომინგ სუნ
              </p>
            </div>
          </Card>
        </div>
      </PageTransition>
    </AppLayout>
  );
}
