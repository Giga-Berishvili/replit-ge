import { useState } from "react";
import { Button, Input, Card } from "@/components/ui/design-system";
import { X, FileText, Send, ChevronRight, AlertTriangle } from "lucide-react";
import { useCreateContract, getListContractsQueryKey, getListConversationsQueryKey, useReviseContract } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

interface Props {
  conversationId: string;
  listingId?: string;
  farmerName?: string;
  listingName?: string;
  existingContractId?: string;
  onClose: () => void;
  onContractCreated?: (contractId: string) => void;
}

type Step = "input" | "params" | "draft" | "sent";

function parseNaturalLanguage(text: string): Record<string, string> {
  const lower = text.toLowerCase();
  const params: Record<string, string> = {};

  const qtyMatch = lower.match(/(\d+[\d.,]*)\s*(კგ|kg|ტ|ტონ|ton|ლ|liter|ლიტ|ცალ|pcs?|piece|შეკ|kg|kg)/i);
  if (qtyMatch) { params.quantity = qtyMatch[1]; params.unit = qtyMatch[2]; }

  const priceMatch = lower.match(/(\d+[\d.,]*)\s*(₾|ლარ|gel|lari)/i);
  if (priceMatch) params.pricePerUnit = priceMatch[1];

  const productMatch = text.match(/^([^,.\d]{3,30})/);
  if (productMatch) params.productName = productMatch[1].trim();

  return params;
}

function generateGeorgianDraft(params: {
  productName?: string;
  quantity?: string;
  unit?: string;
  pricePerUnit?: string;
  deliverySchedule?: string;
  deliveryLocation?: string;
  paymentTerms?: string;
  naturalRequest?: string;
}): string {
  const today = new Date().toLocaleDateString("ka-GE");
  return `მიწოდების ხელშეკრულება
გაფორმების თარიღი: ${today}

მხარეები:
• მყიდველი (რესტორანი/HoReCa)
• გამყიდველი (ფერმერი)

1. პროდუქტი და რაოდენობა
   პროდუქტი: ${params.productName || "—"}
   რაოდენობა: ${params.quantity ? `${params.quantity} ${params.unit || ""}` : "—"}

2. ფასი
   ერთეულის ფასი: ${params.pricePerUnit ? `${params.pricePerUnit} ₾` : "—"}
   სულ: ${params.quantity && params.pricePerUnit ? `${(parseFloat(params.quantity) * parseFloat(params.pricePerUnit)).toFixed(2)} ₾` : "—"}

3. მიწოდება
   განრიგი: ${params.deliverySchedule || "შეთანხმებული"}
   ადგილი: ${params.deliveryLocation || "შეთანხმებული"}

4. გადახდის პირობები
   ${params.paymentTerms || "მიწოდებიდან 5 სამუშაო დღის ვადაში"}

5. ხელშეკრულების შეუსრულებლობა
   ნებისმიერი მხარის მიერ ვალდებულებების შეუსრულებლობის შემთხვევაში, დაზარალებულ მხარეს უფლება აქვს მოითხოვოს ზიანის ანაზღაურება.

6. დამატებითი პირობები
   ${params.naturalRequest || "—"}

⚠️ სამართლებრივი გაფრთხილება: ეს დოკუმენტი წარმოადგენს სამუშაო დრაფტს. იურიდიულ ძალაში შესვლამდე გთხოვთ გაიაროთ კონსულტაცია იურისტთან.`;
}

export default function ContractAssistantModal({
  conversationId, listingId, farmerName, listingName, existingContractId, onClose, onContractCreated,
}: Props) {
  const isRevision = !!existingContractId;
  const [step, setStep] = useState<Step>("input");
  const [naturalText, setNaturalText] = useState("");
  const [params, setParams] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState("");
  const [sendNote, setSendNote] = useState("");
  const queryClient = useQueryClient();
  const createContract = useCreateContract();
  const reviseContract = useReviseContract();

  const handleAnalyze = () => {
    const extracted = parseNaturalLanguage(naturalText);
    setParams(extracted);
    setStep("params");
  };

  const handleGenerateDraft = () => {
    const d = generateGeorgianDraft({
      ...params,
      naturalRequest: naturalText,
    });
    setDraft(d);
    setStep("draft");
  };

  const handleSendToFarmer = () => {
    const fullRequest = [
      naturalText,
      sendNote && `შენიშვნა: ${sendNote}`,
    ].filter(Boolean).join("\n");

    const sharedFields = {
      naturalLanguageRequest: fullRequest,
      productName: params.productName || undefined,
      quantity: params.quantity || undefined,
      unit: params.unit || undefined,
      pricePerUnit: params.pricePerUnit || undefined,
      deliverySchedule: params.deliverySchedule || undefined,
      deliveryLocation: params.deliveryLocation || undefined,
      paymentTerms: params.paymentTerms || undefined,
      draftGeorgian: draft || undefined,
    };

    const onSuccess = (contractId: string) => {
      queryClient.invalidateQueries({ queryKey: getListContractsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      onContractCreated?.(contractId);
      setStep("sent");
    };

    if (isRevision && existingContractId) {
      reviseContract.mutate(
        { contractId: existingContractId, data: sharedFields },
        { onSuccess: () => onSuccess(existingContractId) }
      );
    } else {
      createContract.mutate(
        { data: { conversationId, listingId: listingId || undefined, ...sharedFields } },
        { onSuccess: (data) => onSuccess(data.id) }
      );
    }
  };

  const isPending = isRevision ? reviseContract.isPending : createContract.isPending;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-background rounded-t-3xl sm:rounded-3xl w-full sm:max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">
        
        <div className="flex items-center justify-between p-5 border-b border-border/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-xl text-primary">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg leading-tight">{isRevision ? "კონტრაქტის კორექტირება" : "კონტრაქტის შექმნა"}</h2>
              <p className="text-xs text-muted-foreground">{farmerName}{listingName ? ` · ${listingName}` : ""}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          
          {step === "input" && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                აღწერეთ თქვენი მოთხოვნა ბუნებრივ ენაზე. სისტემა გადაიყვანს ფორმალურ კონტრაქტად.
              </p>
              <textarea
                value={naturalText}
                onChange={(e) => setNaturalText(e.target.value)}
                placeholder="მაგ: მინდა შეუკვეთო 200 კგ პომიდორი კვირაში ერთხელ, ფასი 2.5 ₾/კგ, მიწოდება თბილისში..."
                className="w-full min-h-[140px] p-4 rounded-xl border border-border bg-muted/30 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
              />
              <div className="flex gap-3 flex-wrap text-xs text-muted-foreground">
                <span>📦 <strong>პროდუქტი</strong></span>
                <span>⚖️ <strong>რაოდენობა</strong></span>
                <span>💰 <strong>ფასი</strong></span>
                <span>🚚 <strong>მიწოდება</strong></span>
                <span>💳 <strong>გადახდა</strong></span>
              </div>
            </div>
          )}

          {step === "params" && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">გადაამოწმეთ და შეასწორეთ ამოღებული პარამეტრები:</p>
              {(["productName", "quantity", "unit", "pricePerUnit", "deliverySchedule", "deliveryLocation", "paymentTerms"] as const).map((key) => {
                const labels: Record<string, string> = {
                  productName: "პროდუქტი", quantity: "რაოდენობა", unit: "ერთეული",
                  pricePerUnit: "ერთ. ფასი (₾)", deliverySchedule: "მიწოდების განრიგი",
                  deliveryLocation: "მიწოდების ადგილი", paymentTerms: "გადახდის პირობები",
                };
                return (
                  <div key={key}>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">{labels[key]}</label>
                    <Input
                      value={params[key] || ""}
                      onChange={(e) => setParams(p => ({ ...p, [key]: e.target.value }))}
                      placeholder={`${labels[key]}...`}
                      className="h-10"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {step === "draft" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <p className="text-xs text-amber-800">
                  ეს დრაფტი შაბლონზეა დაფუძნებული. იურიდიულ ძალაში შესვლამდე კონსულტაციისთვის მიმართეთ იურისტს.
                </p>
              </div>
              <pre className="whitespace-pre-wrap text-sm font-mono bg-muted/40 p-4 rounded-xl border border-border/60 max-h-80 overflow-y-auto">
                {draft}
              </pre>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">დამატებითი შენიშვნა ფერმერისთვის (სურვილისამებრ)</label>
                <Input
                  value={sendNote}
                  onChange={(e) => setSendNote(e.target.value)}
                  placeholder="შენიშვნა..."
                  className="h-10"
                />
              </div>
            </div>
          )}

          {step === "sent" && (
            <div className="text-center py-8">
              <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4">
                <Send className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-2">კონტრაქტი გაიგზავნა!</h3>
              <p className="text-muted-foreground">
                {farmerName}-ს მოვაწოდეთ კონტრაქტის დრაფტი განხილვისთვის.
              </p>
            </div>
          )}
        </div>

        <div className="p-5 border-t border-border/60 shrink-0 flex gap-3 justify-between">
          {step !== "sent" && (
            <Button variant="outline" onClick={step === "input" ? onClose : () => setStep(s => s === "params" ? "input" : s === "draft" ? "params" : "input")}>
              {step === "input" ? "გაუქმება" : "უკან"}
            </Button>
          )}
          
          {step === "input" && (
            <Button onClick={handleAnalyze} disabled={!naturalText.trim()} className="ml-auto">
              ანალიზი <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          )}
          {step === "params" && (
            <Button onClick={handleGenerateDraft} className="ml-auto">
              დრაფტის გენერაცია <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          )}
          {step === "draft" && (
            <Button onClick={handleSendToFarmer} disabled={isPending} className="ml-auto">
              <Send className="w-4 h-4 mr-2" /> {isRevision ? "განახლება" : "გაგზავნა ფერმერს"}
            </Button>
          )}
          {step === "sent" && (
            <Button onClick={onClose} className="ml-auto">დახურვა</Button>
          )}
        </div>
      </div>
    </div>
  );
}
