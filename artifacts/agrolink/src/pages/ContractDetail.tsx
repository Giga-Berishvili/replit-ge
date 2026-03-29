import { useState } from "react";
import { useRoute, Link } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useGetContract, useContractAction, getGetContractQueryKey } from "@workspace/api-client-react";
import {
  ArrowLeft, Package, Truck, CreditCard, ShieldAlert, StickyNote,
  CheckCircle2, XCircle, RotateCcw, Loader2, MessageSquare, Calendar, MapPin, Clock,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { AgreementCalendar } from "@/components/shared/AgreementCalendar";
import ProposalModal from "@/components/shared/ProposalModal";
import FarmerCounterModal from "@/components/shared/FarmerCounterModal";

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

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  draft: { label: "დრაფტი", color: "text-muted-foreground", bg: "bg-muted/30" },
  sent_to_farmer: { label: "ფერმერთან განხილვაში", color: "text-amber-700", bg: "bg-amber-50" },
  farmer_accepted: { label: "ფერმერმა მიიღო — მოლოდინი", color: "text-emerald-700", bg: "bg-emerald-50" },
  farmer_rejected: { label: "ფერმერმა უარყო", color: "text-red-700", bg: "bg-red-50" },
  revision_requested: { label: "ცვლილება მოთხოვნილი", color: "text-amber-700", bg: "bg-amber-50" },
  both_approved: { label: "შეთანხმება მიღწეულია", color: "text-emerald-700", bg: "bg-emerald-50" },
  cancelled: { label: "გაუქმებული", color: "text-muted-foreground", bg: "bg-muted/30" },
};

function DetailRow({ icon: Icon, label, value, iconColor = "text-muted-foreground" }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  iconColor?: string;
}) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 py-3 border-b border-border last:border-0">
      <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="text-sm font-medium mt-0.5">{value}</p>
      </div>
    </div>
  );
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

export default function ContractDetail() {
  const [, params] = useRoute("/contracts/:id");
  const { userProfile, isLoading: isAuthLoading } = useAuthGuard(true);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [showCounterModal, setShowCounterModal] = useState(false);
  const [showReviseModal, setShowReviseModal] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const { data: contract, isLoading } = useGetContract(params?.id || "", {
    query: { enabled: !!params?.id },
  });
  const contractAction = useContractAction();

  const doAction = (act: "accepted" | "rejected") => {
    if (!params?.id) return;
    setActionLoading(act);
    contractAction.mutate(
      { contractId: params.id, data: { action: act } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetContractQueryKey(params.id!) });
          toast({ title: act === "accepted" ? "შეთავაზება მიღებულია!" : "უარყოფილია" });
          setActionLoading(null);
        },
        onError: () => { setActionLoading(null); toast({ title: "შეცდომა", variant: "destructive" }); },
      }
    );
  };

  if (isAuthLoading || isLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse max-w-2xl mx-auto space-y-4">
          <div className="h-8 w-32 bg-muted rounded-lg mb-6" />
          <div className="h-64 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  if (!contract) {
    return (
      <AppLayout>
        <div className="max-w-2xl mx-auto text-center py-20">
          <p className="text-muted-foreground">შეთავაზება ვერ მოიძებნა.</p>
          <Link href="/contracts"><Button variant="outline" className="mt-4">დაბრუნება</Button></Link>
        </div>
      </AppLayout>
    );
  }

  const isFarmer = userProfile?.id === contract.sellerId;
  const isBuyer = userProfile?.id === contract.buyerId;
  const statusInfo = STATUS_CONFIG[contract.status] ?? STATUS_CONFIG.draft;
  const totalValue = contract.quantity && contract.pricePerUnit
    ? (parseFloat(contract.quantity) * parseFloat(contract.pricePerUnit)).toFixed(2)
    : null;

  const parsedCounterNote = tryParseCounterNote(contract.farmerCounterNote);

  const reviseInitialValues = parsedCounterNote
    ? {
        productName: parsedCounterNote.productName || contract.productName || "",
        quantity: parsedCounterNote.quantity || contract.quantity || "",
        unit: parsedCounterNote.unit || contract.unit || "კგ",
        pricePerUnit: parsedCounterNote.pricePerUnit || contract.pricePerUnit || "",
        deliveryStartDate: parsedCounterNote.deliveryStartDate || contract.deliveryStartDate || "",
        deliverySchedule: parsedCounterNote.deliverySchedule || contract.deliverySchedule || "",
        deliveryLocation: parsedCounterNote.deliveryLocation || contract.deliveryLocation || "",
        paymentTerms: parsedCounterNote.paymentTerms || contract.paymentTerms || "",
        breachHandling: parsedCounterNote.breachHandling || contract.breachHandling || "",
        specialNotes: parsedCounterNote.specialNotes || contract.specialNotes || "",
      }
    : {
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
      };

  return (
    <AppLayout>
      <PageTransition className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/contracts">
            <Button variant="outline" size="icon" className="h-9 w-9 rounded-xl">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">შეთავაზება</h1>
            <p className="text-sm text-muted-foreground">{contract.productName || "—"}</p>
          </div>
          <div className={`px-3 py-1 rounded-full text-xs font-semibold ${statusInfo.bg} ${statusInfo.color}`}>
            {statusInfo.label}
          </div>
        </div>

        <div className="space-y-4">
          {/* Both approved banner */}
          {contract.status === "both_approved" && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-4 flex items-center gap-3">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-emerald-800">შეთანხმება მიღწეულია!</p>
                <p className="text-sm text-emerald-700">ორივე მხარემ დაადასტურა. მიწოდების კალენდარი ქვემოთ ნახავთ.</p>
              </div>
            </div>
          )}

          {/* Farmer counter note — shown to buyer when revision is requested */}
          {contract.farmerCounterNote && contract.status === "revision_requested" && isBuyer && (
            <Card className="bg-amber-50 border-amber-200 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-amber-700 mb-2">ფერმერის კონტრ-შეთავაზება</p>
              {parsedCounterNote ? (
                <div className="space-y-1.5 text-sm text-amber-900">
                  {parsedCounterNote.productName && parsedCounterNote.productName !== contract.productName && (
                    <div className="flex justify-between">
                      <span className="text-amber-700 font-medium">პროდუქტი</span>
                      <span>{parsedCounterNote.productName}</span>
                    </div>
                  )}
                  {parsedCounterNote.quantity && parsedCounterNote.quantity !== contract.quantity && (
                    <div className="flex justify-between">
                      <span className="text-amber-700 font-medium">რაოდენობა</span>
                      <span>{parsedCounterNote.quantity} {parsedCounterNote.unit || contract.unit}</span>
                    </div>
                  )}
                  {parsedCounterNote.pricePerUnit && parsedCounterNote.pricePerUnit !== contract.pricePerUnit && (
                    <div className="flex justify-between">
                      <span className="text-amber-700 font-medium">ფასი</span>
                      <span className="font-bold">{parsedCounterNote.pricePerUnit}₾ / {parsedCounterNote.unit || contract.unit}</span>
                    </div>
                  )}
                  {parsedCounterNote.deliverySchedule && parsedCounterNote.deliverySchedule !== contract.deliverySchedule && (
                    <div className="flex justify-between">
                      <span className="text-amber-700 font-medium">სიხშირე</span>
                      <span>{SCHEDULE_LABELS[parsedCounterNote.deliverySchedule] || parsedCounterNote.deliverySchedule}</span>
                    </div>
                  )}
                  {parsedCounterNote.deliveryLocation && parsedCounterNote.deliveryLocation !== contract.deliveryLocation && (
                    <div className="flex justify-between">
                      <span className="text-amber-700 font-medium">მისამართი</span>
                      <span>{parsedCounterNote.deliveryLocation}</span>
                    </div>
                  )}
                  {parsedCounterNote.paymentTerms && parsedCounterNote.paymentTerms !== contract.paymentTerms && (
                    <div className="flex justify-between">
                      <span className="text-amber-700 font-medium">გადახდა</span>
                      <span>{PAYMENT_LABELS[parsedCounterNote.paymentTerms] || parsedCounterNote.paymentTerms}</span>
                    </div>
                  )}
                  {parsedCounterNote.specialNotes && (
                    <div className="pt-1 text-xs border-t border-amber-200 text-amber-800">
                      <span className="font-medium">შენიშვნა: </span>{parsedCounterNote.specialNotes}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-amber-900">{contract.farmerCounterNote}</p>
              )}
              <Button className="mt-3" size="sm" onClick={() => setShowReviseModal(true)}>
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                შეთავაზების განახლება
              </Button>
            </Card>
          )}

          {/* Revision requested — shown to farmer (their own counter) */}
          {contract.status === "revision_requested" && isFarmer && (
            <Card className="bg-amber-50 border-amber-200 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-amber-700 mb-1">თქვენი კონტრ-შეთავაზება გაიგზავნა</p>
              <p className="text-sm text-amber-900">მოლოდინია მყიდველის პასუხი.</p>
            </Card>
          )}

          {/* Details Card */}
          <Card className="divide-y divide-border">
            <DetailRow
              icon={Package}
              label="პროდუქტი"
              iconColor="text-primary"
              value={`${contract.productName || "—"} — ${contract.quantity || "?"} ${contract.unit || ""}`}
            />
            {totalValue && (
              <DetailRow
                icon={CreditCard}
                label="სულ ღირებულება"
                iconColor="text-emerald-600"
                value={`${totalValue}₾ (${contract.pricePerUnit}₾ / ${contract.unit})`}
              />
            )}
            {contract.deliveryStartDate && (
              <DetailRow
                icon={Calendar}
                label="მიწოდების დაწყება"
                iconColor="text-blue-500"
                value={new Date(contract.deliveryStartDate).toLocaleDateString("ka-GE", { day: "numeric", month: "long", year: "numeric" })}
              />
            )}
            {contract.deliverySchedule && (
              <DetailRow
                icon={Clock}
                label="სიხშირე"
                iconColor="text-blue-500"
                value={SCHEDULE_LABELS[contract.deliverySchedule] || contract.deliverySchedule || ""}
              />
            )}
            {contract.deliveryLocation && (
              <DetailRow
                icon={MapPin}
                label="მისამართი"
                iconColor="text-blue-500"
                value={contract.deliveryLocation}
              />
            )}
            {contract.paymentTerms && (
              <DetailRow
                icon={CreditCard}
                label="გადახდა"
                iconColor="text-purple-500"
                value={PAYMENT_LABELS[contract.paymentTerms] || contract.paymentTerms}
              />
            )}
            {contract.breachHandling && (
              <DetailRow
                icon={ShieldAlert}
                label="სასჯელის პირობები"
                iconColor="text-amber-500"
                value={contract.breachHandling}
              />
            )}
            {contract.specialNotes && (
              <DetailRow
                icon={StickyNote}
                label="შენიშვნები"
                iconColor="text-muted-foreground"
                value={contract.specialNotes}
              />
            )}
          </Card>

          {/* Delivery Calendar (only when both approved) */}
          {contract.status === "both_approved" && (
            <AgreementCalendar
              deliveryStartDate={contract.deliveryStartDate}
              deliverySchedule={contract.deliverySchedule}
              quantity={contract.quantity}
              unit={contract.unit}
              productName={contract.productName}
              isFarmer={isFarmer}
            />
          )}

          {/* Farmer Actions */}
          {isFarmer && contract.status === "sent_to_farmer" && (
            <Card className="p-4">
              <p className="text-sm font-semibold mb-3">შეთავაზებაზე პასუხი</p>
              <div className="flex gap-2 flex-wrap">
                <Button
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => doAction("accepted")}
                  disabled={actionLoading !== null}
                >
                  {actionLoading === "accepted" ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <CheckCircle2 className="w-4 h-4 mr-1.5" />}
                  მიღება
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 border-amber-300 text-amber-700 hover:bg-amber-50"
                  onClick={() => setShowCounterModal(true)}
                  disabled={actionLoading !== null}
                >
                  <RotateCcw className="w-4 h-4 mr-1.5" />
                  კონტრ-შეთავაზება
                </Button>
                <Button
                  variant="outline"
                  className="border-red-300 text-red-600 hover:bg-red-50"
                  onClick={() => doAction("rejected")}
                  disabled={actionLoading !== null}
                >
                  {actionLoading === "rejected" ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                </Button>
              </div>
            </Card>
          )}

          {/* Buyer final approval */}
          {isBuyer && contract.status === "farmer_accepted" && (
            <Card className="p-4 bg-emerald-50 border-emerald-200">
              <p className="text-sm font-semibold text-emerald-800 mb-1">ფერმერმა მიიღო შეთავაზება!</p>
              <p className="text-xs text-emerald-700 mb-3">დაადასტურეთ საბოლოო შეთანხმება მიწოდების კალენდარის გასააქტიურებლად.</p>
              <div className="flex gap-2">
                <Button
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => doAction("accepted")}
                  disabled={actionLoading !== null}
                >
                  {actionLoading === "accepted" ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <CheckCircle2 className="w-4 h-4 mr-1.5" />}
                  საბოლოო დამტკიცება
                </Button>
                <Button
                  variant="outline"
                  className="border-red-300 text-red-600 hover:bg-red-50"
                  onClick={() => doAction("rejected")}
                  disabled={actionLoading !== null}
                >
                  <XCircle className="w-4 h-4 mr-1.5" />
                  გაუქმება
                </Button>
              </div>
            </Card>
          )}

          {/* Go to chat button */}
          <Link href={`/messages/${contract.conversationId}`}>
            <Button variant="outline" className="w-full">
              <MessageSquare className="w-4 h-4 mr-2" />
              ჩატი გახსნა
            </Button>
          </Link>
        </div>
      </PageTransition>

      {/* Farmer counter modal */}
      {showCounterModal && (
        <FarmerCounterModal
          contractId={params?.id || ""}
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
          onSuccess={() => {
            toast({ title: "კონტრ-შეთავაზება გაიგზავნა!" });
            queryClient.invalidateQueries({ queryKey: getGetContractQueryKey(params?.id || "") });
          }}
        />
      )}

      {/* Buyer revise modal — pre-filled with farmer's proposed values */}
      {showReviseModal && (
        <ProposalModal
          conversationId={contract.conversationId}
          existingContractId={contract.id}
          initialValues={reviseInitialValues}
          onClose={() => setShowReviseModal(false)}
          onProposalCreated={() => {
            setShowReviseModal(false);
            queryClient.invalidateQueries({ queryKey: getGetContractQueryKey(params?.id || "") });
          }}
        />
      )}
    </AppLayout>
  );
}
