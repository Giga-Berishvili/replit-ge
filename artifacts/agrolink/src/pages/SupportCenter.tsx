import { useState, useRef } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import {
  useGetSupportTickets, useCreateSupportTicket, useCreateVerificationAppeal,
  getSupportTicketsQueryKey, useGetVerificationStatus,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { LifeBuoy, Plus, X, Clock, CheckCircle2, AlertCircle, FileText, ChevronRight, Paperclip, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const STATUS_LABELS: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  open: { label: "ღია", icon: <Clock className="w-4 h-4" />, color: "text-amber-600 bg-amber-50" },
  under_review: { label: "განხილვაში", icon: <AlertCircle className="w-4 h-4" />, color: "text-blue-600 bg-blue-50" },
  resolved: { label: "გადაჭრილი", icon: <CheckCircle2 className="w-4 h-4" />, color: "text-emerald-600 bg-emerald-50" },
  closed: { label: "დახურული", icon: <X className="w-4 h-4" />, color: "text-muted-foreground bg-muted" },
};

export default function SupportCenter() {
  const { userProfile, isLoading } = useAuthGuard(true);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [showNewTicket, setShowNewTicket] = useState(false);
  const [showAppeal, setShowAppeal] = useState(false);
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketDesc, setTicketDesc] = useState("");
  const [appealReason, setAppealReason] = useState("");
  const [appealDocUrls, setAppealDocUrls] = useState<string[]>([]);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const appealFileRef = useRef<HTMLInputElement>(null);

  const { data: ticketsData, isLoading: isTicketsLoading } = useGetSupportTickets({ query: { enabled: !!userProfile } });
  const { data: verifStatus } = useGetVerificationStatus({ query: { enabled: !!userProfile } });
  const createTicket = useCreateSupportTicket();
  const createAppeal = useCreateVerificationAppeal();

  const handleCreateTicket = () => {
    if (!ticketSubject.trim() || !ticketDesc.trim()) return;
    createTicket.mutate({ subject: ticketSubject, description: ticketDesc }, {
      onSuccess: () => {
        toast({ title: "ტიკეტი გაიგზავნა", description: "მალე დაგიკავშირდებით." });
        queryClient.invalidateQueries({ queryKey: getSupportTicketsQueryKey() });
        setTicketSubject(""); setTicketDesc(""); setShowNewTicket(false);
      },
      onError: () => toast({ title: "შეცდომა", variant: "destructive" }),
    });
  };

  const handleUploadDoc = async (file: File) => {
    if (appealDocUrls.length >= 5) {
      toast({ title: "მაქსიმუმ 5 დოკუმენტი", variant: "destructive" });
      return;
    }
    setIsUploadingDoc(true);
    try {
      const base = import.meta.env.BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${base}/api/storage/uploads/request-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Upload URL request failed");
      const { uploadURL, objectPath } = await res.json() as { uploadURL: string; objectPath: string };
      await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      const publicUrl = `${base}/api/storage${objectPath}`;
      setAppealDocUrls(prev => [...prev, publicUrl]);
      toast({ title: "დოკუმენტი ატვირთულია" });
    } catch {
      toast({ title: "ატვირთვის შეცდომა", variant: "destructive" });
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const handleCreateAppeal = () => {
    if (appealReason.length < 20) return;
    createAppeal.mutate({
      reason: appealReason,
      documentUrls: appealDocUrls.length > 0 ? appealDocUrls : undefined,
    }, {
      onSuccess: () => {
        toast({ title: "საჩივარი გაიგზავნა", description: "განხილვა 2-3 სამუშაო დღეში." });
        setAppealReason(""); setAppealDocUrls([]); setShowAppeal(false);
      },
      onError: () => toast({ title: "შეცდომა", variant: "destructive" }),
    });
  };

  const tickets = ticketsData?.tickets ?? [];
  const canAppeal = verifStatus?.status === "failed" || verifStatus?.status === "retry_required";

  if (isLoading) {
    return (
      <AppLayout>
        <div className="space-y-6 animate-pulse max-w-3xl mx-auto">
          <div className="h-8 bg-muted rounded-xl w-48" />
          <div className="h-40 bg-muted rounded-2xl" />
          <div className="h-64 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <PageTransition>
        <div className="max-w-3xl mx-auto space-y-8">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <LifeBuoy className="w-6 h-6 text-primary" /> მხარდაჭერის ცენტრი
            </h1>
            <p className="text-muted-foreground text-sm mt-1">გამოგვიგზავნეთ მოთხოვნა ან გააგრძელეთ ვერიფიკაციის საჩივარი</p>
          </div>

          {/* Verification Appeal */}
          {canAppeal && (
            <Card className="p-6 border-amber-200 bg-amber-50">
              <div className="flex items-start gap-4">
                <AlertCircle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="font-bold text-amber-900">ვერიფიკაცია ვერ გაიარეთ</h3>
                  <p className="text-sm text-amber-800 mt-1">
                    {verifStatus?.rejectionReason || "ვერიფიკაცია უარყოფილია. შეგიძლიათ შეიტანოთ საჩივარი."}
                  </p>
                  {!showAppeal ? (
                    <Button variant="outline" size="sm" className="mt-3 border-amber-300 text-amber-800 hover:bg-amber-100"
                      onClick={() => setShowAppeal(true)}>
                      საჩივრის შეტანა
                    </Button>
                  ) : (
                    <div className="mt-3 space-y-3">
                      <textarea
                        className="w-full border border-amber-300 rounded-xl p-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 min-h-[100px] resize-none"
                        placeholder="დეტალურად აღწერეთ, რატომ უნდა გადაიხედოს გადაწყვეტილება... (მინ. 20 სიმბოლო)"
                        value={appealReason}
                        onChange={e => setAppealReason(e.target.value)}
                      />

                      {/* Document re-upload */}
                      <div>
                        <p className="text-xs font-medium text-amber-800 mb-1.5">დამხმარე დოკუმენტები (სურვილისამებრ, მაქს. 5)</p>
                        <div className="flex flex-wrap gap-2 mb-2">
                          {appealDocUrls.map((url, idx) => (
                            <div key={idx} className="flex items-center gap-1.5 bg-white border border-amber-300 rounded-lg px-2 py-1 text-xs text-amber-800">
                              <FileText className="w-3 h-3" />
                              <span>დოკუმენტი {idx + 1}</span>
                              <button onClick={() => setAppealDocUrls(prev => prev.filter((_, i) => i !== idx))} className="ml-1 text-amber-600 hover:text-red-500">
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                        <input
                          ref={appealFileRef}
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={e => {
                            const file = e.target.files?.[0];
                            if (file) handleUploadDoc(file);
                            e.target.value = "";
                          }}
                        />
                        {appealDocUrls.length < 5 && (
                          <button
                            onClick={() => appealFileRef.current?.click()}
                            disabled={isUploadingDoc}
                            className="flex items-center gap-2 text-xs text-amber-700 hover:text-amber-900 border border-dashed border-amber-300 rounded-lg px-3 py-2 hover:bg-amber-50 transition-colors disabled:opacity-50"
                          >
                            {isUploadingDoc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Paperclip className="w-3.5 h-3.5" />}
                            {isUploadingDoc ? "ატვირთვა..." : "დოკუმენტის დამატება"}
                          </button>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <Button size="sm" onClick={handleCreateAppeal} disabled={appealReason.length < 20 || createAppeal.isPending}>
                          {createAppeal.isPending ? "გაგზავნა..." : "გაგზავნა"}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => { setShowAppeal(false); setAppealDocUrls([]); }}>გაუქმება</Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          )}

          {/* New Ticket Button */}
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold">ჩემი ტიკეტები ({tickets.length})</h2>
            <Button onClick={() => setShowNewTicket(true)} size="sm" className="flex items-center gap-2">
              <Plus className="w-4 h-4" /> ახალი ტიკეტი
            </Button>
          </div>

          {/* New Ticket Form */}
          {showNewTicket && (
            <Card className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-bold">ახალი მოთხოვნა</h3>
                <button onClick={() => setShowNewTicket(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-3">
                <input
                  className="w-full border border-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="სათაური"
                  value={ticketSubject}
                  onChange={e => setTicketSubject(e.target.value)}
                />
                <textarea
                  className="w-full border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 min-h-[120px] resize-none"
                  placeholder="დეტალურად აღწერეთ პრობლემა..."
                  value={ticketDesc}
                  onChange={e => setTicketDesc(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button onClick={handleCreateTicket} disabled={!ticketSubject.trim() || !ticketDesc.trim() || createTicket.isPending}>
                    {createTicket.isPending ? "გაგზავნა..." : "გაგზავნა"}
                  </Button>
                  <Button variant="ghost" onClick={() => setShowNewTicket(false)}>გაუქმება</Button>
                </div>
              </div>
            </Card>
          )}

          {/* Ticket List */}
          {isTicketsLoading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2].map(i => <div key={i} className="h-24 bg-muted rounded-2xl" />)}
            </div>
          ) : tickets.length === 0 ? (
            <Card className="flex flex-col items-center text-center py-16 gap-4">
              <LifeBuoy className="w-12 h-12 text-muted-foreground/30" />
              <div>
                <p className="font-semibold">ტიკეტები არ გაქვთ</p>
                <p className="text-sm text-muted-foreground mt-1">შეგიძლიათ შეგვატყობინოთ ნებისმიერი პრობლემის შესახებ</p>
              </div>
            </Card>
          ) : (
            <div className="space-y-3">
              {tickets.map(ticket => {
                const s = STATUS_LABELS[ticket.status] ?? STATUS_LABELS.open;
                return (
                  <Card key={ticket.id} className="p-5 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-sm">{ticket.subject}</h3>
                          <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${s.color}`}>
                            {s.icon} {s.label}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{ticket.description}</p>
                        {ticket.adminNote && (
                          <div className="mt-2 p-2 bg-primary/5 rounded-lg text-xs text-primary">
                            <strong>პასუხი:</strong> {ticket.adminNote}
                          </div>
                        )}
                        <p className="text-[10px] text-muted-foreground mt-2">
                          {formatDistanceToNow(new Date(ticket.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* FAQ */}
          <Card className="p-6">
            <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" /> ხშირი კითხვები
            </h2>
            <div className="space-y-3">
              {[
                { q: "როგორ გავიარო ვერიფიკაცია?", a: "ვერიფიკაციის ცენტრში ატვირთეთ პირადობის მოწმობა და სელფი." },
                { q: "რა ხდება კონტრაქტის გაფუჭების შემთხვევაში?", a: "დაგვიკავშირდით ტიკეტის მეშვეობით და ჩვენი გუნდი დაეხმარება." },
                { q: "შეგიძლია გავაუქმო განცხადება?", a: "დიახ, ჩემი განცხადებების სექციიდან." },
              ].map(({ q, a }) => (
                <details key={q} className="group border-b border-border/60 pb-3 last:border-0 last:pb-0">
                  <summary className="flex items-center justify-between cursor-pointer font-medium text-sm py-1 list-none">
                    {q}
                    <ChevronRight className="w-4 h-4 text-muted-foreground transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="text-sm text-muted-foreground mt-2">{a}</p>
                </details>
              ))}
            </div>
          </Card>
        </div>
      </PageTransition>
    </AppLayout>
  );
}
