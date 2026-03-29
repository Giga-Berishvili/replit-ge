import { useState } from "react";
import { useRoute, Link, useLocation } from "wouter";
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

export default function ContractDetail() {
  const [, params] = useRoute("/contracts/:id");
  const { userProfile, isLoading: isAuthLoading } = useAuthGuard(true);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [counterNote, setCounterNote] = useState("");
  const [showCounterForm, setShowCounterForm] = useState(false);
  const [showReviseModal, setShowReviseModal] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const { data: contract, isLoading } = useGetContract(params?.id || "", {
    query: { enabled: !!params?.id },
  });
  const contractAction = useContractAction();

  const doAction = (act: "accepted" | "rejected" | "revision_requested", note?: string) => {
    if (!params?.id) return;
    setActionLoading(act);
    contractAction.mutate(
      { contractId: params.id, data: { action: act, note } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetContractQueryKey(params.id!) });
          toast({ title: act === "accepted" ? "შეთავაზება მიღებულია!" : act === "rejected" ? "უარყოფილია" : "ცვლილება გაიგზავნა" });
          setShowCounterForm(false);
          setCounterNote("");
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
            <p className="text-sm text-muted-foreground">
              {contract.productName || "—"}
            </p>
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

          {/* Farmer counter note */}
          {contract.farmerCounterNote && contract.status === "revision_requested" && (
            <Card className="bg-amber-50 border-amber-200 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-amber-700 mb-1">ფერმერის კომენტარი</p>
              <p className="text-sm text-amber-900">{contract.farmerCounterNote}</p>
              {isBuyer && (
                <Button className="mt-3" size="sm" onClick={() => setShowReviseModal(true)}>
                  <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                  შეთავაზების განახლება
                </Button>
              )}
            </Card>
          )}

          {/* Details */}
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
              <p className="text-sm font-semibold mb-3">
                {showCounterForm ? "რა ცვლილება გსურთ?" : "შეთავაზებაზე პასუხი"}
              </p>
              {showCounterForm ? (
                <>
                  <textarea
                    value={counterNote}
                    onChange={e => setCounterNote(e.target.value)}
                    placeholder="მაგ. ფასი 2₾-ს ნაცვლად 1.80₾ გვინდა, ან კვირაში 2-ჯერ მიწოდება..."
                    rows={3}
                    className="w-full border border-border rounded-xl py-2.5 px-4 text-sm bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 mb-3"
                  />
                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1" onClick={() => { setShowCounterForm(false); setCounterNote(""); }}>
                      გაუქმება
                    </Button>
                    <Button
                      className="flex-1 bg-amber-500 hover:bg-amber-600"
                      onClick={() => doAction("revision_requested", counterNote)}
                      disabled={!counterNote.trim() || actionLoading !== null}
                    >
                      {actionLoading === "revision_requested" ? <Loader2 className="w-4 h-4 animate-spin" /> : "გაგზავნა"}
                    </Button>
                  </div>
                </>
              ) : (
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
                    onClick={() => setShowCounterForm(true)}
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
              )}
            </Card>
          )}

          {/* Buyer final approval */}
          {isBuyer && contract.status === "farmer_accepted" && (
            <Card className="p-4 bg-emerald-50 border-emerald-200">
              <p className="text-sm font-semibold text-emerald-800 mb-3">ფერმერმა მიიღო შეთავაზება!</p>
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

      {showReviseModal && (
        <ProposalModal
          conversationId={contract.conversationId}
          existingContractId={contract.id}
          initialValues={{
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
