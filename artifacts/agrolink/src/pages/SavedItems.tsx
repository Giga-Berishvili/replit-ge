import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useGetSavedItems, useUnsaveSupplier, getSavedItemsQueryKey, useUnsaveListing } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Heart, MapPin, Store, ShieldCheck, Package, Trash2, Clock, ArrowRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

function isRecent(dateStr: string): boolean {
  return Date.now() - new Date(dateStr).getTime() < 7 * 24 * 60 * 60 * 1000;
}

function EmptyState({ icon, title, desc, cta, href }: { icon: React.ReactNode; title: string; desc: string; cta: string; href: string }) {
  return (
    <div className="flex flex-col items-center text-center py-16 gap-4">
      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center text-muted-foreground">{icon}</div>
      <div>
        <p className="font-semibold text-lg">{title}</p>
        <p className="text-sm text-muted-foreground mt-1">{desc}</p>
      </div>
      <Link href={href}><Button>{cta}</Button></Link>
    </div>
  );
}

export default function SavedItems() {
  const { userProfile, isLoading } = useAuthGuard(true);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const isRestaurant = userProfile?.role === "restaurant";

  const { data, isLoading: isDataLoading } = useGetSavedItems({ query: { enabled: !!userProfile } });
  const unsaveListing = useUnsaveListing();
  const unsaveSupplier = useUnsaveSupplier();

  const handleUnsaveListing = (listingId: string) => {
    unsaveListing.mutate({ listingId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getSavedItemsQueryKey() });
        toast({ title: "განცხადება ამოღებულია შენახულიდან" });
      },
    });
  };

  const handleUnsaveSupplier = (supplierId: string) => {
    unsaveSupplier.mutate(supplierId, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getSavedItemsQueryKey() });
        toast({ title: "მომწოდებელი ამოღებულია შენახულიდან" });
      },
    });
  };

  if (isLoading || isDataLoading) {
    return (
      <AppLayout>
        <div className="space-y-6 animate-pulse max-w-4xl mx-auto">
          <div className="h-8 bg-muted rounded-xl w-48" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map(i => <div key={i} className="h-24 bg-muted rounded-2xl" />)}
          </div>
        </div>
      </AppLayout>
    );
  }

  const savedListings = data?.savedListings ?? [];
  const savedSuppliers = data?.savedSuppliers ?? [];
  const totalCount = savedListings.length + savedSuppliers.length;

  return (
    <AppLayout>
      <PageTransition>
        <div className="max-w-4xl mx-auto space-y-10">

          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Heart className="w-6 h-6 text-rose-500 fill-rose-500" /> შენახული
              </h1>
              <p className="text-muted-foreground text-sm mt-1">
                {totalCount > 0
                  ? `${totalCount} შენახული ელემენტი — სწრაფი წვდომა სასურველ მომწოდებლებსა და განცხადებებზე`
                  : "შეინახეთ განცხადებები და მომწოდებლები სწრაფი წვდომისთვის"}
              </p>
            </div>
            <Link href="/listings">
              <Button variant="outline" size="sm" className="shrink-0">
                <ArrowRight className="w-4 h-4 mr-1.5" /> კატალოგი
              </Button>
            </Link>
          </div>

          {/* Saved Suppliers */}
          {isRestaurant && (
            <section>
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <Store className="w-5 h-5 text-primary" /> მომწოდებლები
                {savedSuppliers.length > 0 && (
                  <span className="ml-1 px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-xs font-normal">
                    {savedSuppliers.length}
                  </span>
                )}
              </h2>
              {savedSuppliers.length === 0 ? (
                <EmptyState
                  icon={<Store className="w-7 h-7" />}
                  title="შენახული მომწოდებლები არ გაქვთ"
                  desc="გახსენით განცხადება და შეინახეთ მომწოდებელი სწრაფი წვდომისთვის"
                  cta="მოიძიეთ"
                  href="/listings"
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedSuppliers.map(ss => (
                    <Card key={ss.id} className="flex gap-4 p-4 hover:shadow-md transition-all hover:border-primary/20 group">
                      <div className="w-12 h-12 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                        {(ss.supplierName || "?").charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-sm">{ss.supplierName || "ფერმერი"}</h3>
                          {ss.verificationStatus === "verified" && (
                            <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" />
                          )}
                          {isRecent(ss.savedAt) && (
                            <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded-full">ახალი</span>
                          )}
                        </div>
                        {ss.farmName && <p className="text-xs text-muted-foreground truncate mt-0.5">{ss.farmName}</p>}
                        {ss.region && (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                            <MapPin className="w-3 h-3" /> {ss.region}
                          </div>
                        )}
                        <div className="flex items-center gap-3 mt-2">
                          <Link href={`/listings?farmerId=${ss.supplierId}`}>
                            <button className="text-xs text-primary hover:underline font-medium">განცხადებები →</button>
                          </Link>
                          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Clock className="w-3 h-3" />
                            {formatDistanceToNow(new Date(ss.savedAt), { addSuffix: true })}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => handleUnsaveSupplier(ss.supplierId)}
                        className="shrink-0 self-start p-1.5 hover:bg-destructive/10 hover:text-destructive rounded-lg text-muted-foreground transition-colors opacity-0 group-hover:opacity-100"
                        title="ამოღება"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Saved Listings */}
          <section>
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-primary" /> განცხადებები
              {savedListings.length > 0 && (
                <span className="ml-1 px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-xs font-normal">
                  {savedListings.length}
                </span>
              )}
            </h2>
            {savedListings.length === 0 ? (
              <EmptyState
                icon={<Package className="w-7 h-7" />}
                title="შენახული განცხადებები არ გაქვთ"
                desc="კატალოგში ♥ ხატს დააჭირეთ განცხადების შესანახად"
                cta="კატალოგი"
                href="/listings"
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedListings.map(sl => (
                  <Card key={sl.id} className="flex gap-4 p-4 hover:shadow-md transition-all hover:border-primary/20 group">
                    <div className="w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-muted">
                      {sl.imageUrl
                        ? <img src={sl.imageUrl} alt={sl.productName} className="w-full h-full object-cover" />
                        : <div className="w-full h-full flex items-center justify-center text-muted-foreground"><Package className="w-5 h-5" /></div>
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Link href={`/listings/${sl.listingId}`}>
                          <h3 className="font-semibold text-sm hover:text-primary transition-colors">{sl.productName}</h3>
                        </Link>
                        {isRecent(sl.savedAt) && (
                          <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded-full shrink-0">ახალი</span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{sl.farmerName || "ფერმერი"}</p>
                      {sl.regionName && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                          <MapPin className="w-3 h-3" /> {sl.regionName}
                        </div>
                      )}
                      <div className="flex items-center justify-between mt-2">
                        {sl.pricePerUnit
                          ? <p className="text-sm font-bold text-primary">₾{sl.pricePerUnit}{sl.unitType && `/${sl.unitType}`}</p>
                          : <span />
                        }
                        <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          {formatDistanceToNow(new Date(sl.savedAt), { addSuffix: true })}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleUnsaveListing(sl.listingId)}
                      className="shrink-0 self-start p-1.5 hover:bg-destructive/10 hover:text-destructive rounded-lg text-muted-foreground transition-colors opacity-0 group-hover:opacity-100"
                      title="ამოღება"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </Card>
                ))}
              </div>
            )}
          </section>

        </div>
      </PageTransition>
    </AppLayout>
  );
}
