import { useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, Button } from "@/components/ui/design-system";
import { Star, CheckCircle2, Flag, Trash2, RefreshCw, ChevronDown } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

type AdminReview = {
  id: string;
  reviewerId: string;
  reviewerName: string;
  reviewerEmail: string;
  revieweeId: string;
  revieweeName: string;
  revieweeEmail: string;
  rating: number;
  comment: string | null;
  tags: string[] | null;
  moderationStatus: "pending" | "approved" | "flagged" | "removed";
  moderationNote: string | null;
  conversationId: string | null;
  createdAt: string;
};

function statusBadge(s: string) {
  switch (s) {
    case "approved": return { label: "დამტკიცებული", color: "bg-emerald-100 text-emerald-800" };
    case "pending": return { label: "მოლოდინში", color: "bg-amber-100 text-amber-800" };
    case "flagged": return { label: "მონიშნული", color: "bg-orange-100 text-orange-800" };
    case "removed": return { label: "წაშლილი", color: "bg-red-100 text-red-700" };
    default: return { label: s, color: "bg-muted text-muted-foreground" };
  }
}

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star
          key={i}
          className={`w-3.5 h-3.5 ${i <= rating ? "text-amber-400 fill-current" : "text-muted-foreground/20"}`}
        />
      ))}
    </div>
  );
}

export default function AdminReviews() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery<{ reviews: AdminReview[]; total: number }>({
    queryKey: ["admin-reviews", statusFilter],
    queryFn: async () => {
      const params = statusFilter !== "all" ? `?status=${statusFilter}` : "";
      const res = await fetch(`/api/admin/reviews${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch reviews");
      return res.json();
    },
  });

  const moderateMutation = useMutation({
    mutationFn: async ({ id, moderationStatus, moderationNote }: { id: string; moderationStatus: string; moderationNote?: string }) => {
      const res = await fetch(`/api/admin/reviews/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ moderationStatus, moderationNote }),
      });
      if (!res.ok) throw new Error("Failed to update review");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-reviews"] }),
  });

  const handleAction = (review: AdminReview, newStatus: string) => {
    moderateMutation.mutate({
      id: review.id,
      moderationStatus: newStatus,
      moderationNote: noteInputs[review.id] || undefined,
    });
  };

  const statusOptions = [
    { value: "all", label: "ყველა" },
    { value: "pending", label: "მოლოდინში" },
    { value: "approved", label: "დამტკიცებული" },
    { value: "flagged", label: "მონიშნული" },
    { value: "removed", label: "წაშლილი" },
  ];

  return (
    <AdminLayout title="შეფასებების მოდერაცია">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">შეფასებების მოდერაცია</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {data?.total ?? 0} შეფასება სულ
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => refetch()} className="gap-2">
            <RefreshCw className="w-4 h-4" />
            განახლება
          </Button>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 flex-wrap">
          {statusOptions.map(opt => (
            <button
              key={opt.value}
              onClick={() => setStatusFilter(opt.value)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all ${
                statusFilter === opt.value
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">ჩატვირთვა...</div>
        ) : !data?.reviews?.length ? (
          <Card className="p-12 text-center">
            <Star className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">შეფასებები ვერ მოიძებნა</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {data.reviews.map(review => {
              const badge = statusBadge(review.moderationStatus);
              const isExpanded = expandedId === review.id;
              const isPending = moderateMutation.isPending;

              return (
                <Card key={review.id} className="overflow-hidden">
                  <div
                    className="p-4 flex items-start gap-4 cursor-pointer hover:bg-muted/30 transition-colors"
                    onClick={() => setExpandedId(isExpanded ? null : review.id)}
                  >
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-3 flex-wrap">
                        <Stars rating={review.rating} />
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${badge.color}`}>
                          {badge.label}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(review.createdAt), "dd MMM yyyy, HH:mm")}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium">{review.reviewerName}</span>
                        <span className="text-muted-foreground">→</span>
                        <span className="font-medium">{review.revieweeName}</span>
                      </div>
                      {review.comment && (
                        <p className="text-sm text-muted-foreground line-clamp-2">{review.comment}</p>
                      )}
                      {review.tags && review.tags.length > 0 && (
                        <div className="flex gap-1.5 flex-wrap">
                          {review.tags.map(tag => (
                            <span key={tag} className="text-xs bg-muted px-2 py-0.5 rounded-full">{tag}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-muted-foreground transition-transform shrink-0 mt-1 ${isExpanded ? "rotate-180" : ""}`}
                    />
                  </div>

                  {isExpanded && (
                    <div className="border-t border-border bg-muted/20 p-4 space-y-4">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">მიმომხილველი</p>
                          <p className="font-medium">{review.reviewerName}</p>
                          <p className="text-muted-foreground text-xs">{review.reviewerEmail}</p>
                          <p className="text-muted-foreground text-xs font-mono">{review.reviewerId}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">შეფასებული</p>
                          <p className="font-medium">{review.revieweeName}</p>
                          <p className="text-muted-foreground text-xs">{review.revieweeEmail}</p>
                          <p className="text-muted-foreground text-xs font-mono">{review.revieweeId}</p>
                        </div>
                      </div>

                      {review.comment && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">კომენტარი</p>
                          <p className="text-sm bg-background border border-border rounded-lg px-3 py-2">{review.comment}</p>
                        </div>
                      )}

                      {review.moderationNote && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">ადმინის შენიშვნა</p>
                          <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{review.moderationNote}</p>
                        </div>
                      )}

                      <div>
                        <p className="text-xs text-muted-foreground mb-1.5">შენიშვნა (სურვილისამებრ)</p>
                        <textarea
                          className="w-full border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 min-h-[60px] resize-none"
                          placeholder="ადმინის შენიშვნა..."
                          value={noteInputs[review.id] ?? ""}
                          onChange={e => setNoteInputs(prev => ({ ...prev, [review.id]: e.target.value }))}
                          onClick={e => e.stopPropagation()}
                        />
                      </div>

                      <div className="flex gap-2 flex-wrap">
                        {review.moderationStatus !== "approved" && (
                          <Button
                            size="sm"
                            onClick={() => handleAction(review, "approved")}
                            disabled={isPending}
                            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white border-transparent"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            დამტკიცება
                          </Button>
                        )}
                        {review.moderationStatus !== "flagged" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleAction(review, "flagged")}
                            disabled={isPending}
                            className="gap-1.5 border border-orange-300 text-orange-700 hover:bg-orange-50"
                          >
                            <Flag className="w-3.5 h-3.5" />
                            მონიშვნა
                          </Button>
                        )}
                        {review.moderationStatus !== "removed" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleAction(review, "removed")}
                            disabled={isPending}
                            className="gap-1.5 border border-red-300 text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            წაშლა
                          </Button>
                        )}
                        {review.moderationStatus !== "pending" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleAction(review, "pending")}
                            disabled={isPending}
                            className="gap-1.5 text-muted-foreground hover:text-foreground"
                          >
                            მოლოდინში დაბრუნება
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
