import { useState, useEffect } from "react";
import { Link } from "wouter";
import { MapPin, ShieldCheck, Star, Heart } from "lucide-react";
import { Card, Badge } from "@/components/ui/design-system";
import type { ListingSummary } from "@workspace/api-client-react";
import { useSaveListing, useUnsaveListing } from "@workspace/api-client-react";
import { useAuth } from "@workspace/replit-auth-web";

export function ListingCard({ listing, savedListingIds }: { listing: ListingSummary; savedListingIds?: Set<string> }) {
  const imageUrl = listing.thumbnailUrl || "https://images.unsplash.com/photo-1595856317585-6134a6e3557e?w=800&h=600&fit=crop";
  const { user } = useAuth();
  const [isSaved, setIsSaved] = useState(savedListingIds?.has(listing.id) ?? false);
  useEffect(() => {
    if (savedListingIds !== undefined) {
      setIsSaved(savedListingIds.has(listing.id));
    }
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
    }
  };

  return (
    <Link href={`/listings/${listing.id}`} className="block h-full outline-none focus-visible:ring-4 ring-primary/20 rounded-2xl">
      <Card className="h-full flex flex-col overflow-hidden group hover:shadow-xl hover:border-primary/30 transition-all duration-300">
        <div className="relative aspect-[4/3] bg-muted overflow-hidden">
          <img
            src={imageUrl}
            alt={listing.productName}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute top-3 left-3 flex flex-col gap-2">
            {listing.farmerVerified && (
              <Badge variant="success" className="bg-white/95 backdrop-blur-sm shadow-sm flex items-center gap-1 border-none text-primary">
                <ShieldCheck className="w-3 h-3" /> ვერიფიცირებული
              </Badge>
            )}
          </div>
          {user && (
            <button
              onClick={handleSaveToggle}
              className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-sm ${
                isSaved
                  ? "bg-white text-red-500"
                  : "bg-white/80 backdrop-blur-sm text-muted-foreground hover:text-red-500"
              }`}
            >
              <Heart className={`w-4 h-4 transition-all ${isSaved ? "fill-current" : ""}`} />
            </button>
          )}
        </div>

        <div className="p-5 flex flex-col flex-grow">
          <div className="flex justify-between items-start mb-2 gap-4">
            <h3 className="font-bold text-lg text-foreground line-clamp-2 leading-tight">
              {listing.productName} {listing.variety && <span className="text-muted-foreground font-normal">({listing.variety})</span>}
            </h3>
            <div className="flex items-center gap-1 text-amber-500 bg-amber-50 px-2 py-1 rounded-md shrink-0">
              <Star className="w-3.5 h-3.5 fill-current" />
              <span className="text-xs font-bold">{listing.averageRating ? listing.averageRating.toFixed(1) : "ახალი"}</span>
            </div>
          </div>

          <div className="mt-auto pt-4 space-y-3">
            <div className="flex items-center text-sm text-muted-foreground gap-1.5">
              <MapPin className="w-4 h-4 shrink-0" />
              <span className="truncate">{listing.regionName || "რეგიონი უცნობია"}</span>
            </div>

            <div className="flex items-end justify-between pt-3 border-t border-border/60">
              <div className="flex flex-col">
                <span className="text-xs text-muted-foreground font-medium mb-0.5">ფასი</span>
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-bold text-foreground">{listing.pricePerUnit ? `₾${listing.pricePerUnit}` : "შეთანხმებით"}</span>
                  {listing.unitType && <span className="text-sm text-muted-foreground">/{listing.unitType}</span>}
                </div>
              </div>
              {listing.deliveryType !== "none" && (
                <span className="text-xs font-semibold bg-secondary text-secondary-foreground px-2 py-1 rounded-md">
                  მიტანით
                </span>
              )}
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}
