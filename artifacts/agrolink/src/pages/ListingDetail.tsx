import { useState, useEffect } from "react";
import { useRoute, useLocation, Link } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Button, Card, Badge } from "@/components/ui/design-system";
import {
  useGetListingById,
  useStartConversation,
  useGetUserReviews,
  useSaveSupplier,
  useUnsaveSupplier,
  useGetSavedItems,
  useListConversations,
  useReviewEligibility,
} from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useBehaviorTracker } from "@/hooks/use-behavior-tracker";
import { ListingCard } from "@/components/shared/ListingCard";
import {
  MapPin, Package, ShieldCheck, Truck, MessageSquare, ArrowLeft,
  TrendingUp, TrendingDown, Minus, RefreshCw, Leaf, ChevronLeft, ChevronRight,
  Star, Calendar, Info, AlertCircle, PenLine, Heart, ExternalLink, Layers,
} from "lucide-react";
import { format } from "date-fns";
import { StarRatingForm } from "@/components/shared/StarRatingForm";
import { ReliabilityBadge } from "@/components/shared/ReliabilityBadge";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");

const SUPPLY_LABELS: Record<string, string> = {
  one_time: "ერთჯერადი",
  daily: "ყოველდღიური",
  weekly: "კვირეული",
  biweekly: "ორ კვირაში ერთხელ",
  monthly: "თვიური",
  seasonal: "სეზონური",
};

const PRODUCTION_LABELS: Record<string, string> = {
  open_field: "ღია მინდვრი",
  greenhouse: "სათბური",
  mixed: "შერეული",
  hydroponic: "ჰიდროპონიკა",
  organic_certified: "სერტ. ორგანული",
};

function ImageGallery({ images }: { images: { url?: string; sortOrder?: number }[] }) {
  const [active, setActive] = useState(0);
  const sorted = [...images].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const fallback = "https://images.unsplash.com/photo-1595856317585-6134a6e3557e?w=1200&h=800&fit=crop";

  if (sorted.length === 0) {
    return (
      <div className="rounded-3xl overflow-hidden border border-border shadow-sm bg-muted aspect-[4/3]">
        <img src={fallback} alt="" className="w-full h-full object-cover" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-3xl overflow-hidden border border-border shadow-sm bg-muted aspect-[4/3] relative group">
        <img
          src={sorted[active]?.url || fallback}
          alt=""
          className="w-full h-full object-cover transition-opacity duration-300"
        />
        {sorted.length > 1 && (
          <>
            <button
              onClick={() => setActive(i => (i - 1 + sorted.length) % sorted.length)}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/40 hover:bg-black/60 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={() => setActive(i => (i + 1) % sorted.length)}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/40 hover:bg-black/60 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
              {sorted.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setActive(i)}
                  className={`w-2 h-2 rounded-full transition-all ${i === active ? "bg-white w-4" : "bg-white/60"}`}
                />
              ))}
            </div>
          </>
        )}
      </div>
      {sorted.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {sorted.map((img, i) => (
            <button
              key={i}
              onClick={() => setActive(i)}
              className={`w-16 h-16 shrink-0 rounded-xl overflow-hidden border-2 transition-all ${
                i === active ? "border-primary" : "border-transparent hover:border-primary/40"
              }`}
            >
              <img src={img.url || fallback} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MarketPriceBlock({
  listingPrice,
  marketRef,
  unitType,
}: {
  listingPrice?: string | null;
  marketRef?: {
    id: string;
    productId?: string | null;
    categoryId?: string | null;
    regionId?: string | null;
    unit: string;
    minPrice: string;
    maxPrice: string;
    avgPrice: string;
    dataSource?: string | null;
    validFrom?: Date;
  };
  unitType?: string | null;
}) {
  if (!marketRef || !listingPrice) return null;

  const price = parseFloat(listingPrice);
  const avg = parseFloat(marketRef.avgPrice);
  const min = parseFloat(marketRef.minPrice);
  const max = parseFloat(marketRef.maxPrice);

  if (isNaN(price) || isNaN(avg)) return null;

  const unitMismatch = !!unitType && !!marketRef.unit &&
    unitType.toLowerCase() !== marketRef.unit.toLowerCase();

  const diff = ((price - avg) / avg) * 100;
  const isGood = !unitMismatch && diff <= -5;
  const isFair = !unitMismatch && diff > -5 && diff <= 10;
  const isHigh = !unitMismatch && diff > 10;

  const rangePercent = Math.min(100, Math.max(0, ((price - min) / (max - min)) * 100));

  return (
    <div className={`p-4 rounded-xl border ${
      isGood ? "bg-green-50 border-green-200" :
      isFair ? "bg-blue-50 border-blue-200" :
      "bg-amber-50 border-amber-200"
    }`}>
      <div className="flex items-start gap-3 mb-3">
        {isGood ? (
          <TrendingDown className="w-5 h-5 text-green-700 shrink-0 mt-0.5" />
        ) : isFair ? (
          <Minus className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
        ) : (
          <TrendingUp className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        )}
        <div>
          <p className={`font-bold text-sm ${isGood ? "text-green-900" : isFair ? "text-blue-900" : "text-amber-900"}`}>
            {isGood ? "კარგი ფასი" : isFair ? "საბაზრო ფასი" : "ფასი ოდნავ მაღალი"}
          </p>
          <p className={`text-xs opacity-80 mt-0.5 ${isGood ? "text-green-800" : isFair ? "text-blue-800" : "text-amber-800"}`}>
            {Math.abs(diff).toFixed(0)}%{" "}
            {isGood ? "საბაზრო საშუალოზე დაბალი" :
             isFair ? "საბაზრო საშუალოს ფარგლებში" :
             "საბაზრო საშუალოზე მაღალი"}
          </p>
        </div>
      </div>

      {/* Price range bar */}
      <div className="mb-2">
        <div className="relative h-2 bg-white/60 rounded-full overflow-hidden border border-black/10">
          <div
            className={`absolute top-0 h-full rounded-full ${
              isGood ? "bg-green-500" : isFair ? "bg-blue-500" : "bg-amber-500"
            }`}
            style={{ width: `${rangePercent}%` }}
          />
        </div>
        <div className="flex justify-between text-xs mt-1 opacity-60">
          <span>₾{marketRef.minPrice}/{unitType}</span>
          <span>₾{marketRef.avgPrice} საშ.</span>
          <span>₾{marketRef.maxPrice}/{unitType}</span>
        </div>
      </div>

      {unitMismatch && (
        <div className="flex items-center gap-1.5 mt-2 text-xs text-amber-700 bg-amber-100 rounded-lg px-2.5 py-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>ერთეული არ ემთხვევა: განცხადება "{unitType}" / ბაზარი "{marketRef.unit}" — შედარება სარწმუნო არ არის</span>
        </div>
      )}
      {marketRef.dataSource && (
        <p className="text-xs opacity-50 flex items-center gap-1 mt-2">
          <Info className="w-3 h-3" />
          წყარო: {marketRef.dataSource}
        </p>
      )}
      <p className="text-xs text-muted-foreground/60 mt-2 pt-2 border-t border-black/5 leading-relaxed">
        ეს არის ინდიკატური საბაზრო მითითება და არ წარმოადგენს გარანტირებულ ფასს.
      </p>
    </div>
  );
}

export default function ListingDetail() {
  const [, params] = useRoute("/listings/:id");
  const { userProfile } = useAuthGuard(true);
  const [, setLocation] = useLocation();
  const [showRatingForm, setShowRatingForm] = useState(false);
  const [isSupplierSaved, setIsSupplierSaved] = useState(false);
  const { track } = useBehaviorTracker();

  const { data: listing, isLoading } = useGetListingById(params?.id || "", {
    query: { enabled: !!params?.id }
  });

  // Track listing view for personalization (once per listing)
  useEffect(() => {
    if (listing && params?.id) {
      track({
        eventType: "view_listing",
        listingId: params.id,
        categoryId: listing.categoryId,
        productId: listing.productId,
        metadata: { price: listing.pricePerUnit ? Number(listing.pricePerUnit) : undefined },
      });
    }
  }, [params?.id, listing?.id]);

  // Similar listings
  const { data: similarData } = useQuery<{ listings: any[] }>({
    queryKey: ["similar-listings", params?.id],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/recommendations?similarTo=${params!.id}&limit=4`, { credentials: "include" });
      if (!r.ok) return { listings: [] };
      return r.json();
    },
    enabled: !!params?.id && !!listing,
    staleTime: 5 * 60 * 1000,
  });
  const similarListings = similarData?.listings ?? [];

  const isRestaurant = userProfile?.role === "restaurant";

  const { data: savedItems } = useGetSavedItems({
    query: { enabled: isRestaurant },
  });

  const { data: farmerReviews } = useGetUserReviews(listing?.farmerId ?? "", {
    query: { enabled: !!listing?.farmerId },
  });

  const saveSupplier = useSaveSupplier();
  const unsaveSupplier = useUnsaveSupplier();
  const startChat = useStartConversation();

  // Find existing conversation with this farmer to support eligibility check
  const { data: conversationsData } = useListConversations({
    query: { enabled: isRestaurant && !!listing?.farmerId },
  });
  const farmerConversation = (conversationsData as { conversations?: Array<{ id: string; farmerId: string }> } | undefined)
    ?.conversations?.find((c) => c.farmerId === listing?.farmerId);

  const { data: ratingEligibility } = useReviewEligibility(
    isRestaurant ? (farmerConversation?.id ?? null) : null,
    isRestaurant ? (listing?.farmerId ?? null) : null,
  );

  // Sync supplier saved state from saved items
  useEffect(() => {
    if (savedItems && listing) {
      setIsSupplierSaved((savedItems.savedSuppliers ?? []).some((s: { supplierId: string }) => s.supplierId === listing.farmerId));
    }
  }, [savedItems, listing]);

  const handleSaveSupplier = () => {
    if (!listing) return;
    if (isSupplierSaved) {
      setIsSupplierSaved(false);
      unsaveSupplier.mutate(listing.farmerId, { onError: () => setIsSupplierSaved(true) });
    } else {
      setIsSupplierSaved(true);
      saveSupplier.mutate(listing.farmerId, { onError: () => setIsSupplierSaved(false) });
    }
  };

  const handleContact = () => {
    if (!listing) return;
    startChat.mutate({
      data: {
        farmerId: listing.farmerId,
        listingId: listing.id,
        initialMessage: `გამარჯობა, ვარ დაინტერესებული ამ პროდუქტით: ${listing.productName}`
      }
    }, {
      onSuccess: (res) => setLocation(`/messages/${res.id}`)
    });
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-8 max-w-5xl mx-auto">
          <div className="h-96 bg-muted rounded-3xl" />
          <div className="h-40 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  if (!listing) {
    return (
      <AppLayout>
        <div className="text-center py-20">
          <h2 className="text-2xl font-bold mb-2">ლისთინგი ვერ მოიძებნა</h2>
          <Button variant="outline" onClick={() => setLocation("/listings")}>
            უკან დაბრუნება
          </Button>
        </div>
      </AppLayout>
    );
  }

  const images = listing.images ?? [];

  return (
    <AppLayout>
      <PageTransition className="max-w-5xl mx-auto">
        <button
          onClick={() => history.back()}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground font-medium mb-6 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" /> კატალოგში დაბრუნება
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">

          {/* Main Info Column */}
          <div className="lg:col-span-3 space-y-8">
            {/* Image Gallery */}
            <ImageGallery images={images} />

            {/* Title & Badges */}
            <div>
              <div className="flex flex-wrap gap-2 mb-4">
                {listing.deliveryType && listing.deliveryType !== "none" && (
                  <Badge variant="outline" className="flex items-center gap-1">
                    <Truck className="w-3 h-3" /> მიტანა შესაძლებელია
                  </Badge>
                )}
                {listing.supplyFrequency && listing.supplyFrequency !== "one_time" && (
                  <Badge variant="outline" className="flex items-center gap-1">
                    <RefreshCw className="w-3 h-3" /> {SUPPLY_LABELS[listing.supplyFrequency] || listing.supplyFrequency}
                  </Badge>
                )}
                {listing.productionType && (
                  <Badge variant="outline" className="flex items-center gap-1">
                    <Leaf className="w-3 h-3" /> {PRODUCTION_LABELS[listing.productionType] || listing.productionType}
                  </Badge>
                )}
              </div>

              <h1 className="text-4xl font-bold mb-4 leading-tight">
                {listing.productName}{" "}
                {listing.variety && (
                  <span className="text-muted-foreground font-normal">({listing.variety})</span>
                )}
              </h1>

              <div className="prose prose-lg prose-p:text-muted-foreground max-w-none">
                <p>{listing.description || "აღწერა არ არის მითითებული."}</p>
              </div>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-2 gap-4">
              <Card className="p-5 flex flex-col gap-1">
                <span className="text-sm text-muted-foreground font-medium">ხელმისაწვდომი</span>
                <div className="flex items-center gap-2">
                  <Package className="w-5 h-5 text-primary" />
                  <span className="text-xl font-bold">
                    {listing.availableStock || "—"} {listing.unitType}
                  </span>
                </div>
              </Card>
              <Card className="p-5 flex flex-col gap-1">
                <span className="text-sm text-muted-foreground font-medium">მდებარეობა</span>
                <div className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary" />
                  <span className="text-xl font-bold">
                    {listing.regionName || "—"}
                    {listing.municipality && `, ${listing.municipality}`}
                  </span>
                </div>
              </Card>
              {listing.minOrderQty && (
                <Card className="p-5 flex flex-col gap-1">
                  <span className="text-sm text-muted-foreground font-medium">მინ. შეკვეთა</span>
                  <span className="text-xl font-bold">{listing.minOrderQty} {listing.unitType}</span>
                </Card>
              )}
              {listing.supplyFrequency && (
                <Card className="p-5 flex flex-col gap-1">
                  <span className="text-sm text-muted-foreground font-medium">მიწოდების სიხშირე</span>
                  <div className="flex items-center gap-2">
                    <RefreshCw className="w-5 h-5 text-primary" />
                    <span className="text-xl font-bold">
                      {SUPPLY_LABELS[listing.supplyFrequency] || listing.supplyFrequency}
                    </span>
                  </div>
                </Card>
              )}
            </div>

            {/* Production Notes */}
            {listing.productionNotes && (
              <Card className="p-5">
                <h4 className="font-semibold mb-2 flex items-center gap-2">
                  <Leaf className="w-4 h-4 text-primary" /> წარმოების შენიშვნები
                </h4>
                <p className="text-sm text-muted-foreground">{listing.productionNotes}</p>
              </Card>
            )}

            {/* Supply Notes */}
            {listing.supplyNotes && (
              <Card className="p-5">
                <h4 className="font-semibold mb-2 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-primary" /> მიწოდების ინფო
                </h4>
                <p className="text-sm text-muted-foreground">{listing.supplyNotes}</p>
              </Card>
            )}

            {/* Delivery Rates */}
            {listing.deliveryType && listing.deliveryType !== "none" && (() => {
              const rateMode = (listing as Record<string, unknown>).deliveryRateMode as string | undefined;
              const rates = (listing as Record<string, unknown>).deliveryRates as { regionId: string; regionName: string; price: number }[] | undefined;
              const DELIVERY_TYPE_LABELS: Record<string, string> = {
                anywhere: "მთელ საქართველოში",
                local_only: "ადგილობრივი",
                selected_regions: "შერჩეულ რეგიონებში",
              };
              return (
                <Card className="p-5">
                  <h4 className="font-semibold mb-3 flex items-center gap-2">
                    <Truck className="w-4 h-4 text-primary" /> ტრანსპორტირება
                  </h4>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-muted-foreground">ზონა:</span>
                      <span className="font-medium">{DELIVERY_TYPE_LABELS[listing.deliveryType] || listing.deliveryType}</span>
                    </div>
                    {rateMode === "free" ? (
                      <div className="flex items-center gap-2 text-sm bg-green-50 dark:bg-green-950/30 rounded-lg px-3 py-2">
                        <span className="text-green-700 dark:text-green-400 font-semibold">✓ უფასო ტრანსპორტირება</span>
                      </div>
                    ) : rateMode === "paid" && rates && rates.length > 0 ? (
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2 font-medium">ტარიფი რეგიონის მიხედვით</p>
                        <div className="space-y-1.5">
                          {rates.map(r => (
                            <div key={r.regionId} className="flex items-center justify-between text-sm">
                              <span className="text-foreground/80">{r.regionName}</span>
                              <span className="font-semibold text-primary">
                                {r.price > 0 ? `₾${r.price}` : "შეთანხმებით"}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </Card>
              );
            })()}

            {/* Documents */}
            {listing.documents && listing.documents.length > 0 && (
              <Card className="p-5">
                <h4 className="font-semibold mb-3 flex items-center gap-2">
                  <Info className="w-4 h-4 text-primary" /> ატვირთული დოკუმენტები
                </h4>
                <div className="space-y-2">
                  {listing.documents.map((doc: { id: string; url?: string; fileName?: string; documentType?: string }) => (
                    <button
                      key={doc.id}
                      onClick={() => {
                        if (!doc.url) return;
                        const w = window.open("", "_blank");
                        if (w) {
                          if (doc.url.startsWith("data:image")) {
                            w.document.write(`<html><body style="margin:0;background:#000"><img src="${doc.url}" style="max-width:100%;max-height:100vh;display:block;margin:auto"></body></html>`);
                          } else if (doc.url.startsWith("data:application/pdf")) {
                            w.document.write(`<html><body style="margin:0;height:100vh"><embed src="${doc.url}" type="application/pdf" width="100%" height="100%"></body></html>`);
                          } else {
                            const a = w.document.createElement("a");
                            a.href = doc.url;
                            a.download = doc.fileName || "document";
                            w.document.body.appendChild(a);
                            a.click();
                          }
                        }
                      }}
                      className="w-full flex items-center gap-3 p-3 rounded-xl border border-border hover:border-primary/40 hover:bg-muted/50 transition-all text-left"
                    >
                      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                        <AlertCircle className="w-4 h-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{doc.fileName || "დოკუმენტი"}</p>
                        {doc.documentType && (
                          <p className="text-xs text-muted-foreground capitalize">{doc.documentType.replace(/_/g, " ")}</p>
                        )}
                      </div>
                      <span className="text-xs text-primary font-medium shrink-0">გახსნა →</span>
                    </button>
                  ))}
                </div>
              </Card>
            )}
          </div>

          {/* Action Column */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="p-8 sticky top-24 shadow-lg border-primary/10">
              <div className="flex flex-col gap-6">

                {/* Price Block */}
                <div>
                  <span className="text-sm text-muted-foreground font-semibold uppercase tracking-wider">ფასი</span>
                  <div className="flex items-end gap-2 mt-1">
                    <span className="text-5xl font-bold text-foreground">
                      ₾{listing.pricePerUnit || "0"}
                    </span>
                    <span className="text-xl text-muted-foreground mb-1">
                      /{listing.unitType || "ერთეული"}
                    </span>
                  </div>
                  {listing.priceNegotiable && (
                    <span className="inline-block mt-1 text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                      ფასი მოლაპარაკების საგანია
                    </span>
                  )}
                </div>

                {/* Market Price Reference */}
                <MarketPriceBlock
                  listingPrice={listing.pricePerUnit}
                  marketRef={listing.marketPriceRef as Parameters<typeof MarketPriceBlock>[0]["marketRef"]}
                  unitType={listing.unitType}
                />

                <hr className="border-border" />

                {/* Farmer Info */}
                <div>
                  <span className="text-sm text-muted-foreground font-semibold uppercase tracking-wider mb-3 block">
                    მომწოდებელი
                  </span>
                  <div className="flex items-center gap-4 mb-4">
                    <Link href={`/users/${listing.farmerId}`} className="flex items-center gap-4 flex-1 min-w-0 group cursor-pointer">
                      <div className="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xl shrink-0 overflow-hidden group-hover:ring-2 group-hover:ring-primary/40 transition-all">
                        {listing.farmerProfileImageUrl ? (
                          <img src={listing.farmerProfileImageUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          listing.farmerName?.charAt(0) || "F"
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-bold text-lg group-hover:text-primary transition-colors">{listing.farmerName || "ფერმერი"}</p>
                          <ExternalLink className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                        </div>
                        {listing.farmName && (
                          <p className="text-sm text-muted-foreground">{listing.farmName}</p>
                        )}
                        {listing.farmerVerified ? (
                          <span className="flex items-center gap-1 text-sm font-semibold text-primary mt-0.5">
                            <ShieldCheck className="w-4 h-4" /> ვერიფიცირებული
                          </span>
                        ) : (
                          <span className="text-sm text-muted-foreground">ვერ არის ვერიფიცირებული</span>
                        )}
                      </div>
                    </Link>
                    {isRestaurant && (
                      <button
                        onClick={handleSaveSupplier}
                        title={isSupplierSaved ? "მომწოდებლიდან ამოშლა" : "მომწოდებლის შენახვა"}
                        className={`shrink-0 w-9 h-9 rounded-full border flex items-center justify-center transition-all ${
                          isSupplierSaved
                            ? "bg-primary text-primary-foreground border-primary"
                            : "border-border text-muted-foreground hover:text-primary hover:border-primary/50"
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isSupplierSaved ? "fill-current" : ""}`} />
                      </button>
                    )}
                  </div>

                  {/* Rating */}
                  {listing.averageRating != null && (
                    <div className="flex items-center gap-2 mb-2">
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map(s => (
                          <Star
                            key={s}
                            className={`w-4 h-4 ${
                              s <= Math.round(listing.averageRating || 0)
                                ? "text-amber-400 fill-current"
                                : "text-muted-foreground"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-sm font-medium">{listing.averageRating.toFixed(1)}</span>
                      <span className="text-sm text-muted-foreground">({listing.reviewCount} შეფასება)</span>
                    </div>
                  )}
                  <div className="mb-4">
                    <ReliabilityBadge userId={listing.farmerId} size="sm" />
                  </div>
                </div>

                {/* Trust Block */}
                <div className="bg-muted/50 rounded-xl p-4 space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                    დაცვა და უსაფრთხოება
                  </p>
                  {[
                    "მხოლოდ ვერიფიცირებული ფერმერები",
                    "დაცული B2B კომუნიკაცია",
                    "ხელშეკრულების ასისტენტი",
                  ].map(text => (
                    <div key={text} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                      <span>{text}</span>
                    </div>
                  ))}
                </div>

                {/* CTA */}
                {userProfile?.role === "restaurant" && (
                  <Button
                    size="lg"
                    className="w-full text-lg shadow-xl"
                    isLoading={startChat.isPending}
                    onClick={handleContact}
                  >
                    <MessageSquare className="w-5 h-5 mr-2" /> დაიწყე უსაფრთხო ჩატი
                  </Button>
                )}

                <p className="text-center text-xs text-muted-foreground flex items-center justify-center gap-1.5">
                  <Calendar className="w-3 h-3" />
                  განთავსებულია: {format(new Date(listing.createdAt), "dd MMM yyyy")}
                </p>
              </div>
            </Card>
          </div>

          {/* Farmer Reviews Section */}
          {(farmerReviews?.totalCount ?? 0) > 0 && (
            <Card className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <Star className="w-5 h-5 text-amber-500 fill-current" />
                <h2 className="font-bold text-lg">ფერმერის შეფასებები</h2>
                <span className="ml-auto text-sm text-muted-foreground">
                  {farmerReviews?.averageRating?.toFixed(1)} ★ · {farmerReviews?.totalCount} შეფასება
                </span>
              </div>
              <div className="space-y-4">
                {farmerReviews?.reviews?.slice(0, 3).map((review, idx) => (
                  <div key={idx} className="border-b border-border/60 last:border-0 pb-4 last:pb-0">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="flex">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className={`w-3.5 h-3.5 ${i < review.rating ? "text-amber-400 fill-current" : "text-muted-foreground/20"}`} />
                        ))}
                      </div>
                      <span className="text-xs text-muted-foreground">{review.reviewerName || "მყიდველი"}</span>
                      <span className="text-xs text-muted-foreground ml-auto">
                        {format(new Date(review.createdAt), "dd MMM yyyy")}
                      </span>
                    </div>
                    {review.comment && <p className="text-sm text-foreground mt-1">{review.comment}</p>}
                    {review.tags && review.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {review.tags.map(tag => (
                          <span key={tag} className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full">{tag}</span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Leave a Review — for restaurant users who have a conversation with this farmer */}
          {isRestaurant && listing && ratingEligibility?.eligible && (
            <div>
              {!showRatingForm ? (
                <button
                  onClick={() => setShowRatingForm(true)}
                  className="flex items-center gap-2 text-sm text-primary hover:underline font-medium"
                >
                  <PenLine className="w-4 h-4" /> ფერმერის შეფასება
                </button>
              ) : (
                <StarRatingForm
                  revieweeId={listing.farmerId}
                  revieweeName={listing.farmerName ?? undefined}
                  conversationId={farmerConversation?.id}
                  onSuccess={() => setShowRatingForm(false)}
                  onCancel={() => setShowRatingForm(false)}
                />
              )}
            </div>
          )}

          {/* Similar listings */}
          {similarListings.length > 0 && (
            <div className="mt-4 pt-8 border-t border-border">
              <div className="flex items-center gap-2 mb-5">
                <Layers className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-bold">მსგავსი განცხადებები</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {similarListings.map(l => (
                  <ListingCard key={l.id} listing={l} savedListingIds={new Set()} />
                ))}
              </div>
            </div>
          )}

        </div>
      </PageTransition>
    </AppLayout>
  );
}
