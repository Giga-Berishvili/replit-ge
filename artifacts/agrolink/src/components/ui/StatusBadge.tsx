import { Badge } from "@/components/ui/design-system";

type StatusType = "pending" | "verified" | "failed" | "retry_required" | "under_review" | "not_started" | string;

export function StatusBadge({ status, type = "verification" }: { status: StatusType, type?: "verification" | "listing" }) {
  if (type === "verification") {
    switch (status) {
      case "verified":
        return <Badge variant="success">ვერიფიცირებული</Badge>;
      case "pending":
      case "under_review":
        return <Badge variant="warning">მიმდინარეობს განხილვა</Badge>;
      case "failed":
      case "retry_required":
        return <Badge variant="danger">დაბლოკილია / თავიდან სცადეთ</Badge>;
      default:
        return <Badge variant="outline">არ არის დაწყებული</Badge>;
    }
  }

  // Listing statuses
  switch (status) {
    case "published":
      return <Badge variant="success">აქტიური</Badge>;
    case "pending_review":
      return <Badge variant="warning">განხილვაშია</Badge>;
    case "draft":
      return <Badge variant="outline">მონახაზი</Badge>;
    case "rejected":
      return <Badge variant="danger">უარყოფილია</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}
