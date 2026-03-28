import { useState } from "react";
import { useRoute, Link } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button, Badge } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useGetContract, useContractAction, getGetContractQueryKey } from "@workspace/api-client-react";
import { ArrowLeft, FileText, CheckCircle, XCircle, RotateCcw, Download, AlertTriangle, MessageSquare, Printer, BookOpen } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import ContractAssistantModal from "@/components/shared/ContractAssistantModal";

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  draft: { label: "დრაფტი", color: "text-muted-foreground" },
  sent_to_farmer: { label: "ფერმერთან განხილვაში", color: "text-amber-600" },
  farmer_accepted: { label: "ფერმერმა მიიღო", color: "text-emerald-600" },
  farmer_rejected: { label: "ფერმერმა უარყო", color: "text-destructive" },
  revision_requested: { label: "კორექტირება მოთხოვნილი", color: "text-amber-600" },
  both_approved: { label: "ორივე მხარემ დაამტკიცა", color: "text-emerald-600" },
  cancelled: { label: "გაუქმებული", color: "text-muted-foreground" },
};

export default function ContractDetail() {
  const [, params] = useRoute("/contracts/:id");
  const { userProfile, isLoading: isAuthLoading } = useAuthGuard(true);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [actionNote, setActionNote] = useState("");
  const [showNoteFor, setShowNoteFor] = useState<string | null>(null);
  const [showReviseModal, setShowReviseModal] = useState(false);
  const [showSimplified, setShowSimplified] = useState(false);

  const { data: contract, isLoading } = useGetContract(params?.id || "", {
    query: { enabled: !!params?.id }
  });

  const contractAction = useContractAction();

  const doAction = (action: "accepted" | "rejected" | "revision_requested") => {
    if (!params?.id) return;
    contractAction.mutate({
      contractId: params.id,
      data: { action, note: actionNote || undefined },
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetContractQueryKey(params.id!) });
        toast({ title: "მოქმედება შესრულდა" });
        setShowNoteFor(null);
        setActionNote("");
      }
    });
  };

  if (isAuthLoading || isLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-6 max-w-3xl mx-auto">
          <div className="h-8 w-48 bg-muted rounded" />
          <div className="h-64 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  if (!contract) return null;

  const isFarmer = userProfile?.role === "farmer";
  const statusInfo = STATUS_LABELS[contract.status] ?? { label: contract.status, color: "text-muted-foreground" };
  const canFarmerAct = isFarmer && contract.status === "sent_to_farmer";
  const canBuyerApprove = !isFarmer && contract.status === "farmer_accepted";
  const canBuyerRevise = !isFarmer && contract.status === "revision_requested";

  return (
    <AppLayout>
      <PageTransition className="max-w-3xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Link href="/contracts" className="p-2 hover:bg-muted rounded-full transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">კონტრაქტი</h1>
            <p className={`text-sm font-medium ${statusInfo.color}`}>{statusInfo.label}</p>
          </div>
          <Link href={`/messages/${contract.conversationId}`}>
            <Button variant="outline" size="sm">
              <MessageSquare className="w-4 h-4 mr-2" /> ჩატი
            </Button>
          </Link>
        </div>

        <div className="space-y-6">
          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-primary/10 rounded-xl text-primary">
                <FileText className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold">პარამეტრები</h2>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              {[
                ["პროდუქტი", contract.productName],
                ["რაოდენობა", contract.quantity ? `${contract.quantity} ${contract.unit || ""}` : null],
                ["ერთ. ფასი", contract.pricePerUnit ? `${contract.pricePerUnit} ₾` : null],
                ["მიწოდება", contract.deliverySchedule],
                ["ადგილი", contract.deliveryLocation],
                ["გადახდა", contract.paymentTerms],
              ].filter(([, v]) => v).map(([label, value]) => (
                <div key={label as string}>
                  <p className="text-muted-foreground mb-0.5">{label as string}</p>
                  <p className="font-medium">{value as string}</p>
                </div>
              ))}
            </div>
          </Card>

          {contract.draftGeorgian && (
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold">ქართული დრაფტი</h2>
                <div className="flex items-center gap-2">
                  {isFarmer && (
                    <button
                      onClick={() => setShowSimplified(v => !v)}
                      className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
                    >
                      <BookOpen className="w-4 h-4" />
                      {showSimplified ? "სრული ტექსტი" : "გამარტივებული"}
                    </button>
                  )}
                  <button
                    onClick={() => {
                    const html = `<!DOCTYPE html>
<html lang="ka">
<head>
  <meta charset="UTF-8">
  <title>კონტრაქტი</title>
  <style>
    body { font-family: 'Noto Sans Georgian', Arial, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 24px; line-height: 1.7; color: #1a1a1a; }
    h1 { color: #1a5c30; border-bottom: 2px solid #1a5c30; padding-bottom: 8px; }
    pre { white-space: pre-wrap; font-family: inherit; background: #f8faf9; border: 1px solid #d4e8db; padding: 24px; border-radius: 8px; }
    .warning { background: #fff8e1; border: 1px solid #ffc107; padding: 12px 16px; border-radius: 6px; font-size: 0.9em; margin-top: 24px; }
    @media print { body { margin: 0; } .warning { display: none; } }
  </style>
</head>
<body>
  <h1>AgroLink Georgia — მიწოდების ხელშეკრულება</h1>
  <pre>${contract.draftGeorgian!.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre>
  <div class="warning">⚠️ ეს დოკუმენტი AI-ის დახმარებით შეიქმნა. იურიდიულ ძალაში შესვლამდე გთხოვთ გაიაროთ კონსულტაცია სამართლებრივ სპეციალისტთან.</div>
  <script>window.onload = function(){ window.print(); }<\/script>
</body>
</html>`;
                    const win = window.open("", "_blank");
                    if (win) { win.document.write(html); win.document.close(); }
                  }}
                  className="flex items-center gap-1.5 text-sm text-primary hover:underline"
                >
                  <Printer className="w-4 h-4" /> PDF შენახვა
                </button>
              </div>
            </div>
            {showSimplified ? (
              <div className="space-y-3 text-sm">
                <p className="font-semibold text-primary">მოკლე შინაარსი (გამარტივებული)</p>
                {[
                  ["📦 პროდუქტი", contract.productName],
                  ["📏 რაოდენობა", contract.quantity ? `${contract.quantity} ${contract.unit || ""}` : null],
                  ["💰 ფასი", contract.pricePerUnit ? `${contract.pricePerUnit} ₾/${contract.unit || "ერთ."}` : null],
                  ["🚚 მიწოდება", contract.deliverySchedule],
                  ["📍 ადგილი", contract.deliveryLocation],
                  ["💳 გადახდა", contract.paymentTerms],
                ].filter(([, v]) => v).map(([label, value]) => (
                  <div key={label as string} className="flex items-start gap-2 p-3 bg-muted/40 rounded-xl border border-border/40">
                    <span className="shrink-0">{(label as string).split(" ")[0]}</span>
                    <div>
                      <p className="text-muted-foreground text-xs">{(label as string).slice(3)}</p>
                      <p className="font-medium">{value as string}</p>
                    </div>
                  </div>
                ))}
                <p className="text-xs text-muted-foreground pt-1">
                  ეს გამარტივებული ხედი მხოლოდ ძირითად პირობებს ასახავს. სრული ტექსტის სანახავად გამორთეთ „გამარტივებული".
                </p>
              </div>
            ) : (
              <pre className="whitespace-pre-wrap text-sm font-mono bg-muted/40 p-4 rounded-xl border border-border/60 max-h-80 overflow-y-auto">
                {contract.draftGeorgian}
              </pre>
            )}
            </Card>
          )}

          <Card className="p-4 bg-amber-50 border-amber-200 flex gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-sm text-amber-800">
              ეს კონტრაქტი წარმოადგენს სამუშაო დრაფტს. იურიდიულ ძალაში შესვლამდე მიმართეთ სამართლებრივ კონსულტანტს.
            </p>
          </Card>

          {canFarmerAct && (
            <Card className="p-6 space-y-4">
              <h2 className="text-lg font-bold">თქვენი გადაწყვეტილება</h2>
              
              {showNoteFor && (
                <div>
                  <textarea
                    value={actionNote}
                    onChange={(e) => setActionNote(e.target.value)}
                    placeholder="კომენტარი (სურვილისამებრ)..."
                    className="w-full min-h-[80px] p-3 rounded-xl border border-border bg-muted/30 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 mb-3"
                  />
                </div>
              )}

              <div className="flex gap-3 flex-wrap">
                <Button
                  onClick={() => showNoteFor === "accepted" ? doAction("accepted") : setShowNoteFor("accepted")}
                  className="bg-emerald-600 hover:bg-emerald-700 gap-2"
                  disabled={contractAction.isPending}
                >
                  <CheckCircle className="w-4 h-4" />
                  {showNoteFor === "accepted" ? "დადასტურება" : "მიღება"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => showNoteFor === "revision_requested" ? doAction("revision_requested") : setShowNoteFor("revision_requested")}
                  disabled={contractAction.isPending}
                  className="gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  {showNoteFor === "revision_requested" ? "გაგზავნა" : "კორექტირება"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => showNoteFor === "rejected" ? doAction("rejected") : setShowNoteFor("rejected")}
                  disabled={contractAction.isPending}
                  className="border-destructive/50 text-destructive hover:bg-destructive/5 gap-2"
                >
                  <XCircle className="w-4 h-4" />
                  {showNoteFor === "rejected" ? "უარყოფა" : "უარი"}
                </Button>
              </div>
            </Card>
          )}

          {canBuyerApprove && (
            <Card className="p-6">
              <h2 className="text-lg font-bold mb-4">დამტკიცება</h2>
              <p className="text-sm text-muted-foreground mb-4">ფერმერმა დაეთანხმა კონტრაქტს. თქვენი დასტური საჭიროა.</p>
              <Button
                onClick={() => doAction("accepted")}
                disabled={contractAction.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 gap-2"
              >
                <CheckCircle className="w-4 h-4" /> კონტრაქტის დამტკიცება
              </Button>
            </Card>
          )}

          {canBuyerRevise && (
            <Card className="p-6 border-amber-200 bg-amber-50/60">
              <div className="flex items-start gap-3 mb-4">
                <RotateCcw className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-lg font-bold text-amber-900">კორექტირება მოთხოვნილია</h2>
                  <p className="text-sm text-amber-800 mt-1">
                    ფერმერმა მოითხოვა კონტრაქტის შეცვლა. გადახედეთ პირობებს და გაგზავნეთ განახლებული ვერსია.
                  </p>
                </div>
              </div>
              <Button
                onClick={() => setShowReviseModal(true)}
                className="bg-amber-600 hover:bg-amber-700 gap-2 text-white"
              >
                <RotateCcw className="w-4 h-4" /> კონტრაქტის განახლება
              </Button>
            </Card>
          )}

          {contract.status === "both_approved" && (
            <Card className="p-6 bg-emerald-50 border-emerald-200 text-center">
              <CheckCircle className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-emerald-800 mb-1">ხელშეკრულება ძალაშია</h3>
              <p className="text-sm text-emerald-700">ორივე მხარემ დაამტკიცა კონტრაქტი.</p>
            </Card>
          )}
        </div>
      </PageTransition>

      {showReviseModal && (
        <ContractAssistantModal
          conversationId={contract.conversationId}
          existingContractId={params!.id}
          onClose={() => setShowReviseModal(false)}
          onContractCreated={() => {
            setShowReviseModal(false);
            queryClient.invalidateQueries({ queryKey: getGetContractQueryKey(params!.id) });
            toast({ title: "კონტრაქტი განახლდა და გაიგზავნა ფერმერთან" });
          }}
        />
      )}
    </AppLayout>
  );
}
