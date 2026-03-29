import { useState } from "react";
import { Button } from "@/components/ui/design-system";
import {
  X, Send, Package, Truck, CreditCard, ShieldAlert, ChevronLeft, ChevronRight, Loader2, StickyNote,
} from "lucide-react";
import {
  useCreateContract, useReviseContract,
  getListContractsQueryKey, getListConversationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

interface Props {
  conversationId: string;
  listingId?: string;
  farmerName?: string;
  existingContractId?: string;
  initialValues?: ProposalFormValues;
  onClose: () => void;
  onProposalCreated?: (contractId: string) => void;
}

interface ProposalFormValues {
  productName: string;
  quantity: string;
  unit: string;
  pricePerUnit: string;
  deliveryStartDate: string;
  deliverySchedule: string;
  deliveryLocation: string;
  paymentTerms: string;
  breachHandling: string;
  specialNotes: string;
}

const UNIT_OPTIONS = ["კგ", "ტ", "ლ", "ცალი", "ყუთი", "კვირტი"];
const SCHEDULE_OPTIONS = [
  { value: "one_time", label: "ერთჯერადი" },
  { value: "weekly", label: "ყოველ კვირა" },
  { value: "biweekly", label: "ყოველ ორ კვირაში" },
  { value: "monthly", label: "ყოველ თვე" },
  { value: "custom", label: "სხვა" },
];
const PAYMENT_OPTIONS = [
  { value: "advance", label: "წინასწარ 100%" },
  { value: "on_delivery", label: "მიწოდებისთანავე" },
  { value: "net7", label: "7 დღის შემდეგ" },
  { value: "net15", label: "15 დღის შემდეგ" },
  { value: "net30", label: "30 დღის შემდეგ" },
  { value: "half_advance", label: "50% წინასწარ, 50% მიწოდებისას" },
];
const PENALTY_OPTIONS = [
  { value: "none", label: "სასჯელი არ არის" },
  { value: "5pct", label: "5% — მცირე სასჯელი" },
  { value: "10pct", label: "10% — საშუალო სასჯელი" },
  { value: "full_refund", label: "სრული თანხის დაბრუნება" },
  { value: "custom", label: "სხვა (შეავსეთ ხელით)" },
];

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
      {children}{required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  );
}

function FieldInput({ value, onChange, placeholder, type = "text", prefix, suffix }: {
  value: string; onChange: (v: string) => void; placeholder?: string;
  type?: string; prefix?: string; suffix?: string;
}) {
  return (
    <div className="relative flex items-center">
      {prefix && <span className="absolute left-3 text-muted-foreground text-sm font-medium select-none">{prefix}</span>}
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        min={type === "number" ? "0" : undefined}
        step={type === "number" ? "any" : undefined}
        className={`w-full border border-border rounded-xl py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all ${prefix ? "pl-8 pr-4" : suffix ? "pl-4 pr-10" : "px-4"}`}
      />
      {suffix && <span className="absolute right-3 text-muted-foreground text-sm font-medium select-none">{suffix}</span>}
    </div>
  );
}

function SelectInput({ value, onChange, options }: {
  value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="w-full border border-border rounded-xl py-2.5 px-4 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all"
    >
      <option value="">— აირჩიეთ —</option>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

type Step = "product" | "delivery" | "payment" | "review";
const STEPS: Step[] = ["product", "delivery", "payment", "review"];
const STEP_TITLES = { product: "პროდუქტი", delivery: "მიწოდება", payment: "გადახდა", review: "მიმოხილვა" };

export default function ProposalModal({
  conversationId, listingId, farmerName = "ფერმერი",
  existingContractId, initialValues,
  onClose, onProposalCreated,
}: Props) {
  const queryClient = useQueryClient();
  const createContract = useCreateContract();
  const reviseContract = useReviseContract();

  const [step, setStep] = useState<Step>("product");
  const [form, setForm] = useState<ProposalFormValues>(initialValues ?? {
    productName: "", quantity: "", unit: "კგ", pricePerUnit: "",
    deliveryStartDate: "", deliverySchedule: "", deliveryLocation: "",
    paymentTerms: "", breachHandling: "", specialNotes: "",
  });
  const [penaltyMode, setPenaltyMode] = useState<string>("");
  const [error, setError] = useState("");

  const set = (k: keyof ProposalFormValues) => (v: string) => setForm(f => ({ ...f, [k]: v }));

  const stepIdx = STEPS.indexOf(step);

  const handleNext = () => {
    if (step === "product") {
      if (!form.productName.trim()) { setError("პროდუქტის სახელი სავალდებულოა"); return; }
      if (!form.quantity.trim()) { setError("რაოდენობა სავალდებულოა"); return; }
      if (!form.pricePerUnit.trim()) { setError("ფასი სავალდებულოა"); return; }
    }
    if (step === "delivery") {
      if (!form.deliverySchedule) { setError("მიწოდების სიხშირე სავალდებულოა"); return; }
    }
    if (step === "payment") {
      if (!form.paymentTerms) { setError("გადახდის პირობები სავალდებულოა"); return; }
    }
    setError("");
    const next = STEPS[stepIdx + 1];
    if (next) setStep(next);
  };

  const handleSubmit = () => {
    const penaltyText = penaltyMode === "custom" ? form.breachHandling : PENALTY_OPTIONS.find(o => o.value === penaltyMode)?.label || "";
    const payload = { ...form, breachHandling: penaltyText };

    const opts = {
      onSuccess: (data: { id: string }) => {
        queryClient.invalidateQueries({ queryKey: getListContractsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
        onProposalCreated?.(data.id);
      },
      onError: () => setError("გაგზავნა ვერ მოხერხდა. სცადეთ კიდევ."),
    };

    if (existingContractId) {
      reviseContract.mutate({ contractId: existingContractId, data: payload }, opts);
    } else {
      createContract.mutate({
        data: { conversationId, listingId, ...payload },
      }, opts);
    }
  };

  const isLoading = createContract.isPending || reviseContract.isPending;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div>
            <h2 className="text-lg font-bold">შეთავაზება — {farmerName}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {existingContractId ? "შეთავაზების განახლება" : "ახალი შეთავაზება"}
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-muted transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center gap-0 px-6 py-3 border-b border-border bg-muted/20 shrink-0">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-0">
              <button
                onClick={() => i < stepIdx && setStep(s)}
                disabled={i > stepIdx}
                className={`flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded-lg transition-colors ${
                  s === step
                    ? "text-primary bg-primary/10"
                    : i < stepIdx
                      ? "text-emerald-600 cursor-pointer"
                      : "text-muted-foreground/50"
                }`}
              >
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  s === step ? "bg-primary text-primary-foreground" : i < stepIdx ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"
                }`}>{i < stepIdx ? "✓" : i + 1}</span>
                {STEP_TITLES[s]}
              </button>
              {i < STEPS.length - 1 && <span className="text-muted-foreground/30 mx-1">›</span>}
            </div>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {step === "product" && (
            <>
              <div className="flex items-center gap-2 mb-1">
                <Package className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-sm">პროდუქტის დეტალები</h3>
              </div>
              <div>
                <Label required>პროდუქტი</Label>
                <FieldInput value={form.productName} onChange={set("productName")} placeholder="მაგ. პომიდვრი, ვაშლი..." />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <Label required>რაოდენობა</Label>
                  <FieldInput value={form.quantity} onChange={set("quantity")} type="number" placeholder="500" />
                </div>
                <div>
                  <Label>ერთ.</Label>
                  <select
                    value={form.unit}
                    onChange={e => set("unit")(e.target.value)}
                    className="w-full border border-border rounded-xl py-2.5 px-3 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    {UNIT_OPTIONS.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <Label required>ფასი ერთეულზე</Label>
                <FieldInput value={form.pricePerUnit} onChange={set("pricePerUnit")} type="number" placeholder="2.50" suffix="₾" />
              </div>
            </>
          )}

          {step === "delivery" && (
            <>
              <div className="flex items-center gap-2 mb-1">
                <Truck className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-sm">მიწოდების პარამეტრები</h3>
              </div>
              <div>
                <Label>მიწოდების დაწყება</Label>
                <FieldInput value={form.deliveryStartDate} onChange={set("deliveryStartDate")} type="date" />
              </div>
              <div>
                <Label required>მიწოდების სიხშირე</Label>
                <SelectInput value={form.deliverySchedule} onChange={set("deliverySchedule")} options={SCHEDULE_OPTIONS} />
              </div>
              {form.deliverySchedule === "custom" && (
                <div>
                  <Label>სიხშირის აღწერა</Label>
                  <FieldInput value={form.deliveryLocation} onChange={() => {}} placeholder="მაგ. ყოველ 10 დღეში" />
                </div>
              )}
              <div>
                <Label>მიწოდების მისამართი</Label>
                <FieldInput value={form.deliveryLocation} onChange={set("deliveryLocation")} placeholder="მაგ. თბილისი, ვაჟა-ფშაველა 56" />
              </div>
            </>
          )}

          {step === "payment" && (
            <>
              <div className="flex items-center gap-2 mb-1">
                <CreditCard className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-sm">გადახდის პირობები</h3>
              </div>
              <div>
                <Label required>გადახდის სქემა</Label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  {PAYMENT_OPTIONS.map(o => (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() => set("paymentTerms")(o.value)}
                      className={`text-left px-3 py-2.5 rounded-xl border text-xs font-medium transition-all ${
                        form.paymentTerms === o.value
                          ? "border-primary bg-primary/5 text-primary"
                          : "border-border hover:border-primary/40"
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-1 mt-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  <h3 className="font-bold text-sm">სასჯელის პირობები</h3>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  {PENALTY_OPTIONS.map(o => (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() => { setPenaltyMode(o.value); if (o.value !== "custom") set("breachHandling")(o.label); }}
                      className={`text-left px-3 py-2.5 rounded-xl border text-xs font-medium transition-all ${
                        penaltyMode === o.value
                          ? "border-amber-500 bg-amber-50 text-amber-700"
                          : "border-border hover:border-amber-300"
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                {penaltyMode === "custom" && (
                  <div className="mt-2">
                    <FieldInput value={form.breachHandling} onChange={set("breachHandling")} placeholder="სასჯელის პირობების აღწერა..." />
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2 mb-1 mt-2">
                  <StickyNote className="w-4 h-4 text-muted-foreground" />
                  <Label>დამატებითი შენიშვნები</Label>
                </div>
                <textarea
                  value={form.specialNotes}
                  onChange={e => set("specialNotes")(e.target.value)}
                  placeholder="სხვა პირობები ან შენიშვნები..."
                  rows={3}
                  className="w-full border border-border rounded-xl py-2.5 px-4 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all resize-none"
                />
              </div>
            </>
          )}

          {step === "review" && (
            <>
              <div className="rounded-2xl border border-border bg-muted/20 overflow-hidden">
                <div className="bg-primary/5 px-4 py-3 border-b border-border">
                  <p className="font-bold text-sm text-primary">შეთავაზების შეჯამება</p>
                </div>
                <div className="p-4 space-y-3 text-sm">
                  <ReviewRow label="პროდუქტი" value={`${form.productName} — ${form.quantity} ${form.unit}`} />
                  <ReviewRow label="ფასი" value={`${form.pricePerUnit}₾ / ${form.unit}`} />
                  {form.deliveryStartDate && <ReviewRow label="დაწყება" value={new Date(form.deliveryStartDate).toLocaleDateString("ka-GE")} />}
                  <ReviewRow label="სიხშირე" value={SCHEDULE_OPTIONS.find(o => o.value === form.deliverySchedule)?.label || form.deliverySchedule} />
                  {form.deliveryLocation && <ReviewRow label="მისამართი" value={form.deliveryLocation} />}
                  <ReviewRow label="გადახდა" value={PAYMENT_OPTIONS.find(o => o.value === form.paymentTerms)?.label || form.paymentTerms} />
                  {(form.breachHandling || penaltyMode) && (
                    <ReviewRow label="სასჯელი" value={penaltyMode === "custom" ? form.breachHandling : PENALTY_OPTIONS.find(o => o.value === penaltyMode)?.label || ""} />
                  )}
                  {form.specialNotes && <ReviewRow label="შენიშვნები" value={form.specialNotes} />}
                </div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-800">
                შეთავაზება გაიგზავნება <strong>{farmerName}</strong>-ზე. მათ შეეძლებათ მიიღონ, უარყონ ან სთხოვონ ცვლილება.
              </div>
            </>
          )}

          {error && (
            <div className="text-red-600 text-xs bg-red-50 border border-red-200 rounded-xl px-4 py-2">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border shrink-0 bg-card">
          <Button
            variant="outline"
            onClick={stepIdx > 0 ? () => { setError(""); setStep(STEPS[stepIdx - 1]); } : onClose}
            disabled={isLoading}
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            {stepIdx > 0 ? "უკან" : "გაუქმება"}
          </Button>

          {step !== "review" ? (
            <Button onClick={handleNext} disabled={isLoading}>
              შემდეგი <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          ) : (
            <Button onClick={handleSubmit} disabled={isLoading}>
              {isLoading ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />გაგზავნა...</> : <><Send className="w-4 h-4 mr-1.5" />შეთავაზების გაგზავნა</>}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground shrink-0">{label}:</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}
