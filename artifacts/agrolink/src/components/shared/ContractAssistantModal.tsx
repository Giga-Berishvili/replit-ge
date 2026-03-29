import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/design-system";
import {
  X, FileText, Send, ChevronRight, AlertTriangle,
  Loader2, Download, Printer, RotateCcw, CheckCircle2,
} from "lucide-react";
import {
  useCreateContract, useReviseContract,
  getListContractsQueryKey, getListConversationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@workspace/replit-auth-web";

interface Props {
  conversationId: string;
  listingId?: string;
  farmerName?: string;
  listingName?: string;
  existingContractId?: string;
  onClose: () => void;
  onContractCreated?: (contractId: string) => void;
}

interface AiResult {
  contractNumber: string;
  contractDate: string;
  extractedParams: Record<string, string | null>;
  legalWarnings: string[];
  contractHtml: string;
}

type Step = "input" | "generating" | "warnings" | "preview" | "confirm" | "sent";

function buildApiUrl(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  return `${base}${path}`;
}

export default function ContractAssistantModal({
  conversationId, listingId, farmerName, listingName, existingContractId, onClose, onContractCreated,
}: Props) {
  const isRevision = !!existingContractId;
  const { user } = useAuth();
  const [step, setStep] = useState<Step>("input");
  const [naturalText, setNaturalText] = useState("");
  const [sendNote, setSendNote] = useState("");
  const [aiResult, setAiResult] = useState<AiResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warningsAcknowledged, setWarningsAcknowledged] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const createContract = useCreateContract();
  const reviseContract = useReviseContract();

  const handleGenerate = useCallback(async () => {
    setError(null);
    setStep("generating");
    try {
      const res = await fetch(buildApiUrl("/api/contracts/ai-generate"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          naturalText: naturalText.trim(),
          buyerName: user?.name || user?.login || "მყიდველი",
          sellerName: farmerName || "გამყიდველი",
          listingName: listingName,
          city: "თბილისი",
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "სერვერის შეცდომა" }));
        throw new Error(err.error || "კონტრაქტის გენერაცია ვერ მოხერხდა");
      }
      const data: AiResult = await res.json();
      setAiResult(data);
      if (data.legalWarnings.length > 0) {
        setStep("warnings");
      } else {
        setStep("preview");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "გაუთვალისწინებელი შეცდომა");
      setStep("input");
    }
  }, [naturalText, user, farmerName, listingName]);

  const handlePrint = () => {
    if (!aiResult) return;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html lang="ka"><head><meta charset="UTF-8">
      <title>კონტრაქტი №${aiResult.contractNumber}</title>
      <style>
        @media print { body { margin: 0; } }
        body { font-family: 'Sylfaen', 'Georgia', serif; }
      </style>
    </head><body>${aiResult.contractHtml}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 500);
  };

  const handleSend = () => {
    if (!aiResult) return;
    const fullRequest = [naturalText, sendNote && `შენიშვნა: ${sendNote}`].filter(Boolean).join("\n");
    const sharedFields = {
      naturalLanguageRequest: fullRequest,
      productName: aiResult.extractedParams.productName || undefined,
      quantity: aiResult.extractedParams.quantity || undefined,
      unit: aiResult.extractedParams.unit || undefined,
      pricePerUnit: aiResult.extractedParams.pricePerUnit || undefined,
      deliverySchedule: aiResult.extractedParams.deliverySchedule || undefined,
      deliveryLocation: aiResult.extractedParams.deliveryLocation || undefined,
      paymentTerms: aiResult.extractedParams.paymentTerms || undefined,
      draftGeorgian: aiResult.contractHtml || undefined,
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
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-background rounded-t-3xl sm:rounded-3xl w-full sm:max-w-3xl max-h-[95vh] flex flex-col shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-xl text-primary">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg leading-tight">
                {isRevision ? "კონტრაქტის კორექტირება" : "ხელშეკრულების შექმნა"}
              </h2>
              <p className="text-xs text-muted-foreground">
                {farmerName}{listingName ? ` · ${listingName}` : ""}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step indicator */}
        {step !== "sent" && (
          <div className="px-5 pt-3 pb-0 shrink-0">
            <div className="flex gap-1.5">
              {(["input", "generating", "preview", "confirm"] as Step[]).map((s, i) => (
                <div key={s} className={`h-1 flex-1 rounded-full transition-colors ${
                  ["input", "generating", "warnings", "preview", "confirm"].indexOf(step) >= i
                    ? "bg-primary"
                    : "bg-muted"
                }`} />
              ))}
            </div>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">

          {/* ── Step: Input ─────────────────────────────────── */}
          {step === "input" && (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground space-y-1">
                <p className="font-medium text-foreground">აღწერეთ თქვენი მოთხოვნა ბუნებრივ ენაზე</p>
                <p>სისტემა გაანალიზებს ტექსტს და გადაიყვანს სრულ სამართლებრივ ხელშეკრულებად საქართველოს კანონმდებლობის შესაბამისად.</p>
              </div>

              <textarea
                value={naturalText}
                onChange={(e) => setNaturalText(e.target.value)}
                placeholder={"მაგ: მინდა შეუკვეთო 500 კგ პომიდორი, კვირაში ერთხელ, 3 თვის განმავლობაში. " +
                  "ფასი — 2.50 ₾/კგ, გადახდა მიწოდებიდან 7 სამუშაო დღის ვადაში. " +
                  "მიწოდება ვარკეთილში. კონტრაქტის დარღვევის შემთხვევაში — ჯარიმა ჯამური ღირებულების 10%."}
                className="w-full min-h-[160px] p-4 rounded-xl border border-border bg-muted/30 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
              />

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                {[
                  ["📦", "პროდუქტი და რაოდენობა"],
                  ["💰", "ფასი და გადახდა"],
                  ["🚚", "მიწოდება"],
                  ["📅", "განრიგი და ვადა"],
                  ["⚖️", "პასუხისმგებლობა"],
                  ["📋", "სპეციალური პირობები"],
                ].map(([icon, label]) => (
                  <div key={label} className="flex items-center gap-1.5 p-2 bg-muted/40 rounded-lg text-muted-foreground">
                    <span>{icon}</span><span>{label}</span>
                  </div>
                ))}
              </div>

              {error && (
                <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p>{error}</p>
                </div>
              )}
            </div>
          )}

          {/* ── Step: Generating ────────────────────────────── */}
          {step === "generating" && (
            <div className="flex flex-col items-center justify-center py-12 gap-4">
              <div className="p-4 bg-primary/10 rounded-full">
                <Loader2 className="w-10 h-10 text-primary animate-spin" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-lg">ხელოვნური ინტელექტი ამუშავებს...</p>
                <p className="text-sm text-muted-foreground mt-1">
                  ვაანალიზებ მოთხოვნას საქართველოს კანონმდებლობის საფუძველზე
                </p>
              </div>
              <div className="flex flex-col gap-2 text-xs text-muted-foreground mt-2 text-center">
                <p>• სამოქალაქო კოდექსის შემოწმება</p>
                <p>• სამართლებრივი პარამეტრების ამოღება</p>
                <p>• ოფიციალური ხელშეკრულების შექმნა</p>
              </div>
            </div>
          )}

          {/* ── Step: Legal Warnings ────────────────────────── */}
          {step === "warnings" && aiResult && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-amber-700">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="font-semibold">სამართლებრივი გაფრთხილება</h3>
              </div>
              <p className="text-sm text-muted-foreground">
                AI-ს ანალიზის შედეგად გამოვლინდა შემდეგი საკითხები. გაეცანით და გადაწყვიტეთ — გსურთ კვლავ გააგრძელოთ:
              </p>
              <div className="space-y-2">
                {aiResult.legalWarnings.map((w, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-900">{w}</p>
                  </div>
                ))}
              </div>
              <label className="flex items-center gap-3 cursor-pointer p-3 bg-muted/30 rounded-xl border border-border hover:bg-muted/50 transition-colors">
                <input
                  type="checkbox"
                  checked={warningsAcknowledged}
                  onChange={(e) => setWarningsAcknowledged(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <span className="text-sm">გაეცანი გაფრთხილებებს და მაინც მინდა გავაგრძელო კონტრაქტის შექმნა</span>
              </label>
            </div>
          )}

          {/* ── Step: Preview ───────────────────────────────── */}
          {step === "preview" && aiResult && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold">ხელშეკრულება №{aiResult.contractNumber}</p>
                  <p className="text-xs text-muted-foreground">{aiResult.contractDate}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handlePrint}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-muted transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" /> ამობეჭდვა
                  </button>
                </div>
              </div>

              {/* Contract preview */}
              <div
                ref={previewRef}
                className="border border-border rounded-xl overflow-hidden bg-white"
                style={{ maxHeight: "480px", overflowY: "auto" }}
              >
                <div
                  dangerouslySetInnerHTML={{ __html: aiResult.contractHtml }}
                  className="contract-preview-content"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground block">
                  დამატებითი შენიშვნა ფერმერისთვის (სურვილისამებრ)
                </label>
                <textarea
                  value={sendNote}
                  onChange={(e) => setSendNote(e.target.value)}
                  placeholder="შენიშვნა ფერმერისთვის..."
                  className="w-full min-h-[60px] p-3 rounded-xl border border-border bg-muted/30 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              {/* AI disclaimer */}
              <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-200 rounded-xl">
                <AlertTriangle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <p className="text-xs text-blue-800">
                  ეს ხელშეკრულება შეიქმნა ხელოვნური ინტელექტის მიერ საქართველოს კანონმდებლობის
                  საფუძველზე. AgroLink პასუხს არ აგებს დოკუმენტის სრულ სამართლებრივ სისწორეზე.
                  <strong> სასურველია, გადახედოს პროფესიონალი იურისტი.</strong>
                </p>
              </div>
            </div>
          )}

          {/* ── Step: Sent ──────────────────────────────────── */}
          {step === "sent" && (
            <div className="space-y-6 py-4">
              <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <h3 className="text-xl font-bold mb-2">ხელშეკრულება გაიგზავნა!</h3>
                <p className="text-muted-foreground text-sm">
                  {farmerName ? `${farmerName}-ს` : "ფერმერს"} მოვაწოდეთ ხელშეკრულება განხილვისთვის.
                </p>
              </div>

              {/* Signing instructions */}
              <div className="bg-muted/30 border border-border rounded-xl p-4 space-y-3 text-sm">
                <p className="font-semibold text-base">ხელშეკრულების გამოყენება:</p>
                <div className="space-y-2 text-muted-foreground">
                  <div className="flex gap-2">
                    <span className="font-bold text-foreground">🖨️ ფიზიკურად:</span>
                    <span>ამობეჭდეთ ხელშეკრულება, ორივე მხარემ ხელი მოაწეროს და ბეჭედი დაადოს. ინახეთ ორი ეგზემპლარი.</span>
                  </div>
                  <div className="flex gap-2">
                    <span className="font-bold text-foreground">💻 ელექტრონულად:</span>
                    <span>გამოიყენეთ <strong>Signify</strong> (signify.ge) ან სხვა ელექტრონული ხელმოწერის პლატფორმა, რომელიც საქართველოს კანონმდებლობით აღიარებულია.</span>
                  </div>
                </div>
                <div className="flex items-start gap-2 mt-2 p-2 bg-amber-50 border border-amber-200 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-800">
                    <strong>გაფრთხილება:</strong> AgroLink არ აგებს პასუხს ხელშეკრულების
                    სამართლებრივ სისწორეზე — დოკუმენტი AI-ის მიერ შეიქმნა. შეიძლება იყოს
                    შეცდომები. სასურველია, პროფესიონალმა იურისტმა გადახედოს ხელმოწერამდე.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-border/60 shrink-0 flex gap-3 justify-between">
          {step === "input" && (
            <>
              <Button variant="outline" onClick={onClose}>გაუქმება</Button>
              <Button onClick={handleGenerate} disabled={naturalText.trim().length < 10}>
                <Loader2 className={`w-4 h-4 mr-2 ${naturalText.trim().length < 10 ? "opacity-0" : "hidden"}`} />
                AI-ს გენერაცია <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </>
          )}

          {step === "generating" && (
            <div className="flex-1 flex justify-center">
              <span className="text-sm text-muted-foreground">გთხოვთ დაიცადოთ...</span>
            </div>
          )}

          {step === "warnings" && (
            <>
              <Button variant="outline" onClick={() => setStep("input")}>
                <RotateCcw className="w-4 h-4 mr-1" /> შეცვლა
              </Button>
              <Button onClick={() => setStep("preview")} disabled={!warningsAcknowledged}>
                გაგრძელება <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </>
          )}

          {step === "preview" && (
            <>
              <Button variant="outline" onClick={() => setStep("input")}>
                <RotateCcw className="w-4 h-4 mr-1" /> ხელახლა
              </Button>
              <Button onClick={handleSend} disabled={isPending}>
                {isPending
                  ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />იგზავნება...</>
                  : <><Send className="w-4 h-4 mr-2" />{isRevision ? "განახლება" : "გაგზავნა ფერმერს"}</>
                }
              </Button>
            </>
          )}

          {step === "sent" && (
            <>
              <Button variant="outline" onClick={handlePrint}>
                <Printer className="w-4 h-4 mr-2" /> ამობეჭდვა
              </Button>
              <Button onClick={onClose}>
                <Download className="w-4 h-4 mr-2" /> დახურვა
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
