import { useState } from "react";
import { useLocation } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Button, Card, Badge } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useGetMyListings, usePublishListing, useArchiveListing } from "@workspace/api-client-react";
import {
  Plus, Package, Eye, Edit3, ChevronRight, MapPin,
  CheckCircle2, Clock, XCircle, Archive, AlertCircle, Truck
} from "lucide-react";

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof CheckCircle2 }> = {
  draft: { label: "მაჭვრინი", color: "bg-muted text-muted-foreground", icon: Clock },
  pending_review: { label: "განხილვაში", color: "bg-amber-100 text-amber-800", icon: Clock },
  published: { label: "გამოქვეყნებული", color: "bg-green-100 text-green-800", icon: CheckCircle2 },
  archived: { label: "არქივი", color: "bg-gray-100 text-gray-600", icon: Archive },
  rejected: { label: "უარყოფილი", color: "bg-red-100 text-red-700", icon: XCircle },
};

const SUPPLY_LABELS: Record<string, string> = {
  one_time: "ერთჯერადი",
  daily: "ყოველდღ.",
  weekly: "კვირეული",
  biweekly: "ორ კვირაში",
  monthly: "თვიური",
  seasonal: "სეზონური",
};

const DELIVERY_LABELS: Record<string, string> = {
  none: "მიტანა არ არის",
  local_only: "ადგილობრივი",
  selected_regions: "შ. რეგიონები",
  anywhere: "ყველგან",
};

export default function MyListings() {
  const { userProfile } = useAuthGuard(true);
  const [, setLocation] = useLocation();
  const [filter, setFilter] = useState<string>("all");

  const { data, isLoading, refetch } = useGetMyListings({ query: { enabled: !!userProfile } });
  const publishListing = usePublishListing();
  const archiveListing = useArchiveListing();

  if (userProfile?.role !== "farmer") {
    return (
      <AppLayout>
        <div className="text-center py-20">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
          <h2 className="text-2xl font-bold">წვდომა შეზღუდულია</h2>
        </div>
      </AppLayout>
    );
  }

  const allListings = data?.listings ?? [];
  const filtered = filter === "all"
    ? allListings
    : allListings.filter(l => l.status === filter);

  const counts = allListings.reduce<Record<string, number>>((acc, l) => {
    acc[l.status] = (acc[l.status] || 0) + 1;
    return acc;
  }, {});

  const handlePublish = (listingId: string) => {
    publishListing.mutate({ listingId }, {
      onSuccess: () => refetch(),
    });
  };

  const handleArchive = (listingId: string) => {
    archiveListing.mutate({ listingId }, {
      onSuccess: () => refetch(),
    });
  };

  return (
    <AppLayout>
      <PageTransition>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-1">ჩემი განცხადებები</h1>
            <p className="text-muted-foreground">
              {allListings.length > 0
                ? `სულ ${allListings.length} განცხადება`
                : "განცხადებები ჯერ არ გაქვთ"}
            </p>
          </div>
          <Button onClick={() => setLocation("/listings/new")} size="lg">
            <Plus className="w-5 h-5 mr-2" /> ახალი განცხადება
          </Button>
        </div>

        {/* Stats Row */}
        {allListings.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
            {Object.entries(STATUS_CONFIG).map(([status, cfg]) => {
              const count = counts[status] || 0;
              if (count === 0) return null;
              const Icon = cfg.icon;
              return (
                <button
                  key={status}
                  onClick={() => setFilter(filter === status ? "all" : status)}
                  className={`p-4 rounded-xl border-2 transition-all text-left ${
                    filter === status ? "border-primary" : "border-border hover:border-primary/30"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Icon className="w-4 h-4 text-primary" />
                    <span className="text-xs font-semibold text-muted-foreground">{cfg.label}</span>
                  </div>
                  <p className="text-2xl font-bold">{count}</p>
                </button>
              );
            })}
            <button
              onClick={() => setFilter("all")}
              className={`p-4 rounded-xl border-2 transition-all text-left ${
                filter === "all" ? "border-primary" : "border-border hover:border-primary/30"
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <Package className="w-4 h-4 text-primary" />
                <span className="text-xs font-semibold text-muted-foreground">სულ</span>
              </div>
              <p className="text-2xl font-bold">{allListings.length}</p>
            </button>
          </div>
        )}

        {/* Listings Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-64 bg-muted animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card className="p-16 text-center border-dashed">
            <Package className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-40" />
            <h3 className="text-xl font-bold mb-2">განცხადებები ვერ მოიძებნა</h3>
            <p className="text-muted-foreground mb-6">შექმენით თქვენი პირველი განცხადება</p>
            <Button onClick={() => setLocation("/listings/new")}>
              <Plus className="w-4 h-4 mr-2" /> ახალი განცხადება
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map(listing => {
              const statusCfg = STATUS_CONFIG[listing.status] ?? STATUS_CONFIG.draft;
              const StatusIcon = statusCfg.icon;
              const imageUrl = listing.thumbnailUrl ||
                "https://images.unsplash.com/photo-1595856317585-6134a6e3557e?w=800&h=600&fit=crop";

              return (
                <Card
                  key={listing.id}
                  className="overflow-hidden flex flex-col hover:shadow-lg transition-all duration-300 group"
                >
                  {/* Thumbnail */}
                  <div className="relative aspect-[16/9] bg-muted overflow-hidden">
                    <img
                      src={imageUrl}
                      alt={listing.productName}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute top-3 left-3">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${statusCfg.color}`}>
                        <StatusIcon className="w-3 h-3" />
                        {statusCfg.label}
                      </span>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-5 flex flex-col flex-grow">
                    <h3 className="font-bold text-base mb-1 line-clamp-1">
                      {listing.productName}
                      {listing.variety && <span className="text-muted-foreground font-normal"> ({listing.variety})</span>}
                    </h3>

                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mb-4">
                      {listing.regionName && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {listing.regionName}
                        </span>
                      )}
                      {listing.deliveryType && (
                        <span className="flex items-center gap-1">
                          <Truck className="w-3 h-3" /> {DELIVERY_LABELS[listing.deliveryType] || listing.deliveryType}
                        </span>
                      )}
                      {listing.supplyFrequency && (
                        <span>{SUPPLY_LABELS[listing.supplyFrequency] || listing.supplyFrequency}</span>
                      )}
                    </div>

                    <div className="flex items-end justify-between mb-4 mt-auto">
                      <div>
                        {listing.pricePerUnit ? (
                          <span className="text-xl font-bold text-foreground">
                            ₾{listing.pricePerUnit}
                            {listing.unitType && <span className="text-sm font-normal text-muted-foreground">/{listing.unitType}</span>}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-sm">ფასი ≠ მითითებული</span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 pt-4 border-t border-border">
                      {listing.status === "draft" && (
                        <Button
                          size="sm"
                          className="flex-1 text-xs"
                          isLoading={publishListing.isPending}
                          onClick={() => handlePublish(listing.id)}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> გამოქვეყნება
                        </Button>
                      )}
                      {listing.status === "pending_review" && (
                        <div className="flex-1 flex items-center gap-1.5 text-xs text-amber-700 font-medium">
                          <Clock className="w-3.5 h-3.5" /> განხილვაში
                        </div>
                      )}
                      {listing.status === "published" && (
                        <button
                          onClick={() => setLocation(`/listings/${listing.id}`)}
                          className="flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" /> ნახვა
                        </button>
                      )}
                      {(listing.status === "published" || listing.status === "pending_review") && (
                        <button
                          onClick={() => handleArchive(listing.id)}
                          disabled={archiveListing.isPending}
                          className="flex items-center justify-center gap-1.5 px-3 py-2 border border-border rounded-lg text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-50"
                          title="არქივირება"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        className="flex items-center justify-center gap-1.5 px-3 py-2 border border-border rounded-lg text-xs font-semibold hover:bg-muted transition-colors"
                        onClick={() => setLocation(`/listings/${listing.id}/edit`)}
                        title="რედაქტირება"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setLocation(`/listings/${listing.id}`)}
                        className="flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </PageTransition>
    </AppLayout>
  );
}
