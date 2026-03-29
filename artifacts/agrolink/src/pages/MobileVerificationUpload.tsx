import { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import { Card, Button } from "@/components/ui/design-system";
import { CheckCircle2, Camera, FileImage, ShieldCheck, AlertCircle, RefreshCw, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type SessionStatus = "pending" | "partial" | "complete";

interface SessionData {
  status: SessionStatus;
  idImageUrl: string | null;
  selfieUrl: string | null;
  expiresAt: string;
}

function FileCapture({
  label,
  sublabel,
  capture,
  previewUrl,
  isUploading,
  isDone,
  onFileSelect,
  onClear,
}: {
  label: string;
  sublabel: string;
  capture: "environment" | "user";
  previewUrl: string | null;
  isUploading: boolean;
  isDone: boolean;
  onFileSelect: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-semibold text-base">{label}</p>
          <p className="text-sm text-muted-foreground">{sublabel}</p>
        </div>
        {isDone && (
          <div className="flex items-center gap-1.5 text-green-600 bg-green-50 px-3 py-1 rounded-full border border-green-200">
            <CheckCircle2 className="w-4 h-4" />
            <span className="text-sm font-medium">ატვირთულია</span>
          </div>
        )}
      </div>

      {previewUrl && !isDone ? (
        <div className="relative rounded-2xl overflow-hidden border border-border bg-muted aspect-video flex items-center justify-center">
          <img src={previewUrl} alt={label} className="object-contain max-h-56 w-full" />
          {isUploading && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <div className="bg-white rounded-2xl p-4 flex flex-col items-center gap-2">
                <RefreshCw className="w-6 h-6 text-primary animate-spin" />
                <span className="text-sm font-medium">იტვირთება...</span>
              </div>
            </div>
          )}
          {!isUploading && (
            <button
              onClick={onClear}
              className="absolute top-3 right-3 bg-black/60 text-white rounded-full p-1.5"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : isDone ? (
        <div className="rounded-2xl bg-green-50 border border-green-200 p-4 flex items-center gap-3">
          <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" />
          <p className="text-sm text-green-800 font-medium">ფოტო წარმატებით ატვირთულია</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <button
            disabled={isUploading}
            onClick={() => {
              if (inputRef.current) {
                inputRef.current.removeAttribute("capture");
                inputRef.current.click();
              }
            }}
            className="flex flex-col items-center gap-2 border-2 border-dashed border-border hover:border-primary/50 rounded-2xl py-5 px-3 bg-muted/20 hover:bg-muted/40 transition-colors disabled:opacity-50"
          >
            <FileImage className="w-7 h-7 text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">გალერეა</span>
          </button>
          <button
            disabled={isUploading}
            onClick={() => {
              if (inputRef.current) {
                inputRef.current.setAttribute("capture", capture);
                inputRef.current.click();
              }
            }}
            className="flex flex-col items-center gap-2 border-2 border-dashed border-primary/40 hover:border-primary rounded-2xl py-5 px-3 bg-primary/5 hover:bg-primary/10 transition-colors disabled:opacity-50"
          >
            <Camera className="w-7 h-7 text-primary" />
            <span className="text-sm font-medium text-primary">კამერა</span>
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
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

export default function MobileVerificationUpload() {
  const params = useParams<{ token: string }>();
  const token = params.token;

  const [session, setSession] = useState<SessionData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [idPreview, setIdPreview] = useState<string | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState(false);
  const [uploadingSelfie, setUploadingSelfie] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    loadSession();
  }, [token]);

  async function loadSession() {
    try {
      const res = await fetch(`/api/verification/mobile-session/${token}`);
      if (!res.ok) {
        setLoadError("ბმული ვადაგასულია ან არასწორია. გთხოვთ, ახალი QR კოდი გამოიყენოთ.");
        return;
      }
      const data: SessionData = await res.json();
      setSession(data);
    } catch {
      setLoadError("კავშირის შეცდომა. გთხოვთ, სცადეთ თავიდან.");
    } finally {
      setIsLoading(false);
    }
  }

  async function requestUploadUrl(file: File): Promise<{ uploadURL: string; objectPath: string }> {
    const res = await fetch("/api/storage/uploads/request-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || "image/jpeg" }),
    });
    if (!res.ok) throw new Error("Failed to get upload URL");
    return res.json();
  }

  async function uploadFileToStorage(file: File): Promise<string> {
    const { uploadURL, objectPath } = await requestUploadUrl(file);
    const putRes = await fetch(uploadURL, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": file.type || "image/jpeg" },
    });
    if (!putRes.ok) throw new Error("Upload failed");
    return `/api/storage${objectPath}`;
  }

  async function patchSession(update: { idImageUrl?: string; selfieUrl?: string }) {
    const res = await fetch(`/api/verification/mobile-session/${token}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(update),
    });
    if (!res.ok) throw new Error("Session update failed");
    const data: SessionData = await res.json();
    setSession(prev => prev ? { ...prev, ...data } : data);
    return data;
  }

  async function handleIdFile(file: File) {
    setUploadingId(true);
    setUploadError(null);
    setIdPreview(URL.createObjectURL(file));
    try {
      const url = await uploadFileToStorage(file);
      await patchSession({ idImageUrl: url });
    } catch {
      setUploadError("ატვირთვა ვერ მოხერხდა. სცადეთ თავიდან.");
      setIdPreview(null);
    } finally {
      setUploadingId(false);
    }
  }

  async function handleSelfieFile(file: File) {
    setUploadingSelfie(true);
    setUploadError(null);
    setSelfiePreview(URL.createObjectURL(file));
    try {
      const url = await uploadFileToStorage(file);
      await patchSession({ selfieUrl: url });
    } catch {
      setUploadError("ატვირთვა ვერ მოხერხდა. სცადეთ თავიდან.");
      setSelfiePreview(null);
    } finally {
      setUploadingSelfie(false);
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <RefreshCw className="w-8 h-8 animate-spin text-primary mx-auto" />
          <p className="text-sm text-muted-foreground">იტვირთება...</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="p-6 max-w-sm w-full text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
          <div>
            <h2 className="font-bold text-lg mb-1">ბმული არ არის მოქმედი</h2>
            <p className="text-sm text-muted-foreground">{loadError}</p>
          </div>
          <p className="text-xs text-muted-foreground">
            დაბრუნდით კომპიუტერზე და გენერირეთ ახალი QR კოდი.
          </p>
        </Card>
      </div>
    );
  }

  if (session?.status === "complete") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-sm w-full"
        >
          <Card className="p-8 text-center space-y-4 bg-green-50 border-green-200">
            <ShieldCheck className="w-16 h-16 text-green-500 mx-auto" />
            <div>
              <h2 className="font-bold text-xl mb-2 text-green-800">დასრულებულია!</h2>
              <p className="text-sm text-green-700">
                ორივე ფოტო წარმატებით ატვირთულია. შეგიძლიათ დახუროთ ეს გვერდი.
              </p>
            </div>
            <p className="text-xs text-green-600">
              კომპიუტერზე ვერიფიკაცია ავტომატურად გაიგზავნება.
            </p>
          </Card>
        </motion.div>
      </div>
    );
  }

  const idDone = !!session?.idImageUrl;
  const selfieDone = !!session?.selfieUrl;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-sm mx-auto p-4 pb-10">
        {/* Header */}
        <div className="text-center py-6 space-y-1">
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
            <Camera className="w-6 h-6 text-primary" />
          </div>
          <h1 className="text-xl font-bold">ვერიფიკაციის ფოტოები</h1>
          <p className="text-sm text-muted-foreground">ატვირთეთ ორი ფოტო ვერიფიკაციისთვის</p>
        </div>

        {/* Progress */}
        <div className="flex items-center gap-2 mb-6">
          <div className={`flex-1 h-2 rounded-full ${idDone ? "bg-green-500" : "bg-muted"}`} />
          <div className={`flex-1 h-2 rounded-full ${selfieDone ? "bg-green-500" : "bg-muted"}`} />
        </div>

        {uploadError && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <p className="text-sm text-red-700">{uploadError}</p>
          </div>
        )}

        <div className="space-y-6">
          {/* ID Photo */}
          <Card className="p-4">
            <FileCapture
              label="📄 პირადობის დოკუმენტი"
              sublabel="პასპორტი ან პირადობის მოწმობა"
              capture="environment"
              previewUrl={idPreview}
              isUploading={uploadingId}
              isDone={idDone}
              onFileSelect={handleIdFile}
              onClear={() => setIdPreview(null)}
            />
          </Card>

          {/* Selfie */}
          <Card className="p-4">
            <FileCapture
              label="🤳 სელფი"
              sublabel="სახე + დოკუმენტი ერთ ფოტოში"
              capture="user"
              previewUrl={selfiePreview}
              isUploading={uploadingSelfie}
              isDone={selfieDone}
              onFileSelect={handleSelfieFile}
              onClear={() => setSelfiePreview(null)}
            />
          </Card>
        </div>

        {/* Tips */}
        <div className="mt-6 bg-muted/50 rounded-2xl p-4 space-y-2">
          <p className="text-sm font-semibold">რჩევები:</p>
          <ul className="text-xs text-muted-foreground space-y-1.5">
            <li>• დოკუმენტი სრულად უნდა ჩანდეს, ბუნდოვნობის გარეშე</li>
            <li>• სელფიზე სახე და ID ერთდროულად უნდა გამოჩნდეს</li>
            <li>• კარგი განათება მნიშვნელოვანია</li>
          </ul>
        </div>

        {/* Status bottom bar */}
        <div className="mt-6 flex gap-3">
          <div className={`flex-1 rounded-xl p-3 border text-center transition-colors ${idDone ? "bg-green-50 border-green-200" : "bg-muted/30 border-border"}`}>
            <p className="text-xs font-medium">{idDone ? "✅ ID" : "⬜ ID"}</p>
          </div>
          <div className={`flex-1 rounded-xl p-3 border text-center transition-colors ${selfieDone ? "bg-green-50 border-green-200" : "bg-muted/30 border-border"}`}>
            <p className="text-xs font-medium">{selfieDone ? "✅ სელფი" : "⬜ სელფი"}</p>
          </div>
        </div>

        {idDone && selfieDone && session?.status !== "complete" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 bg-green-50 border border-green-200 rounded-2xl p-4 text-center"
          >
            <CheckCircle2 className="w-8 h-8 text-green-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-green-800">ყველა ფოტო ატვირთულია!</p>
            <p className="text-xs text-green-700 mt-1">კომპიუტერზე ვერიფიკაცია ავტომატურად დასრულდება.</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}
