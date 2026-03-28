import { useState } from "react";
import { useLocation } from "wouter";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { Input, Label } from "@/components/ui/design-system";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useGetVerificationStatus, useSubmitVerification } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { ShieldCheck, ShieldAlert, ShieldX, Clock, Upload, CheckCircle2, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";

const STATUS_CONFIG = {
  not_started: {
    icon: ShieldAlert,
    color: "text-muted-foreground",
    bg: "bg-muted",
    title: "ვერიფიკაცია არ დაწყებულა",
    description: "ვერიფიკაციის გასავლელად ატვირთეთ პირადობის დამადასტურებელი დოკუმენტი და სელფი.",
  },
  pending: {
    icon: Clock,
    color: "text-amber-600",
    bg: "bg-amber-50 border-amber-200",
    title: "მიმდინარეობს შემოწმება",
    description: "თქვენი დოკუმენტები გადამოწმების პროცესში. ეს ჩვეულებრივ 1–3 სამუშაო დღე სჭირდება.",
  },
  under_review: {
    icon: Clock,
    color: "text-blue-600",
    bg: "bg-blue-50 border-blue-200",
    title: "დეტალური შემოწმება",
    description: "ჩვენი გუნდი ამოწმებს თქვენს დოკუმენტებს. გთხოვთ, დაელოდოთ.",
  },
  verified: {
    icon: ShieldCheck,
    color: "text-green-600",
    bg: "bg-green-50 border-green-200",
    title: "ვერიფიცირებული",
    description: "გილოცავთ! თქვენი პროფილი წარმატებით ვერიფიცირდა. ნდობის ნიშანი ჩანს თქვენს ლისთინგებზე.",
  },
  failed: {
    icon: ShieldX,
    color: "text-red-600",
    bg: "bg-red-50 border-red-200",
    title: "ვერიფიკაცია უარყოფილია",
    description: "სამწუხაროდ, ვერიფიკაცია ვერ მოხერხდა. გთხოვთ, ხელახლა სცადოთ.",
  },
  retry_required: {
    icon: AlertCircle,
    color: "text-orange-600",
    bg: "bg-orange-50 border-orange-200",
    title: "გთხოვთ, ხელახლა ატვირთოთ",
    description: "საჭიროა დოკუმენტის ხელახლა ატვირთვა. გთხოვთ, გამოიყენოთ ნათელი, წამკითხავი ფოტო.",
  },
};

export default function VerificationCenter() {
  const { isLoading: isAuthLoading } = useAuthGuard(true);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [idImageUrl, setIdImageUrl] = useState("");
  const [selfieUrl, setSelfieUrl] = useState("");

  const { data: status, isLoading: isStatusLoading } = useGetVerificationStatus();
  const submit = useSubmitVerification();

  const statusKey = (status?.status ?? "not_started") as keyof typeof STATUS_CONFIG;
  const config = STATUS_CONFIG[statusKey] ?? STATUS_CONFIG.not_started;
  const Icon = config.icon;

  const canSubmit = idImageUrl.trim().length > 0 && selfieUrl.trim().length > 0;
  const canResubmit = ["not_started", "failed", "retry_required"].includes(statusKey);

  function handleSubmit() {
    submit.mutate(
      { data: { idImageUrl: idImageUrl || undefined, selfieUrl: selfieUrl || undefined } },
      {
        onSuccess: () => {
          toast({ title: "დოკუმენტები გაგზავნილია!", description: "გადამოწმება 1–3 სამუშაო დღეს მოითხოვს." });
          queryClient.invalidateQueries({ queryKey: ["/api/verification/status"] });
          setIdImageUrl("");
          setSelfieUrl("");
        },
        onError: () => {
          toast({ title: "შეცდომა", description: "გაგზავნა ვერ მოხერხდა. სცადეთ თავიდან.", variant: "destructive" });
        },
      }
    );
  }

  if (isAuthLoading || isStatusLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse max-w-2xl mx-auto space-y-4">
          <div className="h-32 bg-muted rounded-2xl" />
          <div className="h-64 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <PageTransition className="max-w-2xl mx-auto">
        <button
          onClick={() => setLocation("/profile")}
          className="text-sm text-muted-foreground hover:text-foreground mb-6 flex items-center gap-1 transition-colors"
        >
          ← პროფილზე დაბრუნება
        </button>

        <h1 className="text-2xl font-bold mb-6">ვერიფიკაციის ცენტრი</h1>

        {/* Status Card */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className={`p-6 mb-6 border ${config.bg}`}>
            <div className="flex items-start gap-4">
              <div className={`p-3 rounded-full ${statusKey === "verified" ? "bg-green-100" : statusKey === "pending" || statusKey === "under_review" ? "bg-amber-100/60" : statusKey === "failed" || statusKey === "retry_required" ? "bg-red-100/60" : "bg-muted"} shrink-0`}>
                <Icon className={`w-6 h-6 ${config.color}`} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-1.5">
                  <h2 className="font-bold text-lg">{config.title}</h2>
                  <StatusBadge status={status?.status ?? "not_started"} />
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{config.description}</p>
                {status?.rejectionReason && (
                  <div className="mt-3 p-3 bg-red-50 rounded-lg border border-red-100">
                    <p className="text-sm text-red-700 font-medium">მიზეზი: {status.rejectionReason}</p>
                  </div>
                )}
                {status?.verifiedAt && statusKey === "verified" && (
                  <p className="text-xs text-muted-foreground mt-2">
                    ვერიფიცირდა: {new Date(status.verifiedAt).toLocaleDateString("ka-GE")}
                  </p>
                )}
              </div>
            </div>
          </Card>
        </motion.div>

        {/* Steps guide */}
        <Card className="p-6 mb-6">
          <h3 className="font-bold mb-4">ვერიფიკაციის ნაბიჯები</h3>
          <ol className="space-y-4">
            {[
              { label: "ატვირთეთ პირადობის მოწმობა ან პასპორტის ფოტო", done: ["pending", "under_review", "verified"].includes(statusKey) },
              { label: "ატვირთეთ სელფი დოკუმენტთან ერთად", done: ["pending", "under_review", "verified"].includes(statusKey) },
              { label: "დაელოდეთ გადამოწმებას (1–3 სამუშაო დღე)", done: statusKey === "verified" },
              { label: "მიიღეთ ვერიფიცირებულის ნიშანი", done: statusKey === "verified" },
            ].map((item, i) => (
              <li key={i} className="flex items-start gap-3">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${item.done ? "bg-green-100 text-green-600" : "bg-muted text-muted-foreground"}`}>
                  {item.done ? <CheckCircle2 className="w-4 h-4" /> : <span className="text-xs font-bold">{i + 1}</span>}
                </div>
                <span className={`text-sm ${item.done ? "text-muted-foreground line-through" : "text-foreground"}`}>
                  {item.label}
                </span>
              </li>
            ))}
          </ol>
        </Card>

        {/* Upload form */}
        {canResubmit && (
          <Card className="p-6">
            <h3 className="font-bold mb-5 flex items-center gap-2">
              <Upload className="w-5 h-5 text-primary" />
              დოკუმენტების ატვირთვა
            </h3>
            <div className="space-y-5">
              <div>
                <Label className="text-base font-semibold mb-2 block">პირადობის დოკუმენტის ფოტო URL</Label>
                <Input
                  value={idImageUrl}
                  onChange={e => setIdImageUrl(e.target.value)}
                  placeholder="https://... (პასპორტი ან პირადობის მოწმობა)"
                  className="text-base h-12"
                />
                <p className="text-xs text-muted-foreground mt-1.5">
                  ატვირთეთ ფოტო ნებისმიერ image hosting სერვისზე და ჩაწერეთ URL
                </p>
              </div>
              <div>
                <Label className="text-base font-semibold mb-2 block">სელფის ფოტო URL</Label>
                <Input
                  value={selfieUrl}
                  onChange={e => setSelfieUrl(e.target.value)}
                  placeholder="https://... (სელფი დოკუმენტთან ერთად)"
                  className="text-base h-12"
                />
              </div>
              <div className="bg-muted/50 rounded-xl p-4">
                <h4 className="text-sm font-semibold mb-2">მოთხოვნები:</h4>
                <ul className="text-xs text-muted-foreground space-y-1">
                  <li>• ფოტო უნდა იყოს ნათელი და წამკითხავი</li>
                  <li>• სელფიზე სახე და დოკუმენტი ერთდროულად უნდა ჩანდეს</li>
                  <li>• მინიმალური გარჩევადობა: 800x600 პიქსელი</li>
                  <li>• ფაილის ფორმატი: JPG ან PNG</li>
                </ul>
              </div>
              <Button
                onClick={handleSubmit}
                disabled={!canSubmit || submit.isPending}
                isLoading={submit.isPending}
                className="w-full"
              >
                გაგზავნა გადამოწმებისთვის
              </Button>
            </div>
          </Card>
        )}

        {statusKey === "verified" && (
          <Card className="p-6 text-center">
            <ShieldCheck className="w-12 h-12 text-green-500 mx-auto mb-3" />
            <h3 className="font-bold text-lg mb-2">თქვენი პროფილი ვერიფიცირებულია!</h3>
            <p className="text-muted-foreground text-sm">
              ნდობის ნიშანი ჩანს ყველა თქვენს ლისთინგსა და პროფილზე.
            </p>
          </Card>
        )}
      </PageTransition>
    </AppLayout>
  );
}
