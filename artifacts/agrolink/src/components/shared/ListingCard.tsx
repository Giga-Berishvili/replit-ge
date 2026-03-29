import { useState, useEffect } from "react";
import { Link } from "wouter";
import { MapPin, ShieldCheck, Star, Heart, Truck } from "lucide-react";
import { Badge } from "@/components/ui/design-system";
import type { ListingSummary } from "@workspace/api-client-react";
import { useSaveListing, useUnsaveListing } from "@workspace/api-client-react";
import { useAuth } from "@workspace/replit-auth-web";
import { cn } from "@/components/ui/design-system";
import { useBehaviorTracker } from "@/hooks/use-behavior-tracker";
import { TrustScoreBadge } from "./TrustScoreBadge";

export function ListingCard({
  listing,
  savedListingIds,
}: {
  listing: ListingSummary;
  savedListingIds?: Set<string>;
}) {
  const imageUrl =
    listing.thumbnailUrl ||
    "https://images.unsplash.com/photo-1595856317585-6134a6e3557e?w=800&h=600&fit=crop";
  const { user } = useAuth();
  const [isSaved, setIsSaved] = useState(savedListingIds?.has(listing.id) ?? false);
  const { track } = useBehaviorTracker();

  useEffect(() => {
    if (savedListingIds !== undefined) setIsSaved(savedListingIds.has(listing.id));
  }, [savedListingIds, listing.id]);

  const saveListing = useSaveListing();
  const unsaveListing = useUnsaveListing();

  const handleSaveToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return;
    if (isSaved) {
      setIsSaved(false);
      unsaveListing.mutate({ listingId: listing.id }, { onError: () => setIsSaved(true) });
    } else {
      setIsSaved(true);
      saveListing.mutate({ listingId: listing.id }, { onError: () => setIsSaved(false) });
      track({
        eventType: "save_listing",
        listingId: listing.id,
        categoryId: listing.categoryId,
        productId: listing.productId ?? undefined,
      });
    }
  };

  return (
    <Link
      href={`/listings/${listing.id}`}
      className="block h-full outline-none focus-visible:ring-2 focus-visible:ring-primary/30 rounded-2xl"
    >
      <div className="h-full flex flex-col bg-card rounded-2xl border border-card-border overflow-hidden group hover:shadow-lg hover:border-primary/20 transition-all duration-300">

        {/* Image */}
        <div className="relative aspect-[4/3] bg-muted overflow-hidden">
          <img
            src={imageUrl}
            alt={listing.productName}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
          {/* Top badges */}
          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5">
            {listing.farmerVerified && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 text-primary text-[11px] font-semibold shadow-sm border border-primary/10">
                <ShieldCheck className="w-3 h-3" /> ვერიფ.
              </span>
            )}
            <span className="bg-white/95 rounded-full shadow-sm">
              <TrustScoreBadge userId={listing.farmerId} size="xs" />
            </span>
          </div>
          {/* Save button */}
          {user && (
            <button
              onClick={handleSaveToggle}
              className={cn(
                "absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-sm",
                isSaved
                  ? "bg-white text-rose-500"
                  : "bg-white/80 backdrop-blur-sm text-muted-foreground hover:text-rose-500 hover:bg-white"
              )}
            >
              <Heart className={cn("w-3.5 h-3.5 transition-all", isSaved && "fill-current")} />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-4 flex flex-col flex-grow gap-3">

          {/* Title + rating */}
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-bold text-[15px] text-foreground line-clamp-2 leading-tight flex-1">
              {listing.productName}
              {listing.variety && (
                <span className="text-muted-foreground font-normal"> ({listing.variety})</span>
              )}
            </h3>
            <div className="flex items-center gap-1 shrink-0 bg-amber-50 text-amber-700 px-2 py-1 rounded-lg">
              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
              <span className="text-xs font-bold">
                {listing.averageRating ? listing.averageRating.toFixed(1) : "ახ."}
              </span>
            </div>
          </div>

          {/* Location */}
          <div className="flex items-center text-xs text-muted-foreground gap-1">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{listing.regionName || "რეგიონი"}</span>
          </div>

          {/* Price + delivery */}
          <div className="mt-auto pt-3 border-t border-border/50 flex items-end justify-between">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-medium mb-0.5">ფასი</p>
              <div className="flex items-baseline gap-0.5">
                <span className="text-xl font-bold text-foreground">
                  {listing.pricePerUnit ? `₾${listing.pricePerUnit}` : "შეთ."}
                </span>
                {listing.unitType && listing.pricePerUnit && (
                  <span className="text-xs text-muted-foreground">/{listing.unitType}</span>
                )}
              </div>
            </div>
            {listing.deliveryType !== "none" && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-primary/8 text-primary px-2 py-1 rounded-lg">
                <Truck className="w-3 h-3" /> მიტანა
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
