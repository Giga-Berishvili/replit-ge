import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Badge } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useListContracts } from "@workspace/api-client-react";
import { Link } from "wouter";
import { FileText, ChevronRight, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const STATUS_LABELS: Record<string, { label: string; variant: "default" | "success" | "warning" | "danger" | "outline" }> = {
  draft: { label: "დრაფტი", variant: "outline" },
  sent_to_farmer: { label: "გაგზავნილი", variant: "warning" },
  farmer_accepted: { label: "მიღებული", variant: "success" },
  farmer_rejected: { label: "უარყოფილი", variant: "danger" },
  revision_requested: { label: "კორექტირება", variant: "warning" },
  both_approved: { label: "დამტკიცებული", variant: "success" },
  cancelled: { label: "გაუქმებული", variant: "danger" },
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
          <h1 className="text-3xl font-bold mb-2">კონტრაქტები</h1>
          <p className="text-muted-foreground">
            {isFarmer ? "მყიდველებთან გაფორმებული ხელშეკრულებები" : "მომწოდებლებთან გაფორმებული ხელშეკრულებები"}
          </p>
        </div>

        {!contractsData?.contracts.length ? (
          <Card className="p-16 text-center border-dashed">
            <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="text-xl font-bold mb-2">კონტრაქტები არ არის</h3>
            <p className="text-muted-foreground mb-6">
              {isFarmer
                ? "მყიდველი გამოგიგზავნით კონტრაქტის შეთავაზებას ჩატიდან."
                : "გახსენით ჩატი ნებისმიერ განცხადებაზე და შექმენით კონტრაქტი."}
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {contractsData.contracts.map((contract) => {
              const statusInfo = STATUS_LABELS[contract.status] ?? { label: contract.status, variant: "outline" };
              return (
                <Link key={contract.id} href={`/contracts/${contract.id}`} className="block group">
                  <Card className="p-5 flex items-center gap-5 hover:border-primary/50 transition-colors cursor-pointer">
                    <div className="p-3 bg-primary/10 rounded-xl text-primary shrink-0">
                      <FileText className="w-6 h-6" />
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-4 mb-1">
                        <h3 className="font-bold text-lg truncate">
                          {contract.productName || "კონტრაქტი"}
                        </h3>
                        <Badge variant={statusInfo.variant} className="shrink-0">{statusInfo.label}</Badge>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDistanceToNow(new Date(contract.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                    </div>

                    <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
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
