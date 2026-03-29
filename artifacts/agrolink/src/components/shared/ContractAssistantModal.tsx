import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/design-system";
import {
  X, FileText, Send, ChevronRight, AlertTriangle,
  Loader2, Download, Printer, RotateCcw, CheckCircle2,
  Scale, Clock, Calendar, ShieldAlert, ShieldCheck,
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

type Step = "input" | "templates" | "generating" | "warnings" | "preview" | "confirm" | "sent";

function buildApiUrl(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  return `${base}${path}`;
}

// ── Liability templates ────────────────────────────────────────────────────────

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
    description: "3-საფეხურიანი სისტემა — გაფრთხილება, ჯარიმა, შეწყვეტა",
    legalBasis: "სამოქ. კოდ. 353-ე მუხლი",
    text: "გამყიდველის მიერ ვალდებულების დარღვევის შემთხვევაში: (1) პირველი დარღვევა — 5 სამუშაო დღის ვადაში წერილობითი გაფრთხილება; (2) მეორე დარღვევა — კონტრაქტის შესაბამისი პარტიის ღირებულების 5%-ის ოდენობის პირგასამტეხლო; (3) მესამე ან განმეორებადი დარღვევა — ხელშეკრულების ცალმხრივი შეწყვეტა ყოველგვარი პირგასამტეხლოს გარეშე (სამოქ. კოდ. 405).",
  },
  {
    id: "seller_standard",
    label: "სტანდარტული ჯარიმა",
    tag: "სტანდარტი",
    severity: "moderate",
    description: "0.1%/დღე, მაქსიმუმ 10% — ყველაზე გავრცელებული",
    legalBasis: "სამოქ. კოდ. 353, 405",
    text: "გამყიდველის მიერ მიწოდების ვადის გადაჭარბებისას: ყოველი ვადაგადაცილებული კალენდარული დღისათვის — დაგვიანებული პარტიის ღირებულების 0.1%-ის პირგასამტეხლო. მაქსიმალური ჯამური პირგასამტეხლო — კონტრაქტის სრული ღირებულების 10%. ზედიზედ 10 სამუშაო დღის გადაჭარბებისას — მყიდველის ცალმხრივი შეწყვეტის უფლება (სამოქ. კოდ. 405, 353).",
  },
  {
    id: "seller_strict",
    label: "გამკაცრებული პასუხისმგებლობა",
    tag: "მძიმე",
    severity: "strict",
    description: "0.2%/დღე + ალტ. მომწოდებლის ხარჯები",
    legalBasis: "სამოქ. კოდ. 346, 353",
    text: "გამყიდველის მიერ ვალდებულების დარღვევისას: (ა) ყოველ ვადაგადაცილებულ კალენდარულ დღეზე — ჯამური ღირებულების 0.2% პირგასამტეხლო; (ბ) 5-დღიანი დაგვიანებისას — მყიდველი უფლებამოსილია სასწრაფოდ შეიძინოს ანალოგიური საქონელი მესამე პირისგან, ხოლო ამ შეძენაზე გაწეული ხარჯი სრულად გამყიდველს ეკისრება (სამოქ. კოდ. 346); (გ) ზიანის ანაზღაურებასთან ერთად — კონტრაქტის ღირებულების 15% ერთჯერადი ჯარიმა.",
  },
  {
    id: "seller_fixed",
    label: "ფიქსირებული ჯარიმა",
    tag: "ფიქს.",
    severity: "moderate",
    description: "10% ყოველ ჩაშლილ პარტიაზე, 3-ჯერ = შეწყვეტა",
    legalBasis: "სამოქ. კოდ. 353",
    text: "ყოველი ჩაშლილი ან მნიშვნელოვნად (50%-ზე მეტით) შემცირებული მიწოდებისათვის გამყიდველს ეკისრება ფიქსირებული პირგასამტეხლო — ამ მიწოდების სრული ღირებულების 10%. სამი ასეთი შემთხვევის შემდეგ (ხელშეკრულების მოქმედების ნებისმიერ პერიოდში) მყიდველს უფლება აქვს ხელშეკრულება შეწყვიტოს დამატებითი კომპენსაციის გარეშე (სამოქ. კოდ. 353).",
  },
];

const BUYER_LIABILITY_TEMPLATES: LiabilityTemplate[] = [
  {
    id: "buyer_warning",
    label: "გაფრთხილების სისტემა",
    tag: "რბილი",
    severity: "light",
    description: "3-საფეხურიანი სისტემა გადახდის დარღვევისთვის",
    legalBasis: "სამოქ. კოდ. 353-ე მუხლი",
    text: "მყიდველის მიერ გადახდის ვალდებულების დარღვევისას: (1) პირველი შემთხვევა — 5 სამუშაო დღეში წერილობითი მოთხოვნა; (2) მეორე — ვადაგადაცილებული თანხის 5% ერთჯერადი ჯარიმა; (3) მესამე — მიწოდების შეჩერება + ხელშეკრულების შეწყვეტა; ყოველ ვადაგადაცილებულ დღეზე — 0.05% (სამოქ. კოდ. 353).",
  },
  {
    id: "buyer_standard",
    label: "სტანდარტული ჯარიმა",
    tag: "სტანდარტი",
    severity: "moderate",
    description: "0.1%/დღე + 15 დღეში მიწოდების შეჩერება",
    legalBasis: "სამოქ. კოდ. 353, 405",
    text: "გადახდის ვადის გადაჭარბებისას: ყოველ ვადაგადაცილებულ კალენდარულ დღეზე — გადახდის ვადაგადაცილებული თანხის 0.1% პირგასამტეხლო. 15-კალენდარული დღის შემდეგ — გამყიდველს უფლება ეძლევა შეაჩეროს მიწოდებები სრული გადახდამდე. 30 დღის შემდეგ — ხელშეკრულების ცალმხრივი შეწყვეტა ყოველგვარი გაფრთხილების გარეშე (სამოქ. კოდ. 405, 353).",
  },
  {
    id: "buyer_strict",
    label: "გამკაცრებული პასუხისმგებლობა",
    tag: "მძიმე",
    severity: "strict",
    description: "0.2%/დღე + სასამართლო + 20% ჯარიმა",
    legalBasis: "სამოქ. კოდ. 346, 353",
    text: "გადახდის ვადის გადაჭარბებისას: (ა) ყოველ ვადაგადაცილებულ დღეზე — 0.2% + ეროვნული ბანკის რეფინანსირების განაკვეთი; (ბ) 10 დღეზე — გამყიდველი ჩერებს მიწოდებებს + მოითხოვს სრულ გადახდას 5 დღეში; (გ) 5 დღის შემდეგ — ხელშეკრულების შეწყვეტა + ვადაგადაცილებული თანხის 20%-ის ჯარიმა; (დ) სასამართლო ხარჯები მყიდველს ეკისრება (სამოქ. კოდ. 346, 353).",
  },
  {
    id: "buyer_advance",
    label: "წინასწარი გადახდა",
    tag: "ავანსი",
    severity: "moderate",
    description: "30% ავანსი მიწოდებამდე 3 დღით ადრე",
    legalBasis: "სამოქ. კოდ. 477",
    text: "მყიდველი ვალდებულია ყოველ მიწოდებამდე 3 სამუშაო დღით ადრე გადაიხადოს 30% ავანსი. ავანსის დროულად გადახდის გარეშე გამყიდველს უფლება აქვს გადადოს მიწოდება. ავანსის დაგვიანებისათვის: 0.1% ყოველ ვადაგადაცილებულ დღეზე. ავანსის 7-დღიანი დაგვიანება — ხელშეკრულების ცალმხრივი შეწყვეტის საფუძველი გამყიდვლისათვის (სამოქ. კოდ. 477).",
  },
];

const DURATION_OPTIONS = [
  { value: "1_month", label: "1 თვე" },
  { value: "3_months", label: "3 თვე" },
  { value: "6_months", label: "6 თვე" },
  { value: "1_year", label: "1 წელი" },
  { value: "2_years", label: "2 წელი" },
  { value: "custom", label: "სხვა ვადა..." },
];

const NOTICE_OPTIONS = [
  { value: "7", label: "7 დღე" },
  { value: "14", label: "14 დღე" },
  { value: "30", label: "30 დღე" },
  { value: "60", label: "60 დღე" },
  { value: "90", label: "90 დღე" },
];

const SEVERITY_COLORS = {
  light: "border-green-300 bg-green-50 dark:bg-green-950/30 dark:border-green-800",
  moderate: "border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800",
  strict: "border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-800",
};
const SEVERITY_TAG_COLORS = {
  light: "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300",
  moderate: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
  strict: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300",
};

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

  // Template state
  const [contractDuration, setContractDuration] = useState<string>("3_months");
  const [customDuration, setCustomDuration] = useState<string>("");
  const [noticePeriod, setNoticePeriod] = useState<string>("30");
  const [sellerLiabilityId, setSellerLiabilityId] = useState<string>("seller_standard");
  const [buyerLiabilityId, setBuyerLiabilityId] = useState<string>("buyer_standard");

  const selectedSellerTemplate = SELLER_LIABILITY_TEMPLATES.find(t => t.id === sellerLiabilityId)!;
  const selectedBuyerTemplate = BUYER_LIABILITY_TEMPLATES.find(t => t.id === buyerLiabilityId)!;

  const getDurationLabel = () => {
    if (contractDuration === "custom") return customDuration || "მომხმარებლის ვადა";
    return DURATION_OPTIONS.find(d => d.value === contractDuration)?.label ?? "3 თვე";
  };

  const buildEnrichedPrompt = () => {
    const parts = [naturalText.trim()];
    parts.push(`\n\n— ხელშეკრულების ვადა: ${getDurationLabel()}`);
    parts.push(`— ხელშეკრულებიდან გასვლის წინასწარი შეტყობინება: ${noticePeriod} კალენდარული დღე`);
    parts.push(`\n— გამყიდველის (ფერმერის) პასუხისმგებლობის პირობა:\n${selectedSellerTemplate.text}`);
    parts.push(`\n— მყიდველის (ბიზნესის) პასუხისმგებლობის პირობა:\n${selectedBuyerTemplate.text}`);
    return parts.join("\n");
  };

  const handleGenerate = useCallback(async () => {
    setError(null);
    setStep("generating");
    try {
      const res = await fetch(buildApiUrl("/api/contracts/ai-generate"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          naturalText: buildEnrichedPrompt(),
          buyerName: user?.name || user?.login || "მყიდველი",
          sellerName: farmerName || "გამყიდველი",
          listingName: listingName,
          city: "თბილისი",
          contractDuration: getDurationLabel(),
          noticePeriod: `${noticePeriod} კალენდარული დღე`,
          sellerLiabilityTemplate: selectedSellerTemplate.text,
          buyerLiabilityTemplate: selectedBuyerTemplate.text,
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [naturalText, user, farmerName, listingName, contractDuration, customDuration, noticePeriod, sellerLiabilityId, buyerLiabilityId]);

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

  const STEPS_ORDERED: Step[] = ["input", "templates", "generating", "preview", "confirm"];
  const stepIndex = STEPS_ORDERED.indexOf(step);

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
              {STEPS_ORDERED.map((s, i) => (
                <div key={s} className={`h-1 flex-1 rounded-full transition-colors ${
                  stepIndex >= i ? "bg-primary" : "bg-muted"
                }`} />
              ))}
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground mt-1 px-0.5">
              <span>მოთხოვნა</span>
              <span>შაბლონები</span>
              <span>გენერაცია</span>
              <span>გადახედვა</span>
              <span>გაგზავნა</span>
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
                placeholder={"მაგ: მინდა შეუკვეთო 500 კგ პომიდორი, კვირაში ერთხელ. " +
                  "ფასი — 2.50 ₾/კგ, გადახდა მიწოდებიდან 7 სამუშაო დღის ვადაში. " +
                  "მიწოდება ვარკეთილში. (პასუხისმგებლობა და ვადა — შემდეგ ნაბიჯში)"}
                className="w-full min-h-[140px] p-4 rounded-xl border border-border bg-muted/30 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
              />

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                {[
                  ["📦", "პროდუქტი და რაოდენობა"],
                  ["💰", "ფასი და გადახდა"],
                  ["🚚", "მიწოდება და ადგილი"],
                  ["📋", "სპეციალური პირობები"],
                  ["⚖️", "პასუხ. — შემდეგ ნაბიჯში"],
                  ["📅", "ვადა — შემდეგ ნაბიჯში"],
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

          {/* ── Step: Templates ─────────────────────────────── */}
          {step === "templates" && (
            <div className="space-y-6">

              {/* Contract duration */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Calendar className="w-4 h-4 text-primary" />
                  <h3 className="font-semibold text-base">ხელშეკრულების ვადა</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {DURATION_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setContractDuration(opt.value)}
                      className={`px-4 py-2 rounded-xl border text-sm font-medium transition-all ${
                        contractDuration === opt.value
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border hover:border-primary/40"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {contractDuration === "custom" && (
                  <input
                    type="text"
                    placeholder="მაგ: 18 თვე, 2025 წლის 31 დეკემბრამდე..."
                    value={customDuration}
                    onChange={e => setCustomDuration(e.target.value)}
                    className="mt-3 w-full border border-border rounded-xl px-4 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                )}
              </div>

              {/* Notice period */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Clock className="w-4 h-4 text-primary" />
                  <h3 className="font-semibold text-base">ხელშეკრულებიდან გასვლის წინასწარი შეტყობინება</h3>
                </div>
                <p className="text-xs text-muted-foreground mb-3">
                  რამდენი დღით ადრე უნდა გაფრთხილდეს მეორე მხარე, თუ ერთ-ერთი მხარე ხელშეკრულებას წყვეტს
                </p>
                <div className="flex flex-wrap gap-2">
                  {NOTICE_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setNoticePeriod(opt.value)}
                      className={`px-4 py-2 rounded-xl border text-sm font-medium transition-all ${
                        noticePeriod === opt.value
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border hover:border-primary/40"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Seller liability */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  <h3 className="font-semibold text-base">ფერმერის პასუხისმგებლობა</h3>
                  <span className="text-xs text-muted-foreground">(მიწოდების დარღვევის შემთხვევაში)</span>
                </div>
                <div className="space-y-2">
                  {SELLER_LIABILITY_TEMPLATES.map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSellerLiabilityId(t.id)}
                      className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                        sellerLiabilityId === t.id
                          ? `${SEVERITY_COLORS[t.severity]} border-opacity-100`
                          : "border-border hover:border-primary/30"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm">{t.label}</span>
                          <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${SEVERITY_TAG_COLORS[t.severity]}`}>{t.tag}</span>
                        </div>
                        {sellerLiabilityId === t.id && <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />}
                      </div>
                      <p className="text-xs text-muted-foreground mb-1">{t.description}</p>
                      <p className="text-[11px] text-muted-foreground/70 italic">{t.legalBasis}</p>
                      {sellerLiabilityId === t.id && (
                        <div className="mt-3 pt-3 border-t border-border/60">
                          <p className="text-xs text-foreground/80 leading-relaxed">{t.text}</p>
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
                  <h3 className="font-semibold text-base">ბიზნეს-მყიდველის პასუხისმგებლობა</h3>
                  <span className="text-xs text-muted-foreground">(გადახდის დარღვევის შემთხვევაში)</span>
                </div>
                <div className="space-y-2">
                  {BUYER_LIABILITY_TEMPLATES.map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBuyerLiabilityId(t.id)}
                      className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                        buyerLiabilityId === t.id
                          ? `${SEVERITY_COLORS[t.severity]} border-opacity-100`
                          : "border-border hover:border-primary/30"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm">{t.label}</span>
                          <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${SEVERITY_TAG_COLORS[t.severity]}`}>{t.tag}</span>
                        </div>
                        {buyerLiabilityId === t.id && <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />}
                      </div>
                      <p className="text-xs text-muted-foreground mb-1">{t.description}</p>
                      <p className="text-[11px] text-muted-foreground/70 italic">{t.legalBasis}</p>
                      {buyerLiabilityId === t.id && (
                        <div className="mt-3 pt-3 border-t border-border/60">
                          <p className="text-xs text-foreground/80 leading-relaxed">{t.text}</p>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Summary card */}
              <div className="bg-muted/40 rounded-xl p-4 border border-border/60 space-y-1.5 text-sm">
                <p className="font-semibold text-xs uppercase tracking-wide text-muted-foreground mb-2">შერჩეული პარამეტრები</p>
                <div className="flex gap-2"><Scale className="w-4 h-4 text-primary shrink-0 mt-0.5" /><span><strong>ვადა:</strong> {getDurationLabel()}</span></div>
                <div className="flex gap-2"><Clock className="w-4 h-4 text-primary shrink-0 mt-0.5" /><span><strong>შეტყობინება:</strong> {noticePeriod} კალენდარული დღე</span></div>
                <div className="flex gap-2"><ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" /><span><strong>ფერმერი:</strong> {selectedSellerTemplate.label}</span></div>
                <div className="flex gap-2"><ShieldCheck className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" /><span><strong>მყიდველი:</strong> {selectedBuyerTemplate.label}</span></div>
              </div>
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
                <p>• პასუხისმგებლობის პირობების ჩართვა</p>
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
              <Button onClick={() => setStep("templates")} disabled={naturalText.trim().length < 10}>
                შემდეგი — შაბლონები <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </>
          )}

          {step === "templates" && (
            <>
              <Button variant="outline" onClick={() => setStep("input")}>
                <RotateCcw className="w-4 h-4 mr-1" /> უკან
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
              <Button variant="outline" onClick={() => setStep("templates")}>
                <RotateCcw className="w-4 h-4 mr-1" /> შეცვლა
              </Button>
              <Button onClick={() => setStep("preview")} disabled={!warningsAcknowledged}>
                გაგრძელება <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </>
          )}

          {step === "preview" && (
            <>
              <Button variant="outline" onClick={() => setStep("templates")}>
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
