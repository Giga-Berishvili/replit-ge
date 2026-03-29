import { useState, useEffect, useRef, useCallback } from "react";
import { useRoute, Link } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Input, Button, Card } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import {
  useGetConversation,
  useGetMessages,
  getGetMessagesQueryKey,
  useReviewEligibility,
} from "@workspace/api-client-react";
import {
  Send, ArrowLeft, FileText, Circle, ShieldCheck, Paperclip,
  File as FileIcon, ImageIcon, Check, CheckCheck, X, Package, Star,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useChatWebSocket, type WSMessage } from "@/hooks/use-websocket";
import ProposalModal from "@/components/shared/ProposalModal";
import { ProposalCard } from "@/components/shared/ProposalCard";
import { StarRatingForm } from "@/components/shared/StarRatingForm";
import { useLocation } from "wouter";
import { formatDistanceToNow } from "date-fns";

type AttachmentPayload = { url: string; fileName?: string; fileType?: string; fileSize?: string };

async function uploadFile(file: File): Promise<AttachmentPayload> {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const res = await fetch(`${base}/api/storage/uploads/request-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
    credentials: "include",
  });
  if (!res.ok) throw new Error("Upload URL request failed");
  const { uploadURL, objectPath } = await res.json() as { uploadURL: string; objectPath: string };
  await fetch(uploadURL, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type },
  });
  return {
    url: `/api/storage${objectPath}`,
    fileName: file.name,
    fileType: file.type,
    fileSize: String(file.size),
  };
}

const REVIEW_DISMISS_KEY = (convId: string) => `review_dismissed_${convId}`;
const REVIEW_THRESHOLD = 5;

export default function ChatDetail() {
  const [, params] = useRoute("/messages/:id");
  const { userProfile, isLoading: isAuthLoading } = useAuthGuard(true);
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const [msgContent, setMsgContent] = useState("");
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [showContractModal, setShowContractModal] = useState(false);
  const [showRatingForm, setShowRatingForm] = useState(false);
  const [ratingDismissed, setRatingDismissed] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<AttachmentPayload | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: chat, isLoading: isChatLoading } = useGetConversation(params?.id || "", {
    query: { enabled: !!params?.id },
  });

  const { data: msgsData, refetch: refetchMessages } = useGetMessages(
    params?.id || "",
    undefined,
    { query: { enabled: !!params?.id } }
  );

  const handleWSMessage = useCallback((msg: WSMessage) => {
    if (msg.type === "new_message" || msg.type === "message_sent") {
      refetchMessages();
      queryClient.invalidateQueries({ queryKey: getGetMessagesQueryKey(params?.id || "") });
    }
    if (msg.type === "read_receipt" && msg.conversationId === params?.id) {
      queryClient.setQueryData(
        getGetMessagesQueryKey(params?.id || ""),
        (old: unknown) => {
          if (!old || typeof old !== "object") return old;
          const data = old as { messages?: Array<{ id: string; isRead?: boolean }> };
          const readSet = new Set((msg.messageIds as string[]) ?? []);
          return {
            ...data,
            messages: data.messages?.map(m => readSet.has(m.id) ? { ...m, isRead: true } : m),
          };
        }
      );
    }
    if (msg.type === "typing" && msg.userId !== userProfile?.id) {
      setTypingUser(msg.userName as string || "...");
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => setTypingUser(null), 2500);
    }
  }, [refetchMessages, queryClient, params?.id, userProfile?.id]);

  const { connected, sendMessage, sendTyping } = useChatWebSocket(params?.id, handleWSMessage);

  const isFarmer = userProfile?.role === "farmer";

  // Other party's userId for profile links and review
  const otherUserId = chat
    ? (isFarmer ? chat.restaurantId : chat.farmerId)
    : null;

  // Eligibility check for BOTH farmer and restaurant
  const { data: ratingEligibility } = useReviewEligibility(
    params?.id ?? null,
    otherUserId ?? null,
  );

  const messages = msgsData?.messages ?? [];
  const msgCount = messages.filter(m => m.messageType === "text" || m.messageType === "file").length;
  const shouldAutoPromptReview = !!(
    ratingEligibility?.eligible &&
    msgCount >= REVIEW_THRESHOLD &&
    !ratingDismissed &&
    !showRatingForm
  );

  // Check localStorage dismiss flag once chat loads
  useEffect(() => {
    if (params?.id) {
      const dismissed = localStorage.getItem(REVIEW_DISMISS_KEY(params.id));
      if (dismissed) setRatingDismissed(true);
    }
  }, [params?.id]);

  // Auto-show review prompt when threshold is crossed
  useEffect(() => {
    if (shouldAutoPromptReview) {
      setShowRatingForm(true);
    }
  }, [shouldAutoPromptReview]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgsData?.messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!params?.id) return;
    const text = msgContent.trim();
    if (!text && !pendingAttachment) return;

    if (connected) {
      if (pendingAttachment) {
        sendMessage(text || pendingAttachment.fileName || "📎 ფაილი", "file", [pendingAttachment]);
        setPendingAttachment(null);
      } else {
        sendMessage(text);
      }
      setMsgContent("");
    } else {
      try {
        const base = import.meta.env.BASE_URL.replace(/\/$/, "");
        const res = await fetch(`${base}/api/conversations/${params.id}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ content: text || (pendingAttachment?.fileName ?? "📎 ფაილი") }),
        });
        if (res.ok) {
          setMsgContent("");
          setPendingAttachment(null);
          refetchMessages();
        }
      } catch {
        // silent — WS will retry
      }
    }
  };

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMsgContent(e.target.value);
    sendTyping();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const att = await uploadFile(file);
      setPendingAttachment(att);
    } catch {
      alert("ფაილის ატვირთვა ვერ მოხერხდა");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDismissReview = () => {
    if (params?.id) {
      localStorage.setItem(REVIEW_DISMISS_KEY(params.id), "1");
    }
    setRatingDismissed(true);
    setShowRatingForm(false);
  };

  const handleReviewSuccess = () => {
    setShowRatingForm(false);
    setRatingDismissed(true);
    if (params?.id) localStorage.setItem(REVIEW_DISMISS_KEY(params.id), "1");
    queryClient.invalidateQueries({ queryKey: ["reviews", "eligibility"] });
  };

  if (isAuthLoading || isChatLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-4 max-w-4xl mx-auto h-[80vh] flex flex-col">
          <div className="h-20 bg-muted rounded-2xl" />
          <div className="flex-1 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  if (!chat) return null;

  const otherName = isFarmer ? chat.restaurantName : chat.farmerName;

  return (
    <AppLayout>
      <PageTransition className="max-w-4xl mx-auto h-[calc(100vh-120px)] flex flex-col">

        {/* Chat Header */}
        <Card className="p-4 flex items-center justify-between rounded-2xl mb-3 shrink-0 shadow-sm border-border/60">
          <div className="flex items-center gap-3">
            <Link href="/messages" className="p-2 hover:bg-muted rounded-full transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            {/* Avatar → clickable to public profile */}
            <Link href={otherUserId ? `/users/${otherUserId}` : "#"}>
              <div className="w-11 h-11 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-lg shrink-0 hover:bg-primary/20 transition-colors cursor-pointer">
                {otherName?.charAt(0) || "U"}
              </div>
            </Link>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                {/* Name → clickable to public profile */}
                <Link href={otherUserId ? `/users/${otherUserId}` : "#"}>
                  <h2 className="font-bold text-base leading-tight hover:text-primary transition-colors cursor-pointer">
                    {otherName}
                  </h2>
                </Link>
                {!isFarmer && chat.farmerVerified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                    <ShieldCheck className="w-3 h-3" /> ვერიფ.
                  </span>
                )}
                {isFarmer && chat.restaurantName && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium">
                    <ShieldCheck className="w-3 h-3" /> ბიზნეს
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <Circle className={`w-2 h-2 fill-current ${connected ? "text-emerald-500" : "text-muted-foreground"}`} />
                <span className="text-xs text-muted-foreground">
                  {connected ? "დაკავშირებული" : "გათიშული"}
                </span>
                {chat.listingId && (
                  <>
                    <span className="text-muted-foreground/40">·</span>
                    <Link href={`/listings/${chat.listingId}`} className="text-xs text-primary hover:underline font-medium">
                      განცხადება
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex gap-2 shrink-0">
            {ratingEligibility?.eligible && (
              <Button
                variant="outline"
                size="sm"
                className="hidden sm:flex gap-2"
                onClick={() => setShowRatingForm(v => !v)}
              >
                <Star className="w-4 h-4" /> შეფასება
              </Button>
            )}
            {!isFarmer && (
              <Button
                variant="outline"
                size="sm"
                className="hidden sm:flex gap-2"
                onClick={() => setShowContractModal(true)}
              >
                <FileText className="w-4 h-4" /> შეთავაზება
              </Button>
            )}
          </div>
        </Card>

        {/* Review form — shown for BOTH farmer and restaurant when eligible */}
        {showRatingForm && ratingEligibility?.eligible && otherUserId && (
          <div className="shrink-0 mb-2">
            <StarRatingForm
              revieweeId={otherUserId}
              revieweeName={otherName ?? undefined}
              conversationId={chat.id}
              onSuccess={handleReviewSuccess}
              onCancel={handleDismissReview}
            />
          </div>
        )}

        {/* Auto-prompt banner — appears once when threshold is crossed */}
        {!showRatingForm && ratingEligibility?.eligible && msgCount >= REVIEW_THRESHOLD && !ratingDismissed && (
          <div className="shrink-0 mb-2 flex items-center gap-3 px-4 py-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-sm">
            <Star className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="flex-1 text-amber-800 dark:text-amber-300">
              გსურთ შეაფასოთ <strong>{otherName}</strong>?
            </span>
            <Button size="sm" variant="outline" className="border-amber-400 text-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/30" onClick={() => setShowRatingForm(true)}>
              შეფასება
            </Button>
            <button onClick={handleDismissReview} className="text-amber-400 hover:text-amber-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Pinned Product Context Banner */}
        {(() => {
          const listingName = (chat as { listingName?: string | null }).listingName;
          return chat.listingId && listingName ? (
            <Link href={`/listings/${chat.listingId}`}>
              <div className="flex items-center gap-2 px-4 py-2.5 bg-primary/5 border border-primary/20 rounded-xl mb-1 hover:bg-primary/10 transition-colors shrink-0">
                <Package className="w-4 h-4 text-primary shrink-0" />
                <span className="text-xs font-medium text-primary truncate">{listingName}</span>
                <span className="text-xs text-muted-foreground ml-auto shrink-0">განცხადება →</span>
              </div>
            </Link>
          ) : null;
        })()}

        {/* Message List */}
        <Card className="flex-1 overflow-y-auto p-4 sm:p-6 mb-3 bg-muted/20 flex flex-col gap-3 border-border/60 rounded-2xl">
          {!messages.length ? (
            <div className="m-auto text-center text-muted-foreground">
              <p className="text-sm">დაიწყეთ მიმოწერა.</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMe = msg.senderId === userProfile?.id;
              const isSystem = msg.messageType === "system" || msg.messageType === "contract_action";
              const msgAttachments = (msg.attachments ?? []) as Array<{ url?: string; fileName?: string; fileType?: string }>;

              if (msg.messageType === "contract_action") {
                const isUuid = /^[0-9a-f-]{36}$/.test(msg.content?.trim() || "");
                if (isUuid && userProfile?.id) {
                  return (
                    <div key={msg.id} className={`flex my-2 ${isMe ? "justify-end" : "justify-start"}`}>
                      <ProposalCard contractId={msg.content.trim()} currentUserId={userProfile.id} compact={false} />
                    </div>
                  );
                }
                return (
                  <div key={msg.id} className="flex justify-center my-2">
                    <div className="flex items-center gap-2 px-4 py-2 bg-primary/5 border border-primary/20 rounded-full text-xs text-primary font-medium max-w-sm text-center">
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      {msg.content}
                    </div>
                  </div>
                );
              }

              if (isSystem) {
                return (
                  <div key={msg.id} className="flex justify-center my-2">
                    <div className="flex items-center gap-2 px-4 py-2 bg-primary/5 border border-primary/20 rounded-full text-xs text-primary font-medium max-w-sm text-center">
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      {msg.content}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col max-w-[78%] ${isMe ? "self-end items-end" : "self-start items-start"}`}
                >
                  <div
                    className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                      isMe
                        ? "bg-primary text-primary-foreground rounded-tr-sm shadow-md shadow-primary/10"
                        : "bg-card border border-border shadow-sm rounded-tl-sm"
                    }`}
                  >
                    {msgAttachments.map((att, i) => {
                      const isImage = att.fileType?.startsWith("image/");
                      return isImage ? (
                        <a key={i} href={att.url} target="_blank" rel="noopener noreferrer" className="block mb-2">
                          <img src={att.url} alt={att.fileName || "სურათი"} className="max-w-[220px] rounded-xl" />
                        </a>
                      ) : (
                        <a
                          key={i}
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`flex items-center gap-2 mb-2 text-xs underline underline-offset-2 ${isMe ? "text-primary-foreground/80" : "text-primary"}`}
                        >
                          <FileIcon className="w-3.5 h-3.5 shrink-0" />
                          {att.fileName || "ფაილი"}
                        </a>
                      );
                    })}
                    {msg.content && msg.content !== (msgAttachments[0]?.fileName ?? "") && (
                      <span>{msg.content}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 mt-1 px-1">
                    <span className="text-[10px] text-muted-foreground">
                      {formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}
                    </span>
                    {isMe && (
                      msg.isRead
                        ? <CheckCheck className="w-3 h-3 text-primary/60" />
                        : <Check className="w-3 h-3 text-muted-foreground/50" />
                    )}
                  </div>
                </div>
              );
            })
          )}

          {typingUser && (
            <div className="self-start flex items-center gap-2 px-4 py-2.5 bg-card border border-border rounded-2xl rounded-tl-sm shadow-sm">
              <span className="text-xs text-muted-foreground italic">{typingUser} წერს</span>
              <span className="flex gap-0.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50 animate-bounce"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </Card>

        {/* Pending attachment preview */}
        {pendingAttachment && (
          <div className="mb-2 flex items-center gap-2 px-3 py-2 bg-primary/5 border border-primary/20 rounded-xl text-sm">
            {pendingAttachment.fileType?.startsWith("image/")
              ? <ImageIcon className="w-4 h-4 text-primary shrink-0" />
              : <FileIcon className="w-4 h-4 text-primary shrink-0" />
            }
            <span className="flex-1 truncate text-xs font-medium">{pendingAttachment.fileName}</span>
            <button onClick={() => setPendingAttachment(null)} className="p-0.5 hover:bg-muted rounded-full">
              <X className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          </div>
        )}

        {/* Mobile proposal button */}
        {!isFarmer && (
          <Button
            variant="outline"
            size="sm"
            className="sm:hidden mb-2 gap-2 self-start"
            onClick={() => setShowContractModal(true)}
          >
            <FileText className="w-4 h-4" /> შეთავაზების გაგზავნა
          </Button>
        )}

        {/* Input Area */}
        <form onSubmit={handleSend} className="flex gap-2 shrink-0">
          <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChange} accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-14 w-14 shrink-0 rounded-2xl"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            title="ფაილის მიმაგრება"
          >
            <Paperclip className={`w-5 h-5 ${isUploading ? "animate-spin opacity-50" : ""}`} />
          </Button>
          <Input
            value={msgContent}
            onChange={handleTyping}
            placeholder={pendingAttachment ? "შენიშვნა ფაილთან (სურვილისამებრ)..." : "დაწერეთ შეტყობინება..."}
            className="flex-1 rounded-2xl h-14 bg-card"
          />
          <Button
            type="submit"
            size="icon"
            className="h-14 w-14 shrink-0 rounded-2xl"
            disabled={(!msgContent.trim() && !pendingAttachment) || isUploading}
            title={!connected ? "HTTP-ით გაიგზავნება..." : undefined}
          >
            <Send className={`w-5 h-5 ${!connected ? "opacity-50" : ""}`} />
          </Button>
        </form>

      </PageTransition>

      {showContractModal && (
        <ProposalModal
          conversationId={params?.id || ""}
          listingId={chat.listingId ?? undefined}
          farmerName={chat.farmerName || "ფერმერი"}
          onClose={() => setShowContractModal(false)}
          onProposalCreated={(id) => {
            setShowContractModal(false);
            setLocation(`/contracts/${id}`);
          }}
        />
      )}
    </AppLayout>
  );
}
