import { useRoute, Link } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button, Badge } from "@/components/ui/design-system";
import { useListListings, useGetUserReviews } from "@workspace/api-client-react";
import { ShieldCheck, Star, MapPin, Package, MessageSquare, Phone, Award, Sprout, Store } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ListingCard } from "@/components/shared/ListingCard";

export default function PublicProfile() {
  const [, params] = useRoute("/users/:userId");
  const userId = params?.userId ?? "";

  const { data: listingsData, isLoading: listingsLoading } = useListListings({
    farmerId: userId,
    limit: 20,
  } as Parameters<typeof useListListings>[0]);

  const { data: reviewsData, isLoading: reviewsLoading } = useGetUserReviews(userId, {
    query: { enabled: !!userId },
  });

  const listings = listingsData?.listings ?? [];
  const reviews = reviewsData?.reviews ?? [];

  const isLoading = listingsLoading || reviewsLoading;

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
          <div className="h-40 bg-muted rounded-2xl" />
          <div className="h-32 bg-muted rounded-2xl" />
          <div className="h-48 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  const firstListing = listings[0];
  const farmerName = firstListing?.farmerName || "მომხმარებელი";
  const farmName = firstListing?.farmName;
  const regionName = firstListing?.regionName;
  const isVerified = listings.some(l => l.farmerVerified);

  const avgRating = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : null;

  return (
    <AppLayout>
      <PageTransition className="max-w-3xl mx-auto">
        {/* Profile Header */}
        <Card className="p-6 mb-6">
          <div className="flex flex-col sm:flex-row gap-6">
            <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
              {farmName ? <Sprout className="w-10 h-10" /> : <Store className="w-10 h-10" />}
            </div>
            <div className="flex-1">
              <div className="flex flex-wrap items-start gap-3 mb-2">
                <h1 className="text-2xl font-bold">{farmName || farmerName}</h1>
                {isVerified && (
                  <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 flex items-center gap-1 text-xs">
                    <ShieldCheck className="w-3 h-3" />
                    ვერიფიცირებული
                  </Badge>
                )}
              </div>
              {farmName && <p className="text-muted-foreground text-sm mb-1">{farmerName}</p>}
              {regionName && (
                <p className="text-sm text-muted-foreground flex items-center gap-1 mb-3">
                  <MapPin className="w-3.5 h-3.5" /> {regionName}
                </p>
              )}
              <div className="flex flex-wrap gap-4 text-sm">
                <div className="flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-primary" />
                  <span><strong>{listings.length}</strong> განცხადება</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-amber-500" />
                  <span>
                    {avgRating != null ? (
                      <><strong>{avgRating.toFixed(1)}</strong> ({reviews.length} შეფ.)</>
                    ) : (
                      <span className="text-muted-foreground">შეფასება არ არის</span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Achievements */}
        {(isVerified || listings.length >= 5 || reviews.length >= 3) && (
          <Card className="p-6 mb-6">
            <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
              <Award className="w-5 h-5 text-primary" /> მიღწევები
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
          <div className="mb-6">
            <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-primary" /> განცხადებები ({listings.length})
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
              <Star className="w-5 h-5 text-amber-500" /> შეფასებები ({reviews.length})
            </h2>
            <div className="space-y-4">
              {reviews.slice(0, 8).map(r => (
                <div key={r.id} className="border-b border-border pb-4 last:border-0 last:pb-0">
                  <div className="flex items-center gap-2 mb-1">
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
                  {r.comment && <p className="text-sm text-muted-foreground">{r.comment}</p>}
                </div>
              ))}
            </div>
          </Card>
        )}

        {listings.length === 0 && reviews.length === 0 && (
          <Card className="p-10 text-center">
            <p className="text-muted-foreground">ეს პროფილი ჯერ ცარიელია</p>
          </Card>
        )}
      </PageTransition>
    </AppLayout>
  );
}
