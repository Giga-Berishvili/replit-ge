import { useState } from "react";
import {
  X, Send, Package, Truck, CreditCard, ShieldAlert, StickyNote, Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/design-system";
import { useContractAction, getGetContractQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

interface CounterValues {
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

interface Props {
  contractId: string;
  currentValues: CounterValues;
  onClose: () => void;
  onSuccess?: () => void;
}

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
const UNIT_OPTIONS = ["კგ", "ტ", "ლ", "ცალი", "ყუთი", "კვირტი"];

function FieldInput({ value, onChange, placeholder, type = "text", suffix }: {
  value: string; onChange: (v: string) => void; placeholder?: string;
  type?: string; suffix?: string;
}) {
  return (
    <div className="relative flex items-center">
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        min={type === "number" ? "0" : undefined}
        step={type === "number" ? "any" : undefined}
        className={`w-full border border-border rounded-xl py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all ${suffix ? "pl-3 pr-8" : "px-3"}`}
      />
      {suffix && <span className="absolute right-3 text-muted-foreground text-xs font-medium select-none">{suffix}</span>}
    </div>
  );
}

function SectionLabel({ icon: Icon, label, color = "text-muted-foreground" }: {
  icon: React.ComponentType<{ className?: string }>; label: string; color?: string;
}) {
  return (
    <div className="flex items-center gap-2 pt-2 pb-1 border-b border-border mb-3">
      <Icon className={`w-4 h-4 ${color}`} />
      <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</span>
    </div>
  );
}

export default function FarmerCounterModal({ contractId, currentValues, onClose, onSuccess }: Props) {
  const queryClient = useQueryClient();
  const action = useContractAction();
  const [form, setForm] = useState<CounterValues>({ ...currentValues });
  const [error, setError] = useState("");

  const set = (k: keyof CounterValues) => (v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = () => {
    if (!form.productName.trim()) { setError("პროდუქტის სახელი სავალდებულოა"); return; }
    if (!form.quantity.trim()) { setError("რაოდენობა სავალდებულოა"); return; }
    if (!form.pricePerUnit.trim()) { setError("ფასი სავალდებულოა"); return; }
    setError("");

    const note = JSON.stringify(form);
    action.mutate(
      { contractId, data: { action: "revision_requested", note } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetContractQueryKey(contractId) });
          onSuccess?.();
          onClose();
        },
        onError: () => setError("გაგზავნა ვერ მოხერხდა. სცადეთ კიდევ."),
      }
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div>
            <h2 className="text-lg font-bold">კონტრ-შეთავაზება</h2>
            <p className="text-xs text-muted-foreground mt-0.5">შეცვალეთ სასურველი პირობები</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-muted transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <SectionLabel icon={Package} label="პროდუქტი" color="text-primary" />
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">პროდუქტი *</label>
            <FieldInput value={form.productName} onChange={set("productName")} placeholder="მაგ. პომიდვრი..." />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-muted-foreground mb-1">რაოდენობა *</label>
              <FieldInput value={form.quantity} onChange={set("quantity")} type="number" placeholder="500" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">ერთ.</label>
              <select
                value={form.unit}
                onChange={e => set("unit")(e.target.value)}
                className="w-full border border-border rounded-xl py-2 px-3 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {UNIT_OPTIONS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">ფასი ერთეულზე *</label>
            <FieldInput value={form.pricePerUnit} onChange={set("pricePerUnit")} type="number" placeholder="1.80" suffix="₾" />
          </div>

          <SectionLabel icon={Truck} label="მიწოდება" color="text-blue-500" />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">დაწყება</label>
              <FieldInput value={form.deliveryStartDate} onChange={set("deliveryStartDate")} type="date" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">სიხშირე</label>
              <select
                value={form.deliverySchedule}
                onChange={e => set("deliverySchedule")(e.target.value)}
                className="w-full border border-border rounded-xl py-2 px-3 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">— აირჩიეთ —</option>
                {SCHEDULE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">მიწოდების მისამართი</label>
            <FieldInput value={form.deliveryLocation} onChange={set("deliveryLocation")} placeholder="მაგ. თბილისი, ვაჟა-ფშაველა 56" />
          </div>

          <SectionLabel icon={CreditCard} label="გადახდა" color="text-purple-500" />
          <div>
            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_OPTIONS.map(o => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => set("paymentTerms")(o.value)}
                  className={`text-left px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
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

          <SectionLabel icon={StickyNote} label="შენიშვნები" color="text-muted-foreground" />
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">სასჯელის პირობები</label>
            <FieldInput value={form.breachHandling} onChange={set("breachHandling")} placeholder="მაგ. 10% ჯარიმა..." />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">დამატებითი შენიშვნები</label>
            <textarea
              value={form.specialNotes}
              onChange={e => set("specialNotes")(e.target.value)}
              placeholder="სხვა პირობები..."
              rows={2}
              className="w-full border border-border rounded-xl py-2 px-3 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
            />
          </div>

          {error && (
            <div className="text-red-600 text-xs bg-red-50 border border-red-200 rounded-xl px-4 py-2">{error}</div>
          )}
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t border-border shrink-0 bg-card gap-3">
          <Button variant="outline" onClick={onClose} disabled={action.isPending} className="flex-1">
            გაუქმება
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={action.isPending}
            className="flex-1 bg-amber-500 hover:bg-amber-600"
          >
            {action.isPending
              ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />გაგზავნა...</>
              : <><Send className="w-4 h-4 mr-1.5" />კონტრ-შეთავაზების გაგზავნა</>
            }
          </Button>
        </div>
      </div>
    </div>
  );
}
