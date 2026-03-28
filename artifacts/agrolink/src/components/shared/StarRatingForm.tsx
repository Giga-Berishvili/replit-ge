import { useState } from "react";
import { Star, X } from "lucide-react";
import { Button, Card } from "@/components/ui/design-system";
import { useCreateReview } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

const REVIEW_TAGS = [
  "ხარისხი შესანიშნავია",
  "სწრაფი მიწოდება",
  "კარგი კომუნიკაცია",
  "ფასი სამართლიანია",
  "გირჩევდი",
  "ახალი პროდუქცია",
  "მოსახერხებელი",
];

interface StarRatingFormProps {
  revieweeId: string;
  revieweeName?: string;
  conversationId?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function StarRatingForm({
  revieweeId,
  revieweeName,
  conversationId,
  onSuccess,
  onCancel,
}: StarRatingFormProps) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const createReview = useCreateReview();
  const { toast } = useToast();

  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = () => {
    if (rating === 0) {
      toast({ title: "გთხოვთ, მოარჩიეთ ვარსკვლავი", variant: "destructive" });
      return;
    }
    createReview.mutate(
      {
        data: {
          revieweeId,
          rating,
          comment: comment.trim() || undefined,
          tags: selectedTags.length > 0 ? selectedTags : undefined,
          conversationId: conversationId || undefined,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "შეფასება გაიგზავნა", description: "მადლობა თქვენი გამოხმაურებისათვის!" });
          onSuccess?.();
        },
        onError: () => toast({ title: "შეცდომა", description: "ვერ გაიგზავნა შეფასება", variant: "destructive" }),
      }
    );
  };

  const ratingLabels = ["", "ცუდი", "დამაკმაყოფილებელი", "კარგი", "ძალიან კარგი", "შესანიშნავი"];

  return (
    <Card className="p-6 space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-bold text-lg">შეაფასეთ {revieweeName ? `"${revieweeName}"` : "მომხმარებელი"}</h3>
          <p className="text-sm text-muted-foreground mt-0.5">თქვენი გამოცდილება სხვებს დაეხმარება</p>
        </div>
        {onCancel && (
          <button onClick={onCancel} className="text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Stars */}
      <div className="flex flex-col items-center gap-3">
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map(star => (
            <button
              key={star}
              onClick={() => setRating(star)}
              onMouseEnter={() => setHovered(star)}
              onMouseLeave={() => setHovered(0)}
              className="transition-transform hover:scale-110 focus:outline-none"
            >
              <Star
                className={`w-10 h-10 transition-colors ${
                  star <= (hovered || rating)
                    ? "text-amber-400 fill-current"
                    : "text-muted-foreground/30"
                }`}
              />
            </button>
          ))}
        </div>
        {(hovered || rating) > 0 && (
          <p className="text-sm font-semibold text-amber-600">{ratingLabels[hovered || rating]}</p>
        )}
      </div>

      {/* Tags */}
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2">ტეგები (სურვილისამებრ)</p>
        <div className="flex flex-wrap gap-2">
          {REVIEW_TAGS.map(tag => (
            <button
              key={tag}
              onClick={() => toggleTag(tag)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                selectedTags.includes(tag)
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Comment */}
      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">კომენტარი (სურვილისამებრ)</label>
        <textarea
          className="w-full border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 min-h-[90px] resize-none"
          placeholder="გაუზიარეთ თქვენი გამოცდილება..."
          value={comment}
          onChange={e => setComment(e.target.value)}
        />
      </div>

      <div className="flex gap-3 pt-1">
        <Button
          onClick={handleSubmit}
          disabled={rating === 0 || createReview.isPending}
          className="flex-1"
        >
          {createReview.isPending ? "გაგზავნა..." : "შეფასების გაგზავნა"}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>გაუქმება</Button>
        )}
      </div>
    </Card>
  );
}
