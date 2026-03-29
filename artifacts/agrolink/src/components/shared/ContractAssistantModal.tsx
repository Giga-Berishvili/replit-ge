import { useState } from "react";
import { Button } from "@/components/ui/design-system";
import {
  X, FileText, Send, ChevronRight, AlertTriangle,
  Loader2, Printer, RotateCcw, CheckCircle2,
  Scale, Calendar, ShieldAlert, ShieldCheck, Package,
  Truck, CreditCard, ChevronLeft, BookOpen, Eye,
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

type Step = "product" | "payment_delivery" | "legal" | "generating" | "warnings" | "preview" | "sent";

function buildApiUrl(path: string): string {
  return `${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`;
}

// ── UI primitives ────────────────────────────────────────────────────────────

function SectionHeader({ icon: Icon, title, color = "text-primary" }: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  color?: string;
}) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <Icon className={`w-4 h-4 ${color}`} />
      <h3 className="font-bold text-base">{title}</h3>
    </div>
  );
}

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
      {children}{required && <span className="text-red-500 ml-0.5 normal-case">*</span>}
    </label>
  );
}

function TextInput({ value, onChange, placeholder, type = "text", prefix }: {
  value: string; onChange: (v: string) => void; placeholder?: string;
  type?: string; prefix?: string;
}) {
  return (
    <div className="relative">
      {prefix && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">{prefix}</span>}
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        min={type === "number" ? "0" : undefined}
        step={type === "number" ? "0.01" : undefined}
        className={`w-full border border-border rounded-xl py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all ${prefix ? "pl-8 pr-4" : "px-4"}`}
      />
    </div>
  );
}

function SegmentedControl({ options, value, onChange }: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex rounded-xl border border-border overflow-hidden bg-muted/30">
      {options.map((opt, i) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`flex-1 py-2 text-xs font-medium transition-all ${
            i > 0 ? "border-l border-border" : ""
          } ${value === opt.value ? "bg-primary text-primary-foreground" : "hover:bg-muted/70"}`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function ChipGroup({ options, value, onChange }: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(opt => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
            value === opt.value
              ? "border-primary bg-primary/10 text-primary"
              : "border-border hover:border-primary/40 text-muted-foreground hover:text-foreground"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// ── Constants ────────────────────────────────────────────────────────────────

const QUICK_PRODUCTS = [
  "პომიდორი", "კიტრი", "კარტოფილი", "ყაბაყი",
  "ხახვი", "ყურძენი", "ვაშლი", "ყველი",
  "კვერცხი", "თაფლი", "ქათამი", "ლობიო",
];

const UNIT_OPTIONS = [
  { value: "კგ", label: "კგ" },
  { value: "ტ", label: "ტ" },
  { value: "ც", label: "ც" },
  { value: "ლ", label: "ლ" },
  { value: "ყუთი", label: "ყუთი" },
  { value: "ტომარა", label: "ტომ." },
];

const PAYMENT_METHOD_OPTIONS = [
  { value: "საბანკო გადარიცხვა", label: "საბ. გადარ." },
  { value: "ნაღდი ანგარიშსწ.", label: "ნაღდი" },
];

const PAYMENT_TIMING_OPTIONS = [
  { value: "მიწოდებისთანავე", label: "მიწ-ვე" },
  { value: "3 სამ. დღე", label: "3 დღე" },
  { value: "7 სამ. დღე", label: "7 დღე" },
  { value: "14 სამ. დღე", label: "14 დღე" },
  { value: "30 კალ. დღე", label: "30 დღე" },
];

const DELIVERY_SCHEDULE_OPTIONS = [
  { value: "ყოველდღიურად", label: "ყოვ. დღე" },
  { value: "კვირაში ერთხელ", label: "კვ. 1×" },
  { value: "კვირაში 2-ჯერ", label: "კვ. 2×" },
  { value: "ყოველ 2 კვირაში", label: "2 კვ." },
  { value: "ყოველ თვეში", label: "თვ. 1×" },
  { value: "ერთჯერადი", label: "ერთჯ." },
];

const DURATION_OPTIONS = [
  { value: "1 თვე", label: "1 თვე" },
  { value: "3 თვე", label: "3 თვე" },
  { value: "6 თვე", label: "6 თვე" },
  { value: "1 წელი", label: "1 წ." },
  { value: "2 წელი", label: "2 წ." },
];

const NOTICE_OPTIONS = [
  { value: "7 კალ. დღე", label: "7 დღე" },
  { value: "14 კალ. დღე", label: "14 დღე" },
  { value: "30 კალ. დღე", label: "30 დღე" },
  { value: "60 კალ. დღე", label: "60 დღე" },
];

interface LiabilityTemplate { id: string; label: string; tag: string; description: string; legalBasis: string; text: string; severity: "light" | "moderate" | "strict"; }

const SELLER_TEMPLATES: LiabilityTemplate[] = [
  { id: "seller_warning", label: "გაფრთხილება → 5%", tag: "რბ.", severity: "light", description: "1. გაფრთხ. → 2. 5% → 3. შეწყვ.", legalBasis: "353, 405", text: "1-ლი დარ: გაფრთხ. | 2-ე: 5% ჯარ. | 3-ე: შეწყვ. (სამოქ. 405)" },
  { id: "seller_standard", label: "0.1%/დღე · 10% მაქს.", tag: "სტდ.", severity: "moderate", description: "0.1% ყ. დღეზე · 10 დ. = შეწყვ.", legalBasis: "353, 405", text: "ყ. ვადაგ. დღე: 0.1%. მაქს. 10%. 10 დ. ზ. = ცალ. შეწყვ. (353, 405)" },
  { id: "seller_strict", label: "0.2%/დღე + 15% + ხარჯი", tag: "მძ.", severity: "strict", description: "0.2% + ალტ. მომწ. ხარჯი", legalBasis: "346, 353", text: "0.2%/დ. + 5-დ-ზე: ალტ. მომწ. + 15% ჯარ. (346, 353)" },
  { id: "seller_fixed", label: "10% ყ. ჩაშლილ პარ.", tag: "ფქს.", severity: "moderate", description: "3 ჩაშლა = შეწყვ.", legalBasis: "353", text: "ყ. ჩაშლ. პარ: 10% ფიქს. | 3 ჩაშლა = შეწყვ. (353)" },
];

const BUYER_TEMPLATES: LiabilityTemplate[] = [
  { id: "buyer_warning", label: "გაფრთხ. → 5% → შეჩ.", tag: "რბ.", severity: "light", description: "3-ეტაპიანი სანქ. სისტ.", legalBasis: "353", text: "1-ლი: 5-დ. ვ. | 2-ე: 5% | 3-ე: შეჩ.+შეწყვ. (353)" },
  { id: "buyer_standard", label: "0.1%/დღე · 15→შეჩ. · 30→შეწყ.", tag: "სტდ.", severity: "moderate", description: "15 დ. = შეჩ. · 30 = შეწყ.", legalBasis: "353, 405", text: "0.1%/დ. | 15-დ: შეჩ. | 30-დ: შეწყვ. (353, 405)" },
  { id: "buyer_strict", label: "0.2%/დღე + 20% + სასამ.", tag: "მძ.", severity: "strict", description: "10-დ: შეჩ.+5დ.ვ. → შეწყვ.+20%", legalBasis: "346, 353", text: "0.2%+რეფ.გ. | 10-დ: 5-დ.ვ. → შეწყვ.+20% (346, 353)" },
  { id: "buyer_advance", label: "30% ავანსი 3 დ-ით ადრე", tag: "ავ.", severity: "moderate", description: "ავ. გარ. = გადავადება", legalBasis: "477", text: "3-დ. ადრ: 30% ავ. | ვადაგ: 0.1%/დ. | 7-დ: შეწყვ. (477)" },
];

const SEV_BORDER = { light: "border-emerald-300 bg-emerald-50", moderate: "border-amber-300 bg-amber-50", strict: "border-red-300 bg-red-50" };
const SEV_TAG = { light: "bg-emerald-100 text-emerald-800", moderate: "bg-amber-100 text-amber-800", strict: "bg-red-100 text-red-800" };

// ── Main component ───────────────────────────────────────────────────────────

export default function ContractAssistantModal({
  conversationId, listingId, farmerName, listingName, existingContractId, onClose, onContractCreated,
}: Props) {
  const isRevision = !!existingContractId;
  const { user } = useAuth();
  const [step, setStep] = useState<Step>("product");
  const [sendNote, setSendNote] = useState("");
  const [aiResult, setAiResult] = useState<AiResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warningsAcknowledged, setWarningsAcknowledged] = useState(false);
  const [previewMode, setPreviewMode] = useState<"full" | "simplified">("full");
  const [simplifiedText, setSimplifiedText] = useState<string | null>(null);
  const [simplifying, setSimplifying] = useState(false);
  const queryClient = useQueryClient();
  const createContract = useCreateContract();
  const reviseContract = useReviseContract();

  // Step 1
  const [productName, setProductName] = useState(listingName || "");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("კგ");
  const [pricePerUnit, setPricePerUnit] = useState("");
  const [specialConditions, setSpecialConditions] = useState("");

  // Step 2
  const [paymentMethod, setPaymentMethod] = useState("საბანკო გადარიცხვა");
  const [paymentTiming, setPaymentTiming] = useState("7 სამ. დღე");
  const [deliveryLocation, setDeliveryLocation] = useState("");
  const [deliverySchedule, setDeliverySchedule] = useState("კვირაში ერთხელ");

  // Step 3
  const [contractDuration, setContractDuration] = useState("3 თვე");
  const [noticePeriod, setNoticePeriod] = useState("30 კალ. დღე");
  const [sellerLiabilityId, setSellerLiabilityId] = useState("seller_standard");
  const [buyerLiabilityId, setBuyerLiabilityId] = useState("buyer_standard");

  const sellerTpl = SELLER_TEMPLATES.find(t => t.id === sellerLiabilityId)!;
  const buyerTpl = BUYER_TEMPLATES.find(t => t.id === buyerLiabilityId)!;

  const totalPrice = (() => {
    const q = parseFloat(quantity), p = parseFloat(pricePerUnit);
    return (!isNaN(q) && !isNaN(p) && q > 0 && p > 0)
      ? (q * p).toLocaleString("ka-GE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : null;
  })();

  const step1Valid = productName.trim() && quantity.trim() && pricePerUnit.trim();
  const step2Valid = deliveryLocation.trim().length > 0;

  const buildPrompt = () => [
    `პროდ: ${productName} · ${quantity} ${unit} · ${pricePerUnit} ₾/${unit}${totalPrice ? ` · ჯ: ${totalPrice} ₾` : ""}`,
    `გადახდა: ${paymentMethod}, ${paymentTiming} მიწ-დან`,
    `მიწ: ${deliveryLocation} · ${deliverySchedule}`,
    specialConditions ? `პირ: ${specialConditions}` : "",
    `ვადა: ${contractDuration} · შეტ: ${noticePeriod}`,
    `ფერმ. პასუხ: ${sellerTpl.text}`,
    `მყიდ. პასუხ: ${buyerTpl.text}`,
  ].filter(Boolean).join("\n");

  const handleGenerate = async () => {
    setError(null);
    setStep("generating");
    try {
      const res = await fetch(buildApiUrl("/api/contracts/ai-generate"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          naturalText: buildPrompt(),
          buyerName: user?.name || user?.login || "მყიდველი",
          sellerName: farmerName || "გამყიდველი",
          listingName: productName || listingName,
          city: "თბილისი",
          contractDuration,
          noticePeriod,
          sellerLiabilityTemplate: sellerTpl.text,
          buyerLiabilityTemplate: buyerTpl.text,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "სერვერის შეცდომა" }));
        throw new Error(err.error || "კონტრაქტის გენერაცია ვერ მოხერხდა");
      }
      const data: AiResult = await res.json();
      setAiResult(data);
      setStep(data.legalWarnings.length > 0 ? "warnings" : "preview");
    } catch (e) {
      setError(e instanceof Error ? e.message : "გაუთვალისწინებელი შეცდომა");
      setStep("legal");
    }
  };

  const handleSimplify = async () => {
    if (previewMode === "simplified") { setPreviewMode("full"); return; }
    setPreviewMode("simplified");
    if (simplifiedText) return;
    setSimplifying(true);
    try {
      const res = await fetch(buildApiUrl("/api/contracts/ai-simplify"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ contractHtml: aiResult?.contractHtml, extractedParams: aiResult?.extractedParams }),
      });
      const data = await res.json();
      setSimplifiedText(data.simplifiedText || "ვერ მოხერხდა.");
    } catch { setSimplifiedText("სერვისი დროებით მიუწვდომელია."); }
    finally { setSimplifying(false); }
  };

  const handlePrintPdf = () => {
    if (!aiResult) return;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html lang="ka"><head><meta charset="UTF-8"><title>კონტრაქტი №${aiResult.contractNumber}</title></head><body>${aiResult.contractHtml}<script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script></body></html>`);
    win.document.close();
  };

  const handleSend = () => {
    if (!aiResult) return;
    const payload = {
      naturalLanguageRequest: [buildPrompt(), sendNote && `შენიშვნა: ${sendNote}`].filter(Boolean).join("\n"),
      productName: productName || aiResult.extractedParams.productName || undefined,
      quantity: quantity || aiResult.extractedParams.quantity || undefined,
      unit: unit || aiResult.extractedParams.unit || undefined,
      pricePerUnit: pricePerUnit || aiResult.extractedParams.pricePerUnit || undefined,
      deliverySchedule: deliverySchedule || aiResult.extractedParams.deliverySchedule || undefined,
      deliveryLocation: deliveryLocation || aiResult.extractedParams.deliveryLocation || undefined,
      paymentTerms: `${paymentMethod}, ${paymentTiming}`,
      draftGeorgian: aiResult.contractHtml || undefined,
    };
    const onSuccess = (id: string) => {
      queryClient.invalidateQueries({ queryKey: getListContractsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      onContractCreated?.(id);
      setStep("sent");
    };
    if (isRevision && existingContractId) {
      reviseContract.mutate({ contractId: existingContractId, data: payload }, { onSuccess: () => onSuccess(existingContractId) });
    } else {
      createContract.mutate({ data: { conversationId, listingId: listingId || undefined, ...payload } }, { onSuccess: (d) => onSuccess(d.id) });
    }
  };

  const isPending = isRevision ? reviseContract.isPending : createContract.isPending;

  const STEPS: Step[] = ["product", "payment_delivery", "legal", "generating", "preview"];
  const STEP_LABELS = ["პროდუქტი", "გადახდა", "პირობები", "გენ-ცია", "გაგ-ვნა"];
  const progressIdx = STEPS.indexOf(step === "warnings" ? "preview" : step);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-background rounded-t-3xl sm:rounded-3xl w-full sm:max-w-2xl max-h-[95vh] flex flex-col shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-xl text-primary">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base leading-tight">
                {isRevision ? "კონტრაქტის კორექტირება" : "ხელშეკრულების შექმნა"}
              </h2>
              {(farmerName || listingName) && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {farmerName}{listingName ? ` · ${listingName}` : ""}
                </p>
              )}
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-full transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress */}
        {step !== "sent" && (
          <div className="px-5 pt-3 pb-1 shrink-0">
            <div className="flex gap-1">
              {STEPS.map((_, i) => (
                <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${progressIdx >= i ? "bg-primary" : "bg-muted"}`} />
              ))}
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
              {STEP_LABELS.map((l, i) => (
                <span key={i} className={progressIdx === i ? "text-primary font-semibold" : ""}>{l}</span>
              ))}
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">

          {/* ── Step 1: Product ─────────────────────────────────── */}
          {step === "product" && (
            <div className="space-y-4">
              <SectionHeader icon={Package} title="პროდუქტი და ფასი" />

              <div>
                <FieldLabel required>პროდუქტი</FieldLabel>
                <TextInput value={productName} onChange={setProductName} placeholder="მაგ: პომიდორი, კიტრი, ყველი..." />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {QUICK_PRODUCTS.map(p => (
                    <button key={p} type="button" onClick={() => setProductName(p)}
                      className={`px-2.5 py-1 rounded-lg text-xs border transition-all ${
                        productName === p ? "border-primary bg-primary/10 text-primary font-medium" : "border-border text-muted-foreground hover:border-primary/40"
                      }`}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel required>რაოდენობა</FieldLabel>
                  <TextInput type="number" value={quantity} onChange={setQuantity} placeholder="500" />
                </div>
                <div>
                  <FieldLabel>ერთეული</FieldLabel>
                  <ChipGroup options={UNIT_OPTIONS} value={unit} onChange={setUnit} />
                </div>
              </div>

              <div>
                <FieldLabel required>ფასი ერთ. (₾)</FieldLabel>
                <TextInput type="number" value={pricePerUnit} onChange={setPricePerUnit} placeholder="2.50" prefix="₾" />
                {totalPrice && (
                  <div className="mt-2 px-3 py-2 bg-primary/5 border border-primary/15 rounded-lg text-sm flex items-center gap-2">
                    <span className="text-muted-foreground text-xs">ჯამი:</span>
                    <strong className="text-primary">{totalPrice} ₾</strong>
                    <span className="text-muted-foreground text-xs">({quantity} {unit} × {pricePerUnit} ₾)</span>
                  </div>
                )}
              </div>

              <div>
                <FieldLabel>დამატებითი მოთხოვნები</FieldLabel>
                <textarea
                  value={specialConditions}
                  onChange={e => setSpecialConditions(e.target.value)}
                  placeholder="მაგ: შეფუთვა, სერტ-ტები, ტემპ. პირობები..."
                  className="w-full min-h-[64px] px-4 py-2.5 rounded-xl border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                />
              </div>
            </div>
          )}

          {/* ── Step 2: Payment & Delivery ──────────────────────── */}
          {step === "payment_delivery" && (
            <div className="space-y-5">
              <SectionHeader icon={CreditCard} title="გადახდა" />

              <div>
                <FieldLabel>მეთოდი</FieldLabel>
                <SegmentedControl options={PAYMENT_METHOD_OPTIONS} value={paymentMethod} onChange={setPaymentMethod} />
              </div>

              <div>
                <FieldLabel>გადახდის ვადა (მიწოდებიდან)</FieldLabel>
                <ChipGroup options={PAYMENT_TIMING_OPTIONS} value={paymentTiming} onChange={setPaymentTiming} />
              </div>

              <div className="border-t border-border/50 pt-4">
                <SectionHeader icon={Truck} title="მიწოდება" />

                <div className="space-y-4">
                  <div>
                    <FieldLabel required>მიწოდების მისამართი</FieldLabel>
                    <TextInput value={deliveryLocation} onChange={setDeliveryLocation} placeholder="მაგ: თბილისი, ვარკეთილი, ბოტ-ლო ბაზარი" />
                  </div>

                  <div>
                    <FieldLabel>განრიგი</FieldLabel>
                    <ChipGroup options={DELIVERY_SCHEDULE_OPTIONS} value={deliverySchedule} onChange={setDeliverySchedule} />
                  </div>
                </div>
              </div>

              {!step2Valid && (
                <p className="text-xs text-amber-600 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> მიუთითეთ მიწოდების მისამართი
                </p>
              )}
            </div>
          )}

          {/* ── Step 3: Legal ───────────────────────────────────── */}
          {step === "legal" && (
            <div className="space-y-5">

              {/* Duration + Notice in 2 cols */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <FieldLabel>ხელშ. ვადა</FieldLabel>
                  <ChipGroup options={DURATION_OPTIONS} value={contractDuration} onChange={setContractDuration} />
                </div>
                <div>
                  <FieldLabel>შეტყობინება</FieldLabel>
                  <ChipGroup options={NOTICE_OPTIONS} value={noticePeriod} onChange={setNoticePeriod} />
                </div>
              </div>

              {/* Seller liability */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  <h3 className="font-semibold text-sm">ფერმ. პასუხ. (მიწ. დარღვ.)</h3>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {SELLER_TEMPLATES.map(t => (
                    <button key={t.id} type="button" onClick={() => setSellerLiabilityId(t.id)}
                      className={`p-3 rounded-xl border-2 text-left transition-all ${
                        sellerLiabilityId === t.id ? SEV_BORDER[t.severity] : "border-border hover:border-primary/30"
                      }`}>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${SEV_TAG[t.severity]}`}>{t.tag}</span>
                        {sellerLiabilityId === t.id && <CheckCircle2 className="w-3.5 h-3.5 text-primary ml-auto shrink-0" />}
                      </div>
                      <p className="font-semibold text-xs leading-tight mb-0.5">{t.label}</p>
                      <p className="text-[10px] text-muted-foreground">{t.legalBasis}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Buyer liability */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-4 h-4 text-blue-500" />
                  <h3 className="font-semibold text-sm">მყიდ. პასუხ. (გადახ. დარღვ.)</h3>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {BUYER_TEMPLATES.map(t => (
                    <button key={t.id} type="button" onClick={() => setBuyerLiabilityId(t.id)}
                      className={`p-3 rounded-xl border-2 text-left transition-all ${
                        buyerLiabilityId === t.id ? SEV_BORDER[t.severity] : "border-border hover:border-primary/30"
                      }`}>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${SEV_TAG[t.severity]}`}>{t.tag}</span>
                        {buyerLiabilityId === t.id && <CheckCircle2 className="w-3.5 h-3.5 text-primary ml-auto shrink-0" />}
                      </div>
                      <p className="font-semibold text-xs leading-tight mb-0.5">{t.label}</p>
                      <p className="text-[10px] text-muted-foreground">{t.legalBasis}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Summary card */}
              <div className="bg-muted/40 rounded-xl p-3.5 border border-border/50 space-y-1.5 text-xs">
                <p className="font-semibold text-[10px] uppercase tracking-wide text-muted-foreground mb-2">შეჯამება</p>
                <div className="flex gap-2"><Package className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" /><span><strong>{productName}</strong> {quantity} {unit} × {pricePerUnit} ₾{totalPrice ? ` = ${totalPrice} ₾` : ""}</span></div>
                <div className="flex gap-2"><Truck className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" /><span>{deliveryLocation} · {deliverySchedule}</span></div>
                <div className="flex gap-2"><CreditCard className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" /><span>{paymentMethod} · {paymentTiming}</span></div>
                <div className="flex gap-2"><Calendar className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" /><span>{contractDuration} · შეტ: {noticePeriod}</span></div>
              </div>

              {error && (
                <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><p>{error}</p>
                </div>
              )}
            </div>
          )}

          {/* ── Generating ───────────────────────────────────────── */}
          {step === "generating" && (
            <div className="flex flex-col items-center justify-center py-12 gap-4">
              <div className="relative">
                <div className="p-4 bg-primary/10 rounded-full">
                  <Scale className="w-10 h-10 text-primary" />
                </div>
                <div className="absolute -inset-1 border-2 border-primary/20 rounded-full animate-ping" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-lg">AI ამზადებს ხელშეკრულებას...</p>
                <p className="text-sm text-muted-foreground mt-1">საქართველოს სამოქ. კოდ. საფუძ-ზე</p>
              </div>
              <div className="text-xs text-muted-foreground space-y-1 text-center mt-1">
                <p>• პარამეტრების ანალიზი</p>
                <p>• სამართლებრ. მუხლების ჩართვა</p>
                <p>• A4 HTML დოკუმენტის შექმნა</p>
              </div>
            </div>
          )}

          {/* ── Warnings ─────────────────────────────────────────── */}
          {step === "warnings" && aiResult && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-amber-700">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="font-semibold">სამართლებრივი გაფრთხილება</h3>
              </div>
              <div className="space-y-2">
                {aiResult.legalWarnings.map((w, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-900">{w}</p>
                  </div>
                ))}
              </div>
              <label className="flex items-center gap-3 cursor-pointer p-3 bg-muted/30 rounded-xl border border-border hover:bg-muted/50 transition-colors">
                <input type="checkbox" checked={warningsAcknowledged} onChange={e => setWarningsAcknowledged(e.target.checked)} className="w-4 h-4 rounded" />
                <span className="text-sm">გავეცანი — გავაგრძელებ</span>
              </label>
            </div>
          )}

          {/* ── Preview ──────────────────────────────────────────── */}
          {step === "preview" && aiResult && (
            <div className="space-y-4">
              {/* Preview header with toggle buttons */}
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <p className="font-semibold text-sm">ხელშ. №{aiResult.contractNumber}</p>
                  <p className="text-xs text-muted-foreground">{aiResult.contractDate}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSimplify}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border font-medium transition-colors ${
                      previewMode === "simplified"
                        ? "bg-blue-600 text-white border-blue-600"
                        : "border-border hover:bg-muted text-muted-foreground"
                    }`}
                    disabled={simplifying}
                  >
                    {simplifying
                      ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> იანალ...</>
                      : <><BookOpen className="w-3.5 h-3.5" /> გამარტივებული</>}
                  </button>
                  <button
                    onClick={() => setPreviewMode("full")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border font-medium transition-colors ${
                      previewMode === "full"
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border hover:bg-muted text-muted-foreground"
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" /> სრული
                  </button>
                  <button onClick={handlePrintPdf} className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-border hover:bg-muted text-muted-foreground transition-colors">
                    <Printer className="w-3.5 h-3.5" /> PDF
                  </button>
                </div>
              </div>

              {/* Contract display */}
              {previewMode === "simplified" ? (
                <div className="border border-blue-100 rounded-xl bg-blue-50 p-4">
                  <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-3">
                    AI-ს განმარტება — გასაგებ ქართულად
                  </p>
                  {simplifying ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                      <Loader2 className="w-4 h-4 animate-spin text-primary" /> AI ხსნის ხელშეკრ. შინაარსს...
                    </div>
                  ) : (
                    <div className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                      {simplifiedText || "..."}
                    </div>
                  )}
                </div>
              ) : (
                <div className="border border-border rounded-xl overflow-hidden bg-white" style={{ maxHeight: "400px", overflowY: "auto" }}>
                  <div dangerouslySetInnerHTML={{ __html: aiResult.contractHtml }} />
                </div>
              )}

              {/* Note */}
              <div>
                <FieldLabel>შენიშვნა ფერმერისთვის (სურვ.)</FieldLabel>
                <textarea
                  value={sendNote}
                  onChange={e => setSendNote(e.target.value)}
                  placeholder="შენიშვნა..."
                  className="w-full min-h-[52px] px-4 py-2.5 rounded-xl border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-800">AI-ის მიერ შექმნილი. <strong>სასურ. გადახ. იურისტმა.</strong></p>
              </div>
            </div>
          )}

          {/* ── Sent ─────────────────────────────────────────────── */}
          {step === "sent" && (
            <div className="space-y-5 py-4">
              <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <h3 className="text-xl font-bold mb-1">ხელშეკრულება გაიგზავნა!</h3>
                <p className="text-sm text-muted-foreground">
                  {farmerName ? `${farmerName}-ს` : "ფერმერს"} მოვაწოდეთ განხილვისთვის.
                </p>
              </div>
              <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-2 text-sm">
                <p className="font-semibold mb-1">ხელმოწერა:</p>
                <p className="text-muted-foreground"><strong className="text-foreground">ფიზ.:</strong> ამობეჭდეთ → ხელი → ბეჭედი → 2 ეგზ.</p>
                <p className="text-muted-foreground"><strong className="text-foreground">ელ.:</strong> <strong>Signify</strong> (signify.ge) — კანონაღ. ელ. ხელმ.</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-border/60 shrink-0 flex gap-3 justify-between">
          {step === "product" && (
            <>
              <Button variant="outline" onClick={onClose}>გაუქმ.</Button>
              <Button onClick={() => setStep("payment_delivery")} disabled={!step1Valid}>
                შემდეგი <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </>
          )}
          {step === "payment_delivery" && (
            <>
              <Button variant="outline" onClick={() => setStep("product")}><ChevronLeft className="w-4 h-4 mr-1" /> უკ.</Button>
              <Button onClick={() => setStep("legal")} disabled={!step2Valid}>
                შემდ. <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </>
          )}
          {step === "legal" && (
            <>
              <Button variant="outline" onClick={() => setStep("payment_delivery")}><ChevronLeft className="w-4 h-4 mr-1" /> უკ.</Button>
              <Button onClick={handleGenerate}>
                <Scale className="w-4 h-4 mr-2" /> AI — გენერაცია
              </Button>
            </>
          )}
          {step === "generating" && (
            <div className="flex-1 flex justify-center items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" /> გთხოვთ დაიცადოთ...
            </div>
          )}
          {step === "warnings" && (
            <>
              <Button variant="outline" onClick={() => setStep("legal")}><RotateCcw className="w-4 h-4 mr-1" /> შეც.</Button>
              <Button onClick={() => setStep("preview")} disabled={!warningsAcknowledged}>
                გაგრძ. <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </>
          )}
          {step === "preview" && (
            <>
              <Button variant="outline" onClick={() => setStep("legal")}><RotateCcw className="w-4 h-4 mr-1" /> ხელახ.</Button>
              <Button onClick={handleSend} disabled={isPending}>
                {isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />იგ...</> : <><Send className="w-4 h-4 mr-2" />{isRevision ? "განახ." : "გაგ. ფ-ს"}</>}
              </Button>
            </>
          )}
          {step === "sent" && (
            <>
              <Button variant="outline" onClick={handlePrintPdf}><Printer className="w-4 h-4 mr-2" /> PDF</Button>
              <Button onClick={onClose}>დახ.</Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
