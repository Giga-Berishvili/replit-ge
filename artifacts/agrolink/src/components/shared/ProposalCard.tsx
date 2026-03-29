import { useState } from "react";
import { Link } from "wouter";
import {
  Package, Truck, CreditCard, ShieldAlert, StickyNote,
  CheckCircle2, XCircle, RotateCcw, Loader2, ChevronRight,
  Calendar, MapPin, Clock,
} from "lucide-react";
import { useGetContract, useContractAction, getGetContractQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/design-system";
import FarmerCounterModal from "./FarmerCounterModal";

const SCHEDULE_LABELS: Record<string, string> = {
  one_time: "ერთჯერადი",
  weekly: "ყოველ კვირა",
  biweekly: "ყოველ 2 კვირა",
  monthly: "ყოველ თვე",
  custom: "სხვა",
};

const PAYMENT_LABELS: Record<string, string> = {
  advance: "წინასწარ 100%",
  on_delivery: "მიწოდებისთანავე",
  net7: "7 დღის შემდეგ",
  net15: "15 დღის შემდეგ",
  net30: "30 დღის შემდეგ",
  half_advance: "50% წინასწარ / 50% მიწოდებისას",
};

const STATUS_CONFIG: Record<string, { label: string; bgColor: string; textColor: string; borderColor: string }> = {
  sent_to_farmer: { label: "ფერმერთან განხილვაში", bgColor: "bg-amber-50", textColor: "text-amber-700", borderColor: "border-amber-200" },
  farmer_accepted: { label: "ფერმერმა მიიღო", bgColor: "bg-emerald-50", textColor: "text-emerald-700", borderColor: "border-emerald-200" },
  farmer_rejected: { label: "ფერმერმა უარყო", bgColor: "bg-red-50", textColor: "text-red-700", borderColor: "border-red-200" },
  revision_requested: { label: "ცვლილება მოთხოვნილი", bgColor: "bg-amber-50", textColor: "text-amber-700", borderColor: "border-amber-200" },
  both_approved: { label: "შეთანხმება მიღწეულია", bgColor: "bg-emerald-50", textColor: "text-emerald-700", borderColor: "border-emerald-200" },
  cancelled: { label: "გაუქმებული", bgColor: "bg-muted/30", textColor: "text-muted-foreground", borderColor: "border-border" },
};

interface Props {
  contractId: string;
  currentUserId: string;
  compact?: boolean;
}

function tryParseCounterNote(note: string | null | undefined): Record<string, string> | null {
  if (!note) return null;
  try {
    const parsed = JSON.parse(note);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function ProposalCard({ contractId, currentUserId, compact = false }: Props) {
  const queryClient = useQueryClient();
  const { data: contract, isLoading } = useGetContract(contractId, { query: { enabled: !!contractId } });
  const action = useContractAction();
  const [showCounterModal, setShowCounterModal] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  if (isLoading || !contract) {
    return (
      <div className="flex items-center gap-2 px-4 py-3 bg-muted/30 border border-border rounded-2xl text-xs text-muted-foreground w-72">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> შეთავაზება იტვირთება...
      </div>
    );
  }

  const isFarmer = contract.sellerId === currentUserId;
  const isBuyer = contract.buyerId === currentUserId;
  const status = STATUS_CONFIG[contract.status] ?? STATUS_CONFIG.sent_to_farmer;

  const doAction = (actionType: "accepted" | "rejected") => {
    setActionLoading(actionType);
    action.mutate(
      { contractId, data: { action: actionType } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetContractQueryKey(contractId) });
          setActionLoading(null);
        },
        onError: () => setActionLoading(null),
      }
    );
  };

  const totalValue = contract.quantity && contract.pricePerUnit
    ? (parseFloat(contract.quantity) * parseFloat(contract.pricePerUnit)).toFixed(2)
    : null;

  const parsedCounterNote = tryParseCounterNote(contract.farmerCounterNote);

  return (
    <>
      <div className={`border rounded-2xl overflow-hidden bg-card shadow-sm max-w-sm ${status.borderColor}`}>
        {/* Header */}
        <div className={`px-4 py-2.5 flex items-center justify-between ${status.bgColor}`}>
          <span className={`text-xs font-bold ${status.textColor}`}>შეთავაზება</span>
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${status.bgColor} ${status.textColor} ${status.borderColor}`}>
            {status.label}
          </span>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3">
          {/* Product */}
          <div className="flex items-start gap-2.5">
            <Package className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-bold text-sm leading-tight">{contract.productName || "—"}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {contract.quantity} {contract.unit}
                {contract.pricePerUnit && <span className="ml-1 text-primary font-semibold">× {contract.pricePerUnit}₾/{contract.unit}</span>}
              </p>
              {totalValue && (
                <p className="text-xs font-bold text-emerald-700 mt-1">სულ: {totalValue}₾</p>
              )}
            </div>
          </div>

          {!compact && (
            <>
              {(contract.deliverySchedule || contract.deliveryStartDate || contract.deliveryLocation) && (
                <div className="flex items-start gap-2.5">
                  <Truck className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                  <div className="min-w-0 text-xs space-y-0.5">
                    {contract.deliverySchedule && (
                      <p className="font-medium">
                        <Clock className="w-3 h-3 inline mr-1 text-muted-foreground" />
                        {SCHEDULE_LABELS[contract.deliverySchedule] || contract.deliverySchedule}
                      </p>
                    )}
                    {contract.deliveryStartDate && (
                      <p className="text-muted-foreground">
                        <Calendar className="w-3 h-3 inline mr-1" />
                        {new Date(contract.deliveryStartDate).toLocaleDateString("ka-GE")} -დან
                      </p>
                    )}
                    {contract.deliveryLocation && (
                      <p className="text-muted-foreground">
                        <MapPin className="w-3 h-3 inline mr-1" />
                        {contract.deliveryLocation}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {contract.paymentTerms && (
                <div className="flex items-start gap-2.5">
                  <CreditCard className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />
                  <p className="text-xs">{PAYMENT_LABELS[contract.paymentTerms] || contract.paymentTerms}</p>
                </div>
              )}

              {contract.breachHandling && (
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-muted-foreground">{contract.breachHandling}</p>
                </div>
              )}

              {contract.specialNotes && (
                <div className="flex items-start gap-2.5">
                  <StickyNote className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                  <p className="text-xs text-muted-foreground">{contract.specialNotes}</p>
                </div>
              )}

              {/* Farmer counter note */}
              {contract.farmerCounterNote && contract.status === "revision_requested" && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-xs text-amber-800 space-y-1">
                  <p className="font-semibold mb-1">ფერმერის კონტრ-შეთავაზება:</p>
                  {parsedCounterNote ? (
                    <>
                      {parsedCounterNote.productName && parsedCounterNote.productName !== contract.productName && (
                        <p><span className="font-medium">პროდუქტი:</span> {parsedCounterNote.productName}</p>
                      )}
                      {parsedCounterNote.quantity && parsedCounterNote.quantity !== contract.quantity && (
                        <p><span className="font-medium">რაოდ.:</span> {parsedCounterNote.quantity} {parsedCounterNote.unit || contract.unit}</p>
                      )}
                      {parsedCounterNote.pricePerUnit && parsedCounterNote.pricePerUnit !== contract.pricePerUnit && (
                        <p><span className="font-medium">ფასი:</span> {parsedCounterNote.pricePerUnit}₾</p>
                      )}
                      {parsedCounterNote.deliverySchedule && parsedCounterNote.deliverySchedule !== contract.deliverySchedule && (
                        <p><span className="font-medium">სიხშირე:</span> {SCHEDULE_LABELS[parsedCounterNote.deliverySchedule] || parsedCounterNote.deliverySchedule}</p>
                      )}
                      {parsedCounterNote.deliveryLocation && parsedCounterNote.deliveryLocation !== contract.deliveryLocation && (
                        <p><span className="font-medium">მისამართი:</span> {parsedCounterNote.deliveryLocation}</p>
                      )}
                      {parsedCounterNote.paymentTerms && parsedCounterNote.paymentTerms !== contract.paymentTerms && (
                        <p><span className="font-medium">გადახდა:</span> {PAYMENT_LABELS[parsedCounterNote.paymentTerms] || parsedCounterNote.paymentTerms}</p>
                      )}
                      {parsedCounterNote.specialNotes && (
                        <p><span className="font-medium">შენიშვნა:</span> {parsedCounterNote.specialNotes}</p>
                      )}
                    </>
                  ) : (
                    <p>{contract.farmerCounterNote}</p>
                  )}
                </div>
              )}
            </>
          )}

          {contract.status === "both_approved" && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs text-emerald-800 font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              შეთანხმება მიღწეულია! კალენდარი ხელმისაწვდომია.
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="border-t border-border">
          {isFarmer && contract.status === "sent_to_farmer" && (
            <div className="flex divide-x divide-border">
              <button
                onClick={() => doAction("accepted")}
                disabled={actionLoading !== null}
                className="flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors"
              >
                {actionLoading === "accepted" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                მიღება
              </button>
              <button
                onClick={() => setShowCounterModal(true)}
                disabled={actionLoading !== null}
                className="flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-semibold text-amber-700 hover:bg-amber-50 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                კონტრ-შეთ.
              </button>
              <button
                onClick={() => doAction("rejected")}
                disabled={actionLoading !== null}
                className="flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
              >
                {actionLoading === "rejected" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                უარყოფა
              </button>
            </div>
          )}

          {isBuyer && contract.status === "farmer_accepted" && (
            <div className="flex divide-x divide-border">
              <button
                onClick={() => doAction("accepted")}
                disabled={actionLoading !== null}
                className="flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors"
              >
                {actionLoading === "accepted" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                საბოლოო დამტკიცება
              </button>
              <button
                onClick={() => doAction("rejected")}
                disabled={actionLoading !== null}
                className="flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
              >
                {actionLoading === "rejected" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                გაუქმება
              </button>
            </div>
          )}

          <div className="border-t border-border">
            <Link href={`/contracts/${contractId}`}>
              <button className="w-full flex items-center justify-center gap-1.5 py-2.5 text-xs text-primary hover:bg-primary/5 transition-colors font-medium">
                სრული ნახვა <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </Link>
          </div>
        </div>
      </div>

      {showCounterModal && (
        <FarmerCounterModal
          contractId={contractId}
          currentValues={{
            productName: contract.productName || "",
            quantity: contract.quantity || "",
            unit: contract.unit || "კგ",
            pricePerUnit: contract.pricePerUnit || "",
            deliveryStartDate: contract.deliveryStartDate || "",
            deliverySchedule: contract.deliverySchedule || "",
            deliveryLocation: contract.deliveryLocation || "",
            paymentTerms: contract.paymentTerms || "",
            breachHandling: contract.breachHandling || "",
            specialNotes: contract.specialNotes || "",
          }}
          onClose={() => setShowCounterModal(false)}
        />
      )}
    </>
  );
}
