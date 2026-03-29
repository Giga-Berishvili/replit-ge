import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Badge } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useListContracts } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Handshake, ChevronRight, Clock, CheckCircle2, XCircle, RotateCcw } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const STATUS_CONFIG: Record<string, {
  label: string;
  variant: "default" | "success" | "warning" | "danger" | "outline";
  icon: React.ComponentType<{ className?: string }>;
}> = {
  draft: { label: "დრაფტი", variant: "outline", icon: Clock },
  sent_to_farmer: { label: "განხილვაში", variant: "warning", icon: Clock },
  farmer_accepted: { label: "მიღებული — ლოდინი", variant: "success", icon: CheckCircle2 },
  farmer_rejected: { label: "უარყოფილი", variant: "danger", icon: XCircle },
  revision_requested: { label: "ცვლილება მოთხ.", variant: "warning", icon: RotateCcw },
  both_approved: { label: "შეთანხმება", variant: "success", icon: CheckCircle2 },
  cancelled: { label: "გაუქმებული", variant: "danger", icon: XCircle },
};

export default function Contracts() {
  const { userProfile, isLoading: isAuthLoading } = useAuthGuard(true);
  const { data: contractsData, isLoading } = useListContracts({ query: { enabled: !!userProfile } });

  if (isAuthLoading || isLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-4 max-w-4xl mx-auto">
          <div className="h-10 w-48 bg-muted rounded-lg mb-8" />
          {[1, 2, 3].map(i => <div key={i} className="h-24 bg-muted rounded-2xl" />)}
        </div>
      </AppLayout>
    );
  }

  const isFarmer = userProfile?.role === "farmer";

  return (
    <AppLayout>
      <PageTransition className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">შეთავაზებები</h1>
          <p className="text-muted-foreground">
            {isFarmer
              ? "მყიდველებისგან მიღებული შეთავაზებები"
              : "ფერმერებისთვის გაგზავნილი შეთავაზებები"}
          </p>
        </div>

        {!contractsData?.contracts.length ? (
          <Card className="p-16 text-center border-dashed">
            <Handshake className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-40" />
            <h3 className="text-xl font-bold mb-2">შეთავაზებები არ არის</h3>
            <p className="text-muted-foreground mb-6">
              {isFarmer
                ? "მყიდველი გამოგიგზავნით შეთავაზებას ჩატიდან."
                : "გახსენით ჩატი ნებისმიერ განცხადებაზე და გაგზავნეთ შეთავაზება."}
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {contractsData.contracts.map((contract) => {
              const statusInfo = STATUS_CONFIG[contract.status] ?? { label: contract.status, variant: "outline", icon: Clock };
              const StatusIcon = statusInfo.icon;
              const isBothApproved = contract.status === "both_approved";

              return (
                <Link key={contract.id} href={`/contracts/${contract.id}`}>
                  <Card className={`p-4 hover:border-primary/40 transition-all cursor-pointer ${isBothApproved ? "border-emerald-200 bg-emerald-50/30" : ""}`}>
                    <div className="flex items-center gap-4">
                      <div className={`p-2.5 rounded-xl shrink-0 ${isBothApproved ? "bg-emerald-100 text-emerald-600" : "bg-primary/10 text-primary"}`}>
                        <StatusIcon className="w-5 h-5" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-bold text-sm">
                            {contract.productName || "შეთავაზება"}
                          </p>
                          <Badge variant={statusInfo.variant} className="text-[10px]">
                            {statusInfo.label}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          <Clock className="w-3 h-3 inline mr-1" />
                          {formatDistanceToNow(new Date(contract.createdAt), { addSuffix: true })}
                        </p>
                      </div>

                      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </PageTransition>
    </AppLayout>
  );
}
