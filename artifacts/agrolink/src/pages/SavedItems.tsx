import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useGetSavedItems, useUnsaveSupplier, getSavedItemsQueryKey, useUnsaveListing } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Heart, MapPin, Store, ShieldCheck, Package, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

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
            {[1, 2, 3, 4].map(i => <div key={i} className="h-40 bg-muted rounded-2xl" />)}
          </div>
        </div>
      </AppLayout>
    );
  }

  const savedListings = data?.savedListings ?? [];
  const savedSuppliers = data?.savedSuppliers ?? [];

  return (
    <AppLayout>
      <PageTransition>
        <div className="max-w-4xl mx-auto space-y-10">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Heart className="w-6 h-6 text-primary fill-primary" /> შენახული
            </h1>
            <p className="text-muted-foreground text-sm mt-1">თქვენი შენახული განცხადებები და მომწოდებლები</p>
          </div>

          {/* Saved Listings */}
          <section>
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-primary" /> განცხადებები ({savedListings.length})
            </h2>
            {savedListings.length === 0 ? (
              <EmptyState
                icon={<Package className="w-7 h-7" />}
                title="შენახული განცხადებები არ გაქვთ"
                desc="მოიძიეთ პროდუქცია და შეინახეთ სასარგებლო განცხადებები"
                cta="მოიძიეთ"
                href="/listings"
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {savedListings.map(sl => (
                  <Card key={sl.id} className="flex gap-4 p-4 hover:shadow-md transition-shadow">
                    <div className="w-20 h-20 shrink-0 rounded-xl overflow-hidden bg-muted">
                      {sl.imageUrl
                        ? <img src={sl.imageUrl} alt={sl.productName} className="w-full h-full object-cover" />
                        : <div className="w-full h-full flex items-center justify-center text-muted-foreground"><Package className="w-6 h-6" /></div>
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <Link href={`/listings/${sl.listingId}`}>
                        <h3 className="font-semibold text-sm line-clamp-1 hover:text-primary transition-colors">{sl.productName}</h3>
                      </Link>
                      <p className="text-xs text-muted-foreground mt-0.5">{sl.farmerName || "ფერმერი"}</p>
                      {sl.regionName && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                          <MapPin className="w-3 h-3" /> {sl.regionName}
                        </div>
                      )}
                      {sl.pricePerUnit && (
                        <p className="text-sm font-bold text-primary mt-1">₾{sl.pricePerUnit}{sl.unitType && `/${sl.unitType}`}</p>
                      )}
                    </div>
                    <button
                      onClick={() => handleUnsaveListing(sl.listingId)}
                      className="shrink-0 p-2 hover:bg-destructive/10 hover:text-destructive rounded-lg text-muted-foreground transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Saved Suppliers */}
          {isRestaurant && (
            <section>
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <Store className="w-5 h-5 text-primary" /> მომწოდებლები ({savedSuppliers.length})
              </h2>
              {savedSuppliers.length === 0 ? (
                <EmptyState
                  icon={<Store className="w-7 h-7" />}
                  title="შენახული მომწოდებლები არ გაქვთ"
                  desc="გახსენით განცხადება და შეინახეთ მომწოდებლები სწრაფი წვდომისთვის"
                  cta="მოიძიეთ"
                  href="/listings"
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {savedSuppliers.map(ss => (
                    <Card key={ss.id} className="flex gap-4 p-4 hover:shadow-md transition-shadow">
                      <div className="w-14 h-14 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xl">
                        {(ss.supplierName || "?").charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-sm line-clamp-1">{ss.supplierName || "ფერმერი"}</h3>
                          {ss.verificationStatus === "verified" && <ShieldCheck className="w-4 h-4 text-primary shrink-0" />}
                        </div>
                        {ss.farmName && <p className="text-xs text-muted-foreground">{ss.farmName}</p>}
                        {ss.region && (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                            <MapPin className="w-3 h-3" /> {ss.region}
                          </div>
                        )}
                        <Link href={`/listings?farmerId=${ss.supplierId}`}>
                          <button className="text-xs text-primary hover:underline mt-1">განცხადებების ნახვა</button>
                        </Link>
                      </div>
                      <button
                        onClick={() => handleUnsaveSupplier(ss.supplierId)}
                        className="shrink-0 p-2 hover:bg-destructive/10 hover:text-destructive rounded-lg text-muted-foreground transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </PageTransition>
    </AppLayout>
  );
}
