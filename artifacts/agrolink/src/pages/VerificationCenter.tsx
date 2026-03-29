import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useGetVerificationStatus } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import QRCode from "react-qr-code";
import {
  ShieldCheck, ShieldAlert, ShieldX, Clock, Upload, CheckCircle2,
  AlertCircle, Laptop, QrCode, Camera, FileImage, X, RefreshCw,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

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

function FileUploadZone({
  label,
  hint,
  accept,
  previewUrl,
  isUploading,
  onFileSelect,
  onClear,
}: {
  label: string;
  hint: string;
  accept?: string;
  previewUrl: string | null;
  isUploading: boolean;
  onFileSelect: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-foreground">{label}</p>
      {previewUrl ? (
        <div className="relative group rounded-xl overflow-hidden border border-border bg-muted aspect-video flex items-center justify-center">
          <img src={previewUrl} alt={label} className="object-contain max-h-48 w-full" />
          <button
            onClick={onClear}
            className="absolute top-2 right-2 bg-black/60 hover:bg-black/80 text-white rounded-full p-1 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-2 left-2 bg-green-500 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> მზადაა
          </div>
        </div>
      ) : (
        <button
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
          className="w-full border-2 border-dashed border-border hover:border-primary/50 rounded-xl p-6 flex flex-col items-center gap-3 transition-colors bg-muted/30 hover:bg-muted/60 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isUploading ? (
            <>
              <RefreshCw className="w-8 h-8 text-primary animate-spin" />
              <span className="text-sm text-muted-foreground">იტვირთება...</span>
            </>
          ) : (
            <>
              <FileImage className="w-8 h-8 text-muted-foreground" />
              <div className="text-center">
                <p className="text-sm font-medium text-foreground">ფაილის ასარჩევად დაჭირეთ</p>
                <p className="text-xs text-muted-foreground mt-1">{hint}</p>
              </div>
            </>
          )}
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={accept ?? "image/*"}
        className="hidden"
        onChange={e => {
          const file = e.target.files?.[0];
          if (file) onFileSelect(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function DesktopUploadTab({
  onSubmit,
  isSubmitting,
}: {
  onSubmit: () => void;
  isSubmitting: boolean;
}) {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const [idDone, setIdDone] = useState(false);
  const [selfieDone, setSelfieDone] = useState(false);
  const [idPreview, setIdPreview] = useState<string | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  const [idUploading, setIdUploading] = useState(false);
  const [selfieUploading, setSelfieUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function uploadVerificationFile(file: File, type: "id" | "selfie"): Promise<void> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("type", type);
    const res = await fetch(`${base}/api/verification/upload-image`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });
    if (!res.ok) throw new Error("Upload failed");
  }

  async function handleIdFile(file: File) {
    setIdUploading(true);
    setUploadError(null);
    setIdPreview(URL.createObjectURL(file));
    setIdDone(false);
    try {
      await uploadVerificationFile(file, "id");
      setIdDone(true);
    } catch {
      setUploadError("ფოტოს ატვირთვა ვერ მოხერხდა. სცადეთ თავიდან.");
      setIdPreview(null);
    } finally {
      setIdUploading(false);
    }
  }

  async function handleSelfieFile(file: File) {
    setSelfieUploading(true);
    setUploadError(null);
    setSelfiePreview(URL.createObjectURL(file));
    setSelfieDone(false);
    try {
      await uploadVerificationFile(file, "selfie");
      setSelfieDone(true);
    } catch {
      setUploadError("ფოტოს ატვირთვა ვერ მოხერხდა. სცადეთ თავიდან.");
      setSelfiePreview(null);
    } finally {
      setSelfieUploading(false);
    }
  }

  const canSubmit = idDone && selfieDone && !isSubmitting;

  return (
    <div className="space-y-5">
      <FileUploadZone
        label="📄 პირადობის დოკუმენტი"
        hint="JPG, PNG · პასპორტი ან პირადობის მოწმობა"
        previewUrl={idPreview}
        isUploading={idUploading}
        onFileSelect={handleIdFile}
        onClear={() => { setIdDone(false); setIdPreview(null); }}
      />
      <FileUploadZone
        label="🤳 სელფი"
        hint="JPG, PNG · სახე + დოკუმენტი ერთ ფოტოში"
        previewUrl={selfiePreview}
        isUploading={selfieUploading}
        onFileSelect={handleSelfieFile}
        onClear={() => { setSelfieDone(false); setSelfiePreview(null); }}
      />
      {uploadError && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <p className="text-sm text-red-700">{uploadError}</p>
        </div>
      )}
      <div className="bg-muted/50 rounded-xl p-4">
        <h4 className="text-sm font-semibold mb-2">მოთხოვნები:</h4>
        <ul className="text-xs text-muted-foreground space-y-1">
          <li>• ფოტო უნდა იყოს ნათელი და წამკითხავი</li>
          <li>• სელფიზე სახე და დოკუმენტი ერთდროულად უნდა ჩანდეს</li>
          <li>• ფაილის ფორმატი: JPG ან PNG</li>
        </ul>
      </div>
      <Button
        onClick={onSubmit}
        disabled={!canSubmit}
        isLoading={isSubmitting}
        className="w-full"
      >
        გაგზავნა გადამოწმებისთვის
      </Button>
    </div>
  );
}

function QrCodeTab({
  onSubmit,
  isSubmitting,
}: {
  onSubmit: (sessionToken: string) => void;
  isSubmitting: boolean;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [mobileUrl, setMobileUrl] = useState<string | null>(null);
  const [sessionStatus, setSessionStatus] = useState<{
    status: "pending" | "partial" | "complete";
    idImageUrl: string | null;
    selfieUrl: string | null;
  } | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hasSubmitted = useRef(false);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const pollSession = useCallback(async (tok: string) => {
    try {
      const res = await fetch(`/api/verification/mobile-session/${tok}`);
      if (!res.ok) {
        stopPolling();
        setSessionError("სესია ვადაგასულია. გთხოვთ, განაახლეთ QR კოდი.");
        return;
      }
      const data = await res.json();
      setSessionStatus(data);
      if (data.status === "complete" && !hasSubmitted.current) {
        stopPolling();
        hasSubmitted.current = true;
        onSubmit(tok);
      }
    } catch {
      stopPolling();
      setSessionError("კავშირის შეცდომა.");
    }
  }, [onSubmit, stopPolling]);

  async function createSession() {
    setIsCreating(true);
    setSessionError(null);
    hasSubmitted.current = false;
    try {
      const res = await fetch("/api/verification/mobile-session", { method: "POST" });
      if (!res.ok) throw new Error("Failed to create session");
      const data = await res.json();
      setToken(data.token);
      const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
      const url = `${window.location.origin}${base}/verify-mobile/${data.token}`;
      setMobileUrl(url);
      setSessionStatus({ status: "pending", idImageUrl: null, selfieUrl: null });

      pollRef.current = setInterval(() => pollSession(data.token), 3000);
    } catch {
      setSessionError("სესიის შექმნა ვერ მოხერხდა.");
    } finally {
      setIsCreating(false);
    }
  }

  useEffect(() => () => stopPolling(), [stopPolling]);

  if (!token) {
    return (
      <div className="flex flex-col items-center gap-6 py-4">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
            <QrCode className="w-8 h-8 text-primary" />
          </div>
          <h4 className="font-semibold">მობილურით ატვირთვა</h4>
          <p className="text-sm text-muted-foreground max-w-xs">
            დააჭირეთ ქვემოთ, გამოჩნდება QR კოდი. დაასკანერეთ მობილურით — გაიხსნება კამერა ფოტოების გადასაღებად.
          </p>
        </div>
        {sessionError && (
          <p className="text-sm text-destructive text-center">{sessionError}</p>
        )}
        <Button onClick={createSession} disabled={isCreating} isLoading={isCreating} className="w-full">
          <QrCode className="w-4 h-4 mr-2" />
          QR კოდის გენერირება
        </Button>
      </div>
    );
  }

  const idDone = !!sessionStatus?.idImageUrl;
  const selfieDone = !!sessionStatus?.selfieUrl;

  return (
    <div className="flex flex-col items-center gap-5">
      {sessionError ? (
        <div className="w-full space-y-3 text-center">
          <p className="text-sm text-destructive">{sessionError}</p>
          <Button variant="outline" onClick={() => { setToken(null); setMobileUrl(null); setSessionStatus(null); createSession(); }}>
            <RefreshCw className="w-4 h-4 mr-2" /> ახალი QR კოდი
          </Button>
        </div>
      ) : (
        <>
          <div className="text-center space-y-1">
            <p className="text-sm font-semibold">დაასკანერეთ QR კოდი</p>
            <p className="text-xs text-muted-foreground">კოდი 30 წუთის განმავლობაში მოქმედებს</p>
          </div>

          {mobileUrl && (
            <div className="bg-white p-4 rounded-2xl border border-border shadow-sm">
              <QRCode value={mobileUrl} size={200} />
            </div>
          )}

          <div className="w-full space-y-2">
            <p className="text-xs text-muted-foreground text-center mb-3">მობილურზე ატვირთვის სტატუსი:</p>
            <div className="flex gap-3">
              <div className={`flex-1 rounded-xl p-3 flex items-center gap-2 border transition-colors ${idDone ? "bg-green-50 border-green-200" : "bg-muted/50 border-border"}`}>
                {idDone ? <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" /> : <RefreshCw className="w-4 h-4 text-muted-foreground animate-spin shrink-0" />}
                <span className="text-xs font-medium">{idDone ? "ID ✓" : "ID — ველოდები"}</span>
              </div>
              <div className={`flex-1 rounded-xl p-3 flex items-center gap-2 border transition-colors ${selfieDone ? "bg-green-50 border-green-200" : "bg-muted/50 border-border"}`}>
                {selfieDone ? <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" /> : <RefreshCw className="w-4 h-4 text-muted-foreground animate-spin shrink-0" />}
                <span className="text-xs font-medium">{selfieDone ? "სელფი ✓" : "სელფი — ველოდები"}</span>
              </div>
            </div>
          </div>

          {sessionStatus?.status === "complete" && (
            <div className="w-full bg-green-50 border border-green-200 rounded-xl p-4 text-center">
              <CheckCircle2 className="w-8 h-8 text-green-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-green-800">ფოტოები მიღებულია! ვაგზავნით...</p>
            </div>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => { stopPolling(); setToken(null); setMobileUrl(null); setSessionStatus(null); createSession(); }}
          >
            <RefreshCw className="w-3 h-3 mr-1.5" /> ახალი QR კოდი
          </Button>
        </>
      )}
    </div>
  );
}

export default function VerificationCenter() {
  const { isLoading: isAuthLoading } = useAuthGuard(true);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"desktop" | "qr">("desktop");

  const { data: status, isLoading: isStatusLoading } = useGetVerificationStatus();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const statusKey = (status?.status ?? "not_started") as keyof typeof STATUS_CONFIG;
  const config = STATUS_CONFIG[statusKey] ?? STATUS_CONFIG.not_started;
  const Icon = config.icon;
  const canResubmit = ["not_started", "failed", "retry_required"].includes(statusKey);

  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  async function handleSubmit(options: { sessionToken?: string } = {}) {
    setIsSubmitting(true);
    try {
      const res = await fetch(`${base}/api/verification/submit`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(options),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error((errData as { error?: string }).error || "Submit failed");
      }
      toast({ title: "დოკუმენტები გაგზავნილია!", description: "გადამოწმება 1–3 სამუშაო დღეს მოითხოვს." });
      queryClient.invalidateQueries({ queryKey: ["/api/verification/status"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "გაგზავნა ვერ მოხერხდა.";
      toast({ title: "შეცდომა", description: msg, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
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

        {/* Upload section */}
        {canResubmit && (
          <Card className="p-6">
            <h3 className="font-bold mb-5 flex items-center gap-2">
              <Upload className="w-5 h-5 text-primary" />
              დოკუმენტების ატვირთვა
            </h3>

            {/* Tab switcher */}
            <div className="flex gap-2 mb-6 bg-muted/50 p-1 rounded-xl">
              <button
                onClick={() => setActiveTab("desktop")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${activeTab === "desktop" ? "bg-white shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                <Laptop className="w-4 h-4" />
                კომპიუტერიდან
              </button>
              <button
                onClick={() => setActiveTab("qr")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${activeTab === "qr" ? "bg-white shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                <Camera className="w-4 h-4" />
                QR კოდი / მობილური
              </button>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15 }}
              >
                {activeTab === "desktop" ? (
                  <DesktopUploadTab onSubmit={() => handleSubmit()} isSubmitting={isSubmitting} />
                ) : (
                  <QrCodeTab onSubmit={(tok) => handleSubmit({ sessionToken: tok })} isSubmitting={isSubmitting} />
                )}
              </motion.div>
            </AnimatePresence>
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
