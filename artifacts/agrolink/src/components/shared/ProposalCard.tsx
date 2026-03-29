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

export function ProposalCard({ contractId, currentUserId, compact = false }: Props) {
  const queryClient = useQueryClient();
  const { data: contract, isLoading } = useGetContract(contractId, { query: { enabled: !!contractId } });
  const action = useContractAction();
  const [counterNote, setCounterNote] = useState("");
  const [showCounterForm, setShowCounterForm] = useState(false);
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

  const doAction = (actionType: "accepted" | "rejected" | "revision_requested", note?: string) => {
    setActionLoading(actionType);
    action.mutate(
      { contractId, data: { action: actionType, note } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetContractQueryKey(contractId) });
          setShowCounterForm(false);
          setCounterNote("");
          setActionLoading(null);
        },
        onError: () => setActionLoading(null),
      }
    );
  };

  const totalValue = contract.quantity && contract.pricePerUnit
    ? (parseFloat(contract.quantity) * parseFloat(contract.pricePerUnit)).toFixed(2)
    : null;

  return (
    <div className={`border rounded-2xl overflow-hidden bg-card shadow-sm max-w-sm ${status.borderColor}`}>
      {/* Header */}
      <div className={`px-4 py-2.5 flex items-center justify-between ${status.bgColor}`}>
        <span className={`text-xs font-bold ${status.textColor}`}>
          შეთავაზება
        </span>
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
            {/* Delivery */}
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

            {/* Payment */}
            {contract.paymentTerms && (
              <div className="flex items-start gap-2.5">
                <CreditCard className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />
                <p className="text-xs">
                  {PAYMENT_LABELS[contract.paymentTerms] || contract.paymentTerms}
                </p>
              </div>
            )}

            {/* Breach handling */}
            {contract.breachHandling && (
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground">{contract.breachHandling}</p>
              </div>
            )}

            {/* Notes */}
            {contract.specialNotes && (
              <div className="flex items-start gap-2.5">
                <StickyNote className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground">{contract.specialNotes}</p>
              </div>
            )}

            {/* Farmer counter note */}
            {contract.farmerCounterNote && contract.status === "revision_requested" && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-xs text-amber-800">
                <span className="font-semibold">ფერმერის მოთხოვნა: </span>
                {contract.farmerCounterNote}
              </div>
            )}
          </>
        )}

        {/* Both approved special message */}
        {contract.status === "both_approved" && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs text-emerald-800 font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            შეთანხმება მიღწეულია! კალენდარი ხელმისაწვდომია.
          </div>
        )}
      </div>

      {/* Counter offer note form */}
      {showCounterForm && (
        <div className="px-4 pb-3 border-t border-border pt-3">
          <p className="text-xs font-semibold mb-2">რა ცვლილება გსურთ?</p>
          <textarea
            value={counterNote}
            onChange={e => setCounterNote(e.target.value)}
            placeholder="მაგ. ფასი 2₾-ს ნაცვლად 1.80₾ გვინდა..."
            rows={2}
            className="w-full border border-border rounded-xl py-2 px-3 text-xs bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <div className="flex gap-2 mt-2">
            <Button
              size="sm"
              variant="outline"
              className="flex-1 text-xs"
              onClick={() => { setShowCounterForm(false); setCounterNote(""); }}
            >
              გაუქმება
            </Button>
            <Button
              size="sm"
              className="flex-1 text-xs bg-amber-500 hover:bg-amber-600"
              onClick={() => doAction("revision_requested", counterNote)}
              disabled={!counterNote.trim() || actionLoading !== null}
            >
              {actionLoading === "revision_requested" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "გაგზავნა"}
            </Button>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="border-t border-border">
        {isFarmer && contract.status === "sent_to_farmer" && !showCounterForm && (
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
              onClick={() => setShowCounterForm(true)}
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

        {/* View details link */}
        <div className="border-t border-border">
          <Link href={`/contracts/${contractId}`}>
            <button className="w-full flex items-center justify-center gap-1.5 py-2.5 text-xs text-primary hover:bg-primary/5 transition-colors font-medium">
              სრული ნახვა <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </Link>
        </div>
      </div>
    </div>
  );
}
