import { useRoute, Link } from "wouter";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button, Badge } from "@/components/ui/design-system";
import {
  useListListings,
  useGetUserReviews,
  useGetFarmerProfileById,
} from "@workspace/api-client-react";
import {
  ShieldCheck,
  Star,
  MapPin,
  Package,
  MessageSquare,
  Award,
  Sprout,
  Store,
  Phone,
  User,
  Leaf,
  ChevronRight,
  Images,
  ZoomIn,
  X,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ListingCard } from "@/components/shared/ListingCard";
import { ReliabilityBadge } from "@/components/shared/ReliabilityBadge";
import { ReliabilityScoreBreakdown } from "@/components/shared/ReliabilityScoreBreakdown";
import { TrustScoreBadge } from "@/components/shared/TrustScoreBadge";
import { TrustScoreBreakdown } from "@/components/shared/TrustScoreBreakdown";
import { useAuthGuard } from "@/hooks/use-auth-guard";

const AGRICULTURE_LABELS: Record<string, string> = {
  crop_farming: "მიწათმოქმედება",
  livestock: "მეცხოველეობა",
  dairy: "რძის მეურნეობა",
  poultry: "მეფრინველეობა",
  beekeeping: "მეფუტკრეობა",
  viticulture: "მევენახეობა",
  horticulture: "მებოსტნეობა",
  aquaculture: "თევზმეურნეობა",
  organic: "ბიოლოგიური მეურნეობა",
  greenhouse: "სათბური",
  fruit_growing: "ხილის გაშენება",
  hazelnut: "თხილის მოყვანა",
};

const BUSINESS_LABELS: Record<string, string> = {
  restaurant: "რესტორანი",
  hotel: "სასტუმრო",
  cafe: "კაფე / ბარი",
  catering: "კეთერინგი",
  supermarket: "სუპერმარკეტი",
  wholesale: "საბითუმო ვაჭრობა",
  school_canteen: "სასადილო / სკოლა",
  food_processor: "სასურსათო გადამამუშავებელი",
  bakery: "საცხობი",
};

export default function PublicProfile() {
  const [, params] = useRoute("/users/:userId");
  const userId = params?.userId ?? "";
  const { userProfile } = useAuthGuard(false);
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const { data: farmerProfile, isLoading: farmerLoading } = useGetFarmerProfileById(userId, {
    query: { enabled: !!userId, retry: false },
  });

  const { data: restaurantProfile, isLoading: restaurantLoading } = useQuery({
    queryKey: ["profiles", "restaurant", userId],
    queryFn: async () => {
      const res = await fetch(`${base}/api/profiles/restaurant/${userId}`, { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!userId && !farmerLoading && !farmerProfile,
    retry: false,
  });

  const { data: listingsData, isLoading: listingsLoading } = useListListings({
    farmerId: userId,
    limit: 20,
  } as Parameters<typeof useListListings>[0]);

  const { data: reviewsData, isLoading: reviewsLoading } = useGetUserReviews(userId, {
    query: { enabled: !!userId },
  });

  const listings = listingsData?.listings ?? [];
  const reviews = reviewsData?.reviews ?? [];

  const isFarmer = !!farmerProfile;
  const isRestaurant = !isFarmer && !!restaurantProfile;

  const isLoading = farmerLoading || restaurantLoading || listingsLoading || reviewsLoading;

  const profileImage = isFarmer
    ? farmerProfile?.profileImageUrl
    : restaurantProfile?.logoUrl;

  const displayName = isFarmer
    ? farmerProfile?.farmName || "ფერმა"
    : restaurantProfile?.companyName || "კომპანია";

  const subName = isFarmer
    ? null
    : restaurantProfile?.legalName;

  const isVerified = listings.some(l => l.farmerVerified);

  const avgRating = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : null;

  const phone = isFarmer ? farmerProfile?.phone : restaurantProfile?.phone;
  const bio = farmerProfile?.bio;
  const agricultureTypes: string[] = farmerProfile?.agricultureTypes ?? [];
  const productTypes: string[] = farmerProfile?.productTypes ?? [];
  const businessTypes: string[] = restaurantProfile?.businessTypes ?? [];
  const galleryImages: string[] = isFarmer
    ? ((farmerProfile as unknown as { galleryImages?: string[] })?.galleryImages ?? [])
    : ((restaurantProfile as { galleryImages?: string[] } | null)?.galleryImages ?? []);

  const regionName = listings[0]?.regionName ?? null;

  if (!userId) {
    return (
      <AppLayout>
        <div className="text-center py-20">
          <p className="text-muted-foreground">პროფილი ვერ მოიძებნა</p>
        </div>
      </AppLayout>
    );
  }

  if (isLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-4 max-w-3xl mx-auto">
          <div className="h-44 bg-muted rounded-2xl" />
          <div className="h-32 bg-muted rounded-2xl" />
          <div className="h-56 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  const canMessage = userProfile && userProfile.id !== userId;

  return (
    <AppLayout>
      <PageTransition className="max-w-3xl mx-auto space-y-5">

        {/* Profile Header */}
        <Card className="p-6">
          <div className="flex flex-col sm:flex-row gap-5">
            <div className="shrink-0">
              {profileImage ? (
                <img
                  src={profileImage}
                  alt={displayName}
                  className="w-24 h-24 rounded-2xl object-cover border-2 border-border"
                />
              ) : (
                <div className="w-24 h-24 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                  {isFarmer ? <Sprout className="w-12 h-12" /> : <Store className="w-12 h-12" />}
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-start gap-2.5 mb-1.5">
                <h1 className="text-2xl font-bold truncate">{displayName}</h1>
                {isVerified && (
                  <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 flex items-center gap-1 text-xs shrink-0">
                    <ShieldCheck className="w-3 h-3" />
                    ვერიფიცირებული
                  </Badge>
                )}
                {isFarmer && <ReliabilityBadge userId={userId} size="sm" />}
                <TrustScoreBadge userId={userId} size="sm" />
              </div>

              {subName && <p className="text-sm text-muted-foreground mb-1">{subName}</p>}

              {regionName && (
                <p className="text-sm text-muted-foreground flex items-center gap-1 mb-2.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  {regionName}
                </p>
              )}

              <div className="flex flex-wrap gap-4 text-sm mb-4">
                <div className="flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-primary" />
                  <span><strong>{listings.length}</strong> განცხადება</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-amber-500" />
                  {avgRating != null ? (
                    <span><strong>{avgRating.toFixed(1)}</strong> ({reviews.length} შეფ.)</span>
                  ) : (
                    <span className="text-muted-foreground">შეფასება არ არის</span>
                  )}
                </div>
                {phone && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-4 h-4 text-primary" />
                    <a href={`tel:${phone}`} className="hover:underline">{phone}</a>
                  </div>
                )}
              </div>

              {/* Restaurant viewer → farmer profile: link to first listing to start chat */}
              {canMessage && isFarmer && listings.length > 0 && userProfile?.role === "restaurant" && (
                <Link href={`/listings/${listings[0].id}`}>
                  <Button size="sm" className="flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4" />
                    დაუკავშირდი
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              )}
              {/* Farmer viewer → restaurant profile: show listings (farmer finds products) */}
              {canMessage && isRestaurant && userProfile?.role === "farmer" && (
                <Link href={`/listings?search=${encodeURIComponent(displayName)}`}>
                  <Button size="sm" variant="outline" className="flex items-center gap-1.5">
                    <Package className="w-4 h-4" />
                    განცხადებები
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </Card>

        {/* Trust Score — all users */}
        <TrustScoreBreakdown userId={userId} />

        {/* Reliability Score — farmers only */}
        {isFarmer && (
          <ReliabilityScoreBreakdown userId={userId} />
        )}

        {/* Bio */}
        {bio && (
          <Card className="p-6">
            <h2 className="font-bold text-lg mb-3 flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              ჩვენს შესახებ
            </h2>
            <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-line">{bio}</p>
          </Card>
        )}

        {/* Gallery */}
        {galleryImages.length > 0 && (
          <Card className="p-6">
            <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
              <Images className="w-5 h-5 text-primary" />
              ფოტო გალერეა
            </h2>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {galleryImages.map((url, i) => (
                <button
                  key={url + i}
                  className="relative group aspect-square rounded-lg overflow-hidden bg-muted focus:outline-none"
                  onClick={() => setLightboxUrl(url)}
                >
                  <img src={url} alt={`gallery-${i}`} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <ZoomIn className="w-6 h-6 text-white drop-shadow" />
                  </div>
                </button>
              ))}
            </div>
          </Card>
        )}

        {/* Farmer specializations */}
        {isFarmer && (agricultureTypes.length > 0 || productTypes.length > 0) && (
          <Card className="p-6">
            <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
              <Leaf className="w-5 h-5 text-primary" />
              სპეციალიზაცია
            </h2>
            {agricultureTypes.length > 0 && (
              <div className="mb-4">
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">სოფლის მეურნეობის სახეობა</p>
                <div className="flex flex-wrap gap-2">
                  {agricultureTypes.map(t => (
                    <span key={t} className="bg-primary/10 text-primary text-xs font-medium rounded-lg px-2.5 py-1">
                      {AGRICULTURE_LABELS[t] ?? t}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {productTypes.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">პროდუქტები</p>
                <div className="flex flex-wrap gap-2">
                  {productTypes.map(t => (
                    <span key={t} className="bg-secondary text-secondary-foreground text-xs font-medium rounded-lg px-2.5 py-1">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}

        {/* Restaurant business types */}
        {isRestaurant && businessTypes.length > 0 && (
          <Card className="p-6">
            <h2 className="font-bold text-lg mb-3 flex items-center gap-2">
              <Store className="w-5 h-5 text-primary" />
              ბიზნეს ტიპი
            </h2>
            <div className="flex flex-wrap gap-2">
              {businessTypes.map(t => (
                <span key={t} className="bg-primary/10 text-primary text-xs font-medium rounded-lg px-2.5 py-1">
                  {BUSINESS_LABELS[t] ?? t}
                </span>
              ))}
            </div>
          </Card>
        )}

        {/* Achievements */}
        {(isVerified || listings.length >= 5 || (avgRating != null && avgRating >= 4.5) || reviews.length >= 3) && (
          <Card className="p-6">
            <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
              <Award className="w-5 h-5 text-primary" />
              მიღწევები
            </h2>
            <div className="flex flex-wrap gap-3">
              {isVerified && (
                <div className="flex items-center gap-2 px-3 py-2 bg-green-50 dark:bg-green-900/20 rounded-xl border border-green-200 dark:border-green-800 text-green-800 dark:text-green-400 text-sm">
                  <ShieldCheck className="w-4 h-4" /> ვერიფიცირებული ანგარიში
                </div>
              )}
              {listings.length >= 5 && (
                <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-400 text-sm">
                  <Package className="w-4 h-4" /> 5+ განცხადება
                </div>
              )}
              {avgRating != null && avgRating >= 4.5 && (
                <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-400 text-sm">
                  <Star className="w-4 h-4" /> მაღალი შეფასება
                </div>
              )}
              {reviews.length >= 3 && (
                <div className="flex items-center gap-2 px-3 py-2 bg-purple-50 dark:bg-purple-900/20 rounded-xl border border-purple-200 dark:border-purple-800 text-purple-800 dark:text-purple-400 text-sm">
                  <MessageSquare className="w-4 h-4" /> 3+ შეფასება
                </div>
              )}
            </div>
          </Card>
        )}

        {/* Listings */}
        {listings.length > 0 && (
          <div>
            <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-primary" />
              განცხადებები ({listings.length})
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {listings.slice(0, 6).map(l => (
                <ListingCard key={l.id} listing={l} savedListingIds={new Set()} />
              ))}
            </div>
            {listings.length > 6 && (
              <div className="mt-4 text-center">
                <Link href={`/listings?farmerId=${userId}`}>
                  <Button variant="outline">ყველა განცხადება ({listings.length})</Button>
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Reviews */}
        {reviews.length > 0 && (
          <Card className="p-6">
            <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-500" />
              შეფასებები ({reviews.length})
              {avgRating != null && (
                <span className="ml-auto text-sm text-muted-foreground font-normal">
                  {avgRating.toFixed(1)} ★ საშუალო
                </span>
              )}
            </h2>
            <div className="space-y-4">
              {reviews.slice(0, 8).map(r => (
                <div key={r.id} className="border-b border-border pb-4 last:border-0 last:pb-0">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="flex">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${i < r.rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}`}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}
                    </span>
                  </div>
                  {r.comment && <p className="text-sm text-foreground/80">{r.comment}</p>}
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Empty state */}
        {listings.length === 0 && reviews.length === 0 && !farmerProfile && !restaurantProfile && (
          <Card className="p-10 text-center">
            <User className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="font-medium text-muted-foreground">ეს პროფილი ჯერ ცარიელია</p>
          </Card>
        )}

      </PageTransition>

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button className="absolute top-4 right-4 text-white p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors">
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxUrl}
            alt="preview"
            className="max-w-full max-h-full rounded-lg shadow-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </AppLayout>
  );
}
