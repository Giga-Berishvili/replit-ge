import { useState, useRef } from "react";
import { Button } from "@/components/ui/design-system";
import {
  X, FileText, Send, ChevronRight, AlertTriangle,
  Loader2, Download, Printer, RotateCcw, CheckCircle2,
  Scale, Clock, Calendar, ShieldAlert, ShieldCheck, Package,
  Truck, CreditCard, ChevronLeft,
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
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  return `${base}${path}`;
}

// ── Chip helpers ────────────────────────────────────────────────────────────

function Chips({ options, value, onChange, className }: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap gap-2 ${className ?? ""}`}>
      {options.map(opt => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`px-3 py-1.5 rounded-xl border text-sm font-medium transition-all ${
            value === opt.value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border hover:border-primary/40 hover:bg-muted/50"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// ── Constants ───────────────────────────────────────────────────────────────

const COMMON_PRODUCTS = [
  "პომიდორი", "კიტრი", "კარტოფილი", "ბადრიჯანი", "წიწაკა",
  "ყაბაყი", "სიმინდი", "კომბოსტო", "სტაფილო", "ჭარხალი",
  "ოხრახუში", "ისპანახი", "ლობიო", "ხახვი", "ნიახური",
  "ყურძენი", "ვაშლი", "მსხალი", "ატამი", "ალუბალი",
  "კაკალი", "თაფლი", "ყველი", "კარაქი", "რძე",
  "ქათამი", "ღორის ხორცი", "საქონლის ხორცი", "კვერცხი",
];

const UNIT_OPTIONS = [
  { value: "კგ", label: "კგ" },
  { value: "ტ", label: "ტ (ტონა)" },
  { value: "ც", label: "ც (ცალი)" },
  { value: "ლ", label: "ლ (ლიტრი)" },
  { value: "ყუთი", label: "ყუთი" },
  { value: "ტომარა", label: "ტომარა" },
  { value: "კონტ.", label: "კონტ." },
];

const QUALITY_OPTIONS = [
  { value: "სტანდარტული", label: "სტანდარტული" },
  { value: "პრემიუმ", label: "🌟 პრემიუმ" },
  { value: "ეკო/ორგანული", label: "🌿 ეკო/ორგ." },
  { value: "GLOBALG.A.P.", label: "GLOBALG.A.P." },
];

const PAYMENT_METHOD_OPTIONS = [
  { value: "საბანკო გადარიცხვა", label: "🏦 საბანკო გადარ." },
  { value: "ნაღდი ანგარიშსწ.", label: "💵 ნაღდი" },
];

const PAYMENT_TIMING_OPTIONS = [
  { value: "მიწოდებისთანავე", label: "მიწ-ვე" },
  { value: "3 სამ. დღე", label: "3 დღე" },
  { value: "7 სამ. დღე", label: "7 დღე" },
  { value: "14 სამ. დღე", label: "14 დღე" },
  { value: "30 კალ. დღე", label: "30 დღე" },
];

const DELIVERY_SCHEDULE_OPTIONS = [
  { value: "კვირაში ერთხელ", label: "კვირ. 1-ჯ." },
  { value: "კვირაში 2-ჯერ", label: "კვირ. 2-ჯ." },
  { value: "ყოველ 2 კვირაში", label: "2 კვირ." },
  { value: "ყოველ თვეში ერთხელ", label: "თვეში 1-ჯ." },
  { value: "ყოველდღიურად", label: "ყოვ. დღე" },
  { value: "ერთჯერადი", label: "ერთჯ." },
];

const DURATION_OPTIONS = [
  { value: "1_month", label: "1 თვე" },
  { value: "3_months", label: "3 თვე" },
  { value: "6_months", label: "6 თვე" },
  { value: "1_year", label: "1 წელი" },
  { value: "2_years", label: "2 წელი" },
  { value: "custom", label: "სხვა..." },
];

const NOTICE_OPTIONS = [
  { value: "7", label: "7 დღე" },
  { value: "14", label: "14 დღე" },
  { value: "30", label: "30 დღე" },
  { value: "60", label: "60 დღე" },
  { value: "90", label: "90 დღე" },
];

interface LiabilityTemplate {
  id: string;
  label: string;
  tag: string;
  description: string;
  legalBasis: string;
  text: string;
  severity: "light" | "moderate" | "strict";
}

const SELLER_LIABILITY_TEMPLATES: LiabilityTemplate[] = [
  {
    id: "seller_warning",
    label: "გაფრთხილების სისტემა",
    tag: "რბილი",
    severity: "light",
    description: "გაფრთხილება → 5% → შეწყვეტა",
    legalBasis: "სამოქ. კოდ. 353, 405",
    text: "გამყიდველის მიერ ვალდებულების დარღვევის შემთხვევაში: (1) პირველი დარღვევა — 5 სამ. დღის ვადაში წერილობითი გაფრთხილება; (2) მეორე — პარტიის ღირებულების 5% პირგასამტეხლო; (3) მესამე — ხელშეკრულების ცალმხრივი შეწყვეტა (სამოქ. კოდ. 405).",
  },
  {
    id: "seller_standard",
    label: "სტანდარტული ჯარიმა",
    tag: "სტანდარტი",
    severity: "moderate",
    description: "0.1%/დღე · მაქს. 10% · 10 დღე = შეწყვეტა",
    legalBasis: "სამოქ. კოდ. 353, 405",
    text: "მიწოდების ვადის გადაჭარბებისას: ყოველ ვადაგადაცილებულ კალ. დღეზე — პარტიის ღირებულების 0.1% პირგასამტეხლო. მაქს. ჯამური ჯარიმა — კონტრაქტის სრული ღირებულების 10%. ზედიზედ 10 სამ. დღის შემდეგ — მყიდველის ცალმხრივი შეწყვეტის უფლება (სამოქ. კოდ. 405, 353).",
  },
  {
    id: "seller_strict",
    label: "გამკაცრებული",
    tag: "მძიმე",
    severity: "strict",
    description: "0.2%/დღე + ალტ. მომწოდ. ხარჯი + 15% ჯარიმა",
    legalBasis: "სამოქ. კოდ. 346, 353",
    text: "ვალდებულების დარღვევისას: (ა) 0.2% ყოველ ვადაგადაცილ. დღეზე; (ბ) 5-დღ. დაგვიანებისას — მყიდველი ყიდულობს ანალოგიურ საქონელს მე-3 პირისგან, ხარჯი გამყიდველს ეკისრება (სამოქ. კოდ. 346); (გ) 15% ერთჯ. ჯარიმა.",
  },
  {
    id: "seller_fixed",
    label: "ფიქსირებული ჯარიმა",
    tag: "ფიქს.",
    severity: "moderate",
    description: "10% ყოველ ჩაშლილ პარტიაზე · 3-ჯ. = შეწყვეტა",
    legalBasis: "სამოქ. კოდ. 353",
    text: "ყოველ ჩაშლილ/50%-ზე შემცირებულ მიწოდებაზე — ამ პარტიის ღირებულების 10% ფიქს. ჯარიმა. სამი ასეთი შემთხვევა — ხელშეკრულების შეწყვეტა დამატ. კომპ-ის გარეშე (სამოქ. კოდ. 353).",
  },
];

const BUYER_LIABILITY_TEMPLATES: LiabilityTemplate[] = [
  {
    id: "buyer_warning",
    label: "გაფრთხილების სისტემა",
    tag: "რბილი",
    severity: "light",
    description: "გაფრთხილება → 5% → შეწყვეტა",
    legalBasis: "სამოქ. კოდ. 353",
    text: "გადახდის ვადის გადაჭარბებისას: (1) პირველი შემთხვ. — 5 სამ. დღეში წერ. მოთხოვნა; (2) მეორე — ვადაგ. თანხის 5% ჯარიმა; (3) მესამე — მიწოდ. შეჩერება + ხელშეკ. შეწყვეტა. ყოველ ვადაგ. დღეზე — 0.05% (სამოქ. კოდ. 353).",
  },
  {
    id: "buyer_standard",
    label: "სტანდარტული ჯარიმა",
    tag: "სტანდარტი",
    severity: "moderate",
    description: "0.1%/დღე · 15 დღე = მიწოდ. შეჩ. · 30 დღე = შეწყვ.",
    legalBasis: "სამოქ. კოდ. 353, 405",
    text: "გადახდის ვადის გადაჭარბებისას: ყოველ ვადაგ. კალ. დღეზე — 0.1% პირგასამტეხლო. 15 კალ. დღის შემდეგ — გამყიდ. ჩერებს მიწოდ. სრულ გადახდამდე. 30 დღის შემდეგ — ხელშეკ. ცალ. შეწყვეტა (სამოქ. კოდ. 405, 353).",
  },
  {
    id: "buyer_strict",
    label: "გამკაცრებული",
    tag: "მძიმე",
    severity: "strict",
    description: "0.2%/დღე + სასამ. + 20% ჯარიმა",
    legalBasis: "სამოქ. კოდ. 346, 353",
    text: "გადახდ. ვადის გადაჭ-სას: (ა) 0.2% + ეროვ. ბანკის რეფ. განაკ.; (ბ) 10 დღეზე — მიწ. შეჩ. + სრული გადახდის 5-დღ. ვადა; (გ) ვადის გასვლის შემდეგ — შეწყვ. + ვადაგ. თანხის 20% ჯარიმა; (დ) სასამ. ხარჯები მყიდველს ეკისრება (სამოქ. კოდ. 346, 353).",
  },
  {
    id: "buyer_advance",
    label: "წინასწარი გადახდა",
    tag: "ავანსი",
    severity: "moderate",
    description: "30% ავანსი მიწოდებამდე 3 დღით ადრე",
    legalBasis: "სამოქ. კოდ. 477",
    text: "მყიდველი ვალდ. ყოველ მიწ-მდე 3 სამ. დღით ადრე გადაიხადოს 30% ავანსი. ავანსის გარეშე — გამყ. გადააადგ. მიწ. ავანსის დაგ-სათვის: 0.1%/დღე. 7-დღ. დაგ. — ხელშ. შეწყვ. საფუძ. (სამოქ. კოდ. 477).",
  },
];

const SEVERITY_COLORS = {
  light: "border-green-300 bg-green-50 dark:bg-green-950/30 dark:border-green-800",
  moderate: "border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800",
  strict: "border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-800",
};
const SEVERITY_TAG = {
  light: "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300",
  moderate: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
  strict: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300",
};

// ── Input helpers ───────────────────────────────────────────────────────────

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="block text-sm font-semibold mb-1.5 text-foreground">
      {children}{required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  );
}

function FieldHint({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-muted-foreground mt-1">{children}</p>;
}

function Input({ value, onChange, placeholder, type = "text", min, step }: {
  value: string; onChange: (v: string) => void; placeholder?: string;
  type?: string; min?: string; step?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      min={min}
      step={step}
      className="w-full border border-border rounded-xl px-4 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all"
    />
  );
}

// ── Main component ──────────────────────────────────────────────────────────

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
  const previewRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const createContract = useCreateContract();
  const reviseContract = useReviseContract();

  // ── Step 1: Product ──
  const [productName, setProductName] = useState(listingName || "");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("კგ");
  const [quality, setQuality] = useState("სტანდარტული");
  const [pricePerUnit, setPricePerUnit] = useState("");
  const [specialConditions, setSpecialConditions] = useState("");

  // ── Step 2: Payment & Delivery ──
  const [paymentMethod, setPaymentMethod] = useState("საბანკო გადარიცხვა");
  const [paymentTiming, setPaymentTiming] = useState("7 სამ. დღე");
  const [deliveryLocation, setDeliveryLocation] = useState("");
  const [deliverySchedule, setDeliverySchedule] = useState("კვირაში ერთხელ");
  const [deliveryStartDate, setDeliveryStartDate] = useState("");

  // ── Step 3: Legal ──
  const [contractDuration, setContractDuration] = useState("3_months");
  const [customDuration, setCustomDuration] = useState("");
  const [noticePeriod, setNoticePeriod] = useState("30");
  const [sellerLiabilityId, setSellerLiabilityId] = useState("seller_standard");
  const [buyerLiabilityId, setBuyerLiabilityId] = useState("buyer_standard");

  const sellerTpl = SELLER_LIABILITY_TEMPLATES.find(t => t.id === sellerLiabilityId)!;
  const buyerTpl = BUYER_LIABILITY_TEMPLATES.find(t => t.id === buyerLiabilityId)!;

  const getDurationLabel = () => {
    if (contractDuration === "custom") return customDuration || "—";
    return DURATION_OPTIONS.find(d => d.value === contractDuration)?.label ?? "3 თვე";
  };

  const totalPrice = (() => {
    const q = parseFloat(quantity);
    const p = parseFloat(pricePerUnit);
    if (isNaN(q) || isNaN(p) || q <= 0 || p <= 0) return null;
    return (q * p).toLocaleString("ka-GE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  })();

  // Validation
  const step1Valid = productName.trim().length > 0 && quantity.trim().length > 0 && pricePerUnit.trim().length > 0;
  const step2Valid = deliveryLocation.trim().length > 0;

  const buildPrompt = () => {
    const lines = [
      `პროდუქტი: ${productName}`,
      `რაოდენობა: ${quantity} ${unit}`,
      `ხარისხი: ${quality}`,
      `ფასი: ${pricePerUnit} ₾/${unit}`,
      totalPrice ? `ჯამური ღირებულება: ${totalPrice} ₾` : "",
      `გადახდის მეთოდი: ${paymentMethod}`,
      `გადახდის ვადა: ${paymentTiming} მიწოდებიდან`,
      `მიწოდების ადგილი: ${deliveryLocation}`,
      `მიწოდების განრიგი: ${deliverySchedule}`,
      deliveryStartDate ? `მიწოდების დაწყება: ${deliveryStartDate}` : "",
      specialConditions ? `დამატებითი პირობები: ${specialConditions}` : "",
      "",
      `ხელშეკრულების ვადა: ${getDurationLabel()}`,
      `ხელშეკრულებიდან გასვლის შეტყობინება: ${noticePeriod} კალენდარული დღე`,
      "",
      `გამყიდველის (ფერმერის) პასუხისმგებლობა:`,
      sellerTpl.text,
      "",
      `მყიდველის (ბიზნეს-კომპანიის) პასუხისმგებლობა:`,
      buyerTpl.text,
    ];
    return lines.filter(Boolean).join("\n");
  };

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
          contractDuration: getDurationLabel(),
          noticePeriod: `${noticePeriod} კალენდარული დღე`,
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

  const handlePrint = () => {
    if (!aiResult) return;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html lang="ka"><head><meta charset="UTF-8">
      <title>კონტრაქტი №${aiResult.contractNumber}</title>
      <style>@media print{body{margin:0}}body{font-family:'Sylfaen','Georgia',serif}</style>
    </head><body>${aiResult.contractHtml}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 500);
  };

  const handleSend = () => {
    if (!aiResult) return;
    const fullRequest = [buildPrompt(), sendNote && `შენიშვნა: ${sendNote}`].filter(Boolean).join("\n");
    const sharedFields = {
      naturalLanguageRequest: fullRequest,
      productName: productName || aiResult.extractedParams.productName || undefined,
      quantity: quantity || aiResult.extractedParams.quantity || undefined,
      unit: unit || aiResult.extractedParams.unit || undefined,
      pricePerUnit: pricePerUnit || aiResult.extractedParams.pricePerUnit || undefined,
      deliverySchedule: deliverySchedule || aiResult.extractedParams.deliverySchedule || undefined,
      deliveryLocation: deliveryLocation || aiResult.extractedParams.deliveryLocation || undefined,
      paymentTerms: `${paymentMethod}, ${paymentTiming}`,
      draftGeorgian: aiResult.contractHtml || undefined,
    };
    const onSuccess = (contractId: string) => {
      queryClient.invalidateQueries({ queryKey: getListContractsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
      onContractCreated?.(contractId);
      setStep("sent");
    };
    if (isRevision && existingContractId) {
      reviseContract.mutate({ contractId: existingContractId, data: sharedFields }, { onSuccess: () => onSuccess(existingContractId) });
    } else {
      createContract.mutate({ data: { conversationId, listingId: listingId || undefined, ...sharedFields } }, { onSuccess: (data) => onSuccess(data.id) });
    }
  };

  const isPending = isRevision ? reviseContract.isPending : createContract.isPending;

  const PROGRESS_STEPS: Step[] = ["product", "payment_delivery", "legal", "generating", "preview"];
  const PROGRESS_LABELS = ["პროდუქტი", "გადახდა · მიწ.", "პირობები", "გენ.", "გადახ."];
  const progressIdx = PROGRESS_STEPS.indexOf(step === "warnings" ? "preview" : step);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-background rounded-t-3xl sm:rounded-3xl w-full sm:max-w-2xl max-h-[95vh] flex flex-col shadow-2xl">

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

        {/* Progress */}
        {step !== "sent" && (
          <div className="px-5 pt-3 pb-0 shrink-0">
            <div className="flex gap-1.5">
              {PROGRESS_STEPS.map((_, i) => (
                <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${
                  progressIdx >= i ? "bg-primary" : "bg-muted"
                }`} />
              ))}
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground mt-1 px-0.5">
              {PROGRESS_LABELS.map((l, i) => (
                <span key={i} className={progressIdx === i ? "text-primary font-semibold" : ""}>{l}</span>
              ))}
            </div>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">

          {/* ══ Step 1: Product ══════════════════════════════════ */}
          {step === "product" && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 mb-1">
                <Package className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-base">პროდუქტი და ფასი</h3>
              </div>

              {/* Product name */}
              <div>
                <FieldLabel required>პროდუქტის სახელი</FieldLabel>
                <Input
                  value={productName}
                  onChange={setProductName}
                  placeholder="მაგ: პომიდორი, კიტრი, ყურძენი..."
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {COMMON_PRODUCTS.slice(0, 12).map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setProductName(p)}
                      className={`px-2.5 py-1 rounded-lg text-xs border transition-all ${
                        productName === p
                          ? "border-primary bg-primary/10 text-primary font-semibold"
                          : "border-border hover:border-primary/40 text-muted-foreground"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quantity + Unit */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <FieldLabel required>რაოდენობა</FieldLabel>
                  <Input
                    type="number"
                    value={quantity}
                    onChange={setQuantity}
                    placeholder="500"
                    min="0"
                    step="0.01"
                  />
                </div>
                <div>
                  <FieldLabel required>ერთეული</FieldLabel>
                  <Chips options={UNIT_OPTIONS} value={unit} onChange={setUnit} />
                </div>
              </div>

              {/* Quality */}
              <div>
                <FieldLabel>ხარისხი / სტანდარტი</FieldLabel>
                <Chips options={QUALITY_OPTIONS} value={quality} onChange={setQuality} />
              </div>

              {/* Price */}
              <div>
                <FieldLabel required>ფასი ერთეულზე (₾)</FieldLabel>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">₾</span>
                  <input
                    type="number"
                    value={pricePerUnit}
                    onChange={e => setPricePerUnit(e.target.value)}
                    placeholder="2.50"
                    min="0"
                    step="0.01"
                    className="w-full border border-border rounded-xl pl-8 pr-4 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  />
                </div>
                {totalPrice && (
                  <div className="mt-2 px-3 py-2 bg-primary/5 border border-primary/20 rounded-lg text-sm">
                    <span className="text-muted-foreground">სავარ. ჯამი: </span>
                    <strong className="text-primary">{totalPrice} ₾</strong>
                    <span className="text-muted-foreground"> ({quantity} {unit} × {pricePerUnit} ₾)</span>
                  </div>
                )}
                <FieldHint>ხელშეკრულების ჯამური ღირებულება ავტომ. გამოითვლება</FieldHint>
              </div>

              {/* Special conditions */}
              <div>
                <FieldLabel>დამატებითი მოთხოვნები (სურვ.)</FieldLabel>
                <textarea
                  value={specialConditions}
                  onChange={e => setSpecialConditions(e.target.value)}
                  placeholder="მაგ: სპეციფიკური შეფუთვა, ტემპ. რეჟიმი, სერთ-ტები..."
                  className="w-full min-h-[72px] p-3 rounded-xl border border-border bg-muted/30 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              {!step1Valid && (productName || quantity || pricePerUnit) && (
                <p className="text-xs text-amber-600 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> შეავსეთ სავ. ველები — პროდ., რაოდ., ფასი
                </p>
              )}
            </div>
          )}

          {/* ══ Step 2: Payment & Delivery ══════════════════════ */}
          {step === "payment_delivery" && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 mb-1">
                <CreditCard className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-base">გადახდა</h3>
              </div>

              {/* Payment method */}
              <div>
                <FieldLabel>გადახდის მეთოდი</FieldLabel>
                <Chips options={PAYMENT_METHOD_OPTIONS} value={paymentMethod} onChange={setPaymentMethod} />
              </div>

              {/* Payment timing */}
              <div>
                <FieldLabel>გადახდის ვადა (მიწოდებიდან)</FieldLabel>
                <Chips options={PAYMENT_TIMING_OPTIONS} value={paymentTiming} onChange={setPaymentTiming} />
                <FieldHint>გადახდა მოხდება მიწოდებიდან ამ ვადის განმ-ში</FieldHint>
              </div>

              <div className="border-t border-border/60 pt-4">
                <div className="flex items-center gap-2 mb-4">
                  <Truck className="w-4 h-4 text-primary" />
                  <h3 className="font-bold text-base">მიწოდება</h3>
                </div>

                {/* Delivery location */}
                <div className="mb-5">
                  <FieldLabel required>მიწოდების მისამართი</FieldLabel>
                  <Input
                    value={deliveryLocation}
                    onChange={setDeliveryLocation}
                    placeholder="მაგ: თბილისი, ვარკეთილი, ბოტ-ლო ბაზარი"
                  />
                  <FieldHint>ქალაქი, უბანი ან ზუსტი მისამართი</FieldHint>
                </div>

                {/* Delivery schedule */}
                <div className="mb-5">
                  <FieldLabel>მიწოდების განრიგი</FieldLabel>
                  <Chips options={DELIVERY_SCHEDULE_OPTIONS} value={deliverySchedule} onChange={setDeliverySchedule} />
                </div>

                {/* Delivery start date */}
                <div>
                  <FieldLabel>მიწოდების დაწყების თარიღი (სურვ.)</FieldLabel>
                  <input
                    type="date"
                    value={deliveryStartDate}
                    onChange={e => setDeliveryStartDate(e.target.value)}
                    className="w-full border border-border rounded-xl px-4 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                  />
                </div>
              </div>

              {!step2Valid && deliveryLocation === "" && (
                <p className="text-xs text-amber-600 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> მიუთითეთ მიწოდების მისამართი
                </p>
              )}
            </div>
          )}

          {/* ══ Step 3: Legal ════════════════════════════════════ */}
          {step === "legal" && (
            <div className="space-y-6">

              {/* Duration */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Calendar className="w-4 h-4 text-primary" />
                  <FieldLabel>ხელშეკრულების ვადა</FieldLabel>
                </div>
                <Chips options={DURATION_OPTIONS} value={contractDuration} onChange={setContractDuration} />
                {contractDuration === "custom" && (
                  <input
                    type="text"
                    placeholder="მაგ: 18 თვე, 2026 წ. 31 დეკ-მდე..."
                    value={customDuration}
                    onChange={e => setCustomDuration(e.target.value)}
                    className="mt-3 w-full border border-border rounded-xl px-4 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                )}
              </div>

              {/* Notice period */}
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Clock className="w-4 h-4 text-primary" />
                  <FieldLabel>წინასწარი შეტყობინება ხელშ-დან გასვლამდე</FieldLabel>
                </div>
                <FieldHint className="mb-2">რამდენი დღით ადრე უნდა გაფრთხილდეს მეორე მხარე</FieldHint>
                <Chips options={NOTICE_OPTIONS} value={noticePeriod} onChange={setNoticePeriod} />
              </div>

              {/* Seller liability */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  <h3 className="font-semibold text-sm">ფერმერის პასუხ. მიწოდ. დარღვევისას</h3>
                </div>
                <div className="space-y-2">
                  {SELLER_LIABILITY_TEMPLATES.map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSellerLiabilityId(t.id)}
                      className={`w-full p-3.5 rounded-xl border-2 text-left transition-all ${
                        sellerLiabilityId === t.id ? SEVERITY_COLORS[t.severity] : "border-border hover:border-primary/30"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{t.label}</span>
                          <span className={`text-[11px] px-1.5 py-0.5 rounded font-medium ${SEVERITY_TAG[t.severity]}`}>{t.tag}</span>
                        </div>
                        {sellerLiabilityId === t.id && <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />}
                      </div>
                      <p className="text-xs text-muted-foreground">{t.description}</p>
                      <p className="text-[11px] text-muted-foreground/60 italic mt-0.5">{t.legalBasis}</p>
                      {sellerLiabilityId === t.id && (
                        <div className="mt-2.5 pt-2.5 border-t border-border/50 text-xs text-foreground/80 leading-relaxed">
                          {t.text}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Buyer liability */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-4 h-4 text-blue-500" />
                  <h3 className="font-semibold text-sm">ბიზნეს-მყიდველის პასუხ. გადახდ. დარღ-სას</h3>
                </div>
                <div className="space-y-2">
                  {BUYER_LIABILITY_TEMPLATES.map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBuyerLiabilityId(t.id)}
                      className={`w-full p-3.5 rounded-xl border-2 text-left transition-all ${
                        buyerLiabilityId === t.id ? SEVERITY_COLORS[t.severity] : "border-border hover:border-primary/30"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{t.label}</span>
                          <span className={`text-[11px] px-1.5 py-0.5 rounded font-medium ${SEVERITY_TAG[t.severity]}`}>{t.tag}</span>
                        </div>
                        {buyerLiabilityId === t.id && <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />}
                      </div>
                      <p className="text-xs text-muted-foreground">{t.description}</p>
                      <p className="text-[11px] text-muted-foreground/60 italic mt-0.5">{t.legalBasis}</p>
                      {buyerLiabilityId === t.id && (
                        <div className="mt-2.5 pt-2.5 border-t border-border/50 text-xs text-foreground/80 leading-relaxed">
                          {t.text}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Summary */}
              <div className="bg-muted/40 rounded-xl p-4 border border-border/60 space-y-1.5 text-sm">
                <p className="font-semibold text-xs uppercase tracking-wide text-muted-foreground mb-2">შეჯამება</p>
                <div className="flex gap-2"><Package className="w-4 h-4 text-primary shrink-0 mt-0.5" /><span><strong>{productName}</strong> — {quantity} {unit} × {pricePerUnit} ₾{totalPrice ? ` = ${totalPrice} ₾` : ""}</span></div>
                <div className="flex gap-2"><Truck className="w-4 h-4 text-primary shrink-0 mt-0.5" /><span>{deliveryLocation} · {deliverySchedule}</span></div>
                <div className="flex gap-2"><CreditCard className="w-4 h-4 text-primary shrink-0 mt-0.5" /><span>{paymentMethod} · {paymentTiming}</span></div>
                <div className="flex gap-2"><Calendar className="w-4 h-4 text-primary shrink-0 mt-0.5" /><span>{getDurationLabel()} · შეტყობ: {noticePeriod} დღე</span></div>
                <div className="flex gap-2"><ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" /><span>ფერმ.: {sellerTpl.label}</span></div>
                <div className="flex gap-2"><ShieldCheck className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" /><span>მყიდ.: {buyerTpl.label}</span></div>
              </div>

              {error && (
                <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p>{error}</p>
                </div>
              )}
            </div>
          )}

          {/* ══ Generating ═══════════════════════════════════════ */}
          {step === "generating" && (
            <div className="flex flex-col items-center justify-center py-12 gap-4">
              <div className="p-4 bg-primary/10 rounded-full">
                <Loader2 className="w-10 h-10 text-primary animate-spin" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-lg">AI ამზადებს ხელშეკრულებას...</p>
                <p className="text-sm text-muted-foreground mt-1">
                  საქართველოს სამოქალაქო კოდექსის საფუძველზე
                </p>
              </div>
              <div className="flex flex-col gap-1.5 text-xs text-muted-foreground mt-2 text-center">
                <p>• პარამეტრების ანალიზი</p>
                <p>• პასუხისმგებლობის მუხლების ჩართვა</p>
                <p>• ოფიციალური HTML დოკუმენტის გენ.</p>
              </div>
            </div>
          )}

          {/* ══ Warnings ══════════════════════════════════════════ */}
          {step === "warnings" && aiResult && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-amber-700">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="font-semibold">სამართლებრივი გაფრთხილება</h3>
              </div>
              <p className="text-sm text-muted-foreground">AI-ს ანალიზის შედეგად გამოვლინდა შემდეგი საკითხები:</p>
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
                <span className="text-sm">გავეცანი და მაინც გსურს გაგრძელება</span>
              </label>
            </div>
          )}

          {/* ══ Preview ═══════════════════════════════════════════ */}
          {step === "preview" && aiResult && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold">ხელშეკრულება №{aiResult.contractNumber}</p>
                  <p className="text-xs text-muted-foreground">{aiResult.contractDate}</p>
                </div>
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-muted transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" /> ამობეჭდვა
                </button>
              </div>

              <div
                ref={previewRef}
                className="border border-border rounded-xl overflow-hidden bg-white"
                style={{ maxHeight: "440px", overflowY: "auto" }}
              >
                <div dangerouslySetInnerHTML={{ __html: aiResult.contractHtml }} className="contract-preview-content" />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                  შენიშვნა ფერმერისთვის (სურვ.)
                </label>
                <textarea
                  value={sendNote}
                  onChange={(e) => setSendNote(e.target.value)}
                  placeholder="შენიშვნა..."
                  className="w-full min-h-[56px] p-3 rounded-xl border border-border bg-muted/30 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-200 rounded-xl">
                <AlertTriangle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <p className="text-xs text-blue-800">
                  ხელშეკრულება AI-ის მიერ შეიქმნა. AgroLink არ აგებს სამ. სისწორეზე პასუხს.
                  <strong> სასურველია, გადახედოს პროფ. იურისტმა.</strong>
                </p>
              </div>
            </div>
          )}

          {/* ══ Sent ══════════════════════════════════════════════ */}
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
              <div className="bg-muted/30 border border-border rounded-xl p-4 space-y-3 text-sm">
                <p className="font-semibold">ხელშეკრულების გამოყენება:</p>
                <div className="space-y-2 text-muted-foreground">
                  <p><strong className="text-foreground">🖨️ ფიზიკურად:</strong> ამობეჭდეთ, ორივე მხარემ ხელი მოაწეროს, ბეჭედი. ინახეთ 2 ეგზ.</p>
                  <p><strong className="text-foreground">💻 ელ-ად:</strong> <strong>Signify</strong> (signify.ge) ან სხვა კანონაღ. ელ. ხელმ. პლ-ა.</p>
                </div>
                <div className="flex items-start gap-2 p-2 bg-amber-50 border border-amber-200 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-800">AI-ის მიერ შექმნილი — სასურ. გადახ. იურისტმა ხელმ-მდე.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-border/60 shrink-0 flex gap-3 justify-between">

          {step === "product" && (
            <>
              <Button variant="outline" onClick={onClose}>გაუქმება</Button>
              <Button onClick={() => setStep("payment_delivery")} disabled={!step1Valid}>
                შემდეგი <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </>
          )}

          {step === "payment_delivery" && (
            <>
              <Button variant="outline" onClick={() => setStep("product")}>
                <ChevronLeft className="w-4 h-4 mr-1" /> უკან
              </Button>
              <Button onClick={() => setStep("legal")} disabled={!step2Valid}>
                შემდეგი <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </>
          )}

          {step === "legal" && (
            <>
              <Button variant="outline" onClick={() => setStep("payment_delivery")}>
                <ChevronLeft className="w-4 h-4 mr-1" /> უკან
              </Button>
              <Button onClick={handleGenerate}>
                <Scale className="w-4 h-4 mr-2" /> AI-ს გენერაცია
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
              <Button variant="outline" onClick={() => setStep("legal")}>
                <RotateCcw className="w-4 h-4 mr-1" /> შეცვლა
              </Button>
              <Button onClick={() => setStep("preview")} disabled={!warningsAcknowledged}>
                გაგრძელება <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </>
          )}

          {step === "preview" && (
            <>
              <Button variant="outline" onClick={() => setStep("legal")}>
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
