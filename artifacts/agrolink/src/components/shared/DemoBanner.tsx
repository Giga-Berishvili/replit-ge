import { useState, useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

export function DemoBanner() {
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const base = import.meta.env.BASE_URL.replace(/\/$/, "");
    fetch(`${base}/api/admin/settings/demo-mode`, { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.enabled) setIsDemoMode(true); })
      .catch(() => {});
  }, []);

  if (!isDemoMode || dismissed) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[100] bg-amber-500 text-amber-950 px-4 py-2.5 flex items-center justify-center gap-3 text-sm font-semibold shadow-md">
      <AlertTriangle className="w-4 h-4 shrink-0" />
      <span>საიტი მუშაობს სატესტო (Demo) რეჟიმში — მონაცემები შეიძლება წაიშალოს</span>
      <button
        onClick={() => setDismissed(true)}
        className="ml-auto p-1 hover:bg-amber-600/30 rounded-full transition-colors"
        aria-label="დახურვა"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
