import { useRef, useState, useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ProfileCompletenessWidget } from "@/components/shared/ProfileCompletenessWidget";
import {
  useGetVerificationStatus,
  useGetFarmerProfile,
  useGetRestaurantProfile,
  useGetUserReviews,
} from "@workspace/api-client-react";
import { useUpload } from "@workspace/object-storage-web";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { User, ShieldCheck, ShieldAlert, Mail, Edit3, CheckCircle2, PlusCircle, Star, MessageSquare, Camera, Loader2, Images, Plus, X, ZoomIn } from "lucide-react";

export default function Profile() {
  const { userProfile, isLoading: isAuthLoading } = useAuthGuard(true);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  const photoUpload = useUpload({
    onSuccess: async (response) => {
      const imageUrl = `${base}/api/storage${response.objectPath}`;
      try {
        const endpoint = userProfile?.role === "farmer" ? "/api/profiles/farmer" : "/api/profiles/restaurant";
        const field = userProfile?.role === "farmer" ? "profileImageUrl" : "logoUrl";
        const r = await fetch(`${base}${endpoint}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ [field]: imageUrl }),
        });
        if (r.ok) {
          queryClient.invalidateQueries({ queryKey: ["profiles", "farmer"] });
          queryClient.invalidateQueries({ queryKey: ["profiles", "restaurant"] });
          toast({ title: "ფოტო განახლდა" });
        }
      } catch {
        toast({ title: "შეცდომა", variant: "destructive" });
      } finally {
        setUploadingPhoto(false);
      }
    },
  });

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    photoUpload.uploadFile(file);
  };

  // ── Gallery ────────────────────────────────────────────────────────────────
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [galleryReady, setGalleryReady] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const galleryUpload = useUpload({
    onSuccess: async (response) => {
      const imageUrl = `${base}/api/storage${response.objectPath}`;
      try {
        const r = await fetch(`${base}/api/profiles/gallery`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ imageUrl }),
        });
        if (r.ok) {
          const data = await r.json();
          setGalleryImages(data.galleryImages ?? []);
          queryClient.invalidateQueries({ queryKey: ["profiles", "farmer"] });
          queryClient.invalidateQueries({ queryKey: ["profiles", "restaurant"] });
          toast({ title: "ფოტო დაემატა გალერეაში" });
        } else {
          const err = await r.json();
          toast({ title: err.error ?? "შეცდომა", variant: "destructive" });
        }
      } catch {
        toast({ title: "შეცდომა", variant: "destructive" });
      } finally {
        setUploadingGallery(false);
        if (galleryInputRef.current) galleryInputRef.current.value = "";
      }
    },
  });

  const handleGalleryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingGallery(true);
    galleryUpload.uploadFile(file);
  };

  const handleGalleryDelete = useCallback(async (imageUrl: string) => {
    try {
      const r = await fetch(`${base}/api/profiles/gallery`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ imageUrl }),
      });
      if (r.ok) {
        const data = await r.json();
        setGalleryImages(data.galleryImages ?? []);
        queryClient.invalidateQueries({ queryKey: ["profiles", "farmer"] });
        queryClient.invalidateQueries({ queryKey: ["profiles", "restaurant"] });
      }
    } catch {
      toast({ title: "შეცდომა", variant: "destructive" });
    }
  }, [base, queryClient, toast]);

  const isFarmer = userProfile?.role === "farmer";
  const isRestaurant = userProfile?.role === "restaurant";

  const { data: verifStatus, isLoading: isVerifLoading } = useGetVerificationStatus();
  const { data: farmerProfile, isLoading: isFarmerLoading } = useGetFarmerProfile({
    query: { enabled: isFarmer },
  });
  const { data: restaurantProfile, isLoading: isRestaurantLoading } = useGetRestaurantProfile({
    query: { enabled: isRestaurant },
  });
  const { data: reviewsData } = useGetUserReviews(userProfile?.id ?? "", {
    query: { enabled: !!userProfile?.id },
  });

  // Sync gallery images from fetched profile once ready
  useEffect(() => {
    if (galleryReady) return;
    const raw = isFarmer
      ? (farmerProfile as unknown as { galleryImages?: string[] })?.galleryImages
      : (restaurantProfile as unknown as { galleryImages?: string[] })?.galleryImages;
    if (raw !== undefined) {
      setGalleryImages(raw ?? []);
      setGalleryReady(true);
    }
  }, [farmerProfile, restaurantProfile, isFarmer, galleryReady]);

  const isLoading = isAuthLoading || isVerifLoading || (isFarmer && isFarmerLoading) || (isRestaurant && isRestaurantLoading);

  if (isLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse max-w-3xl mx-auto space-y-4">
          <div className="h-40 bg-muted rounded-2xl" />
          <div className="h-32 bg-muted rounded-2xl" />
          <div className="h-48 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  const completenessScore = isFarmer
    ? farmerProfile?.completenessScore ?? 0
    : restaurantProfile?.completenessScore ?? 0;

  const farmerItems = [
    { label: "ფერმის სახელი", done: !!farmerProfile?.farmName, href: "/onboarding/farmer" },
    { label: "ტელეფონი", done: !!farmerProfile?.phone, href: "/onboarding/farmer" },
    { label: "რეგიონი", done: !!farmerProfile?.regionId, href: "/onboarding/farmer" },
    { label: "სოფლის მეურნეობის ტიპი", done: (farmerProfile?.agricultureTypes?.length ?? 0) > 0, href: "/onboarding/farmer" },
    { label: "პროდუქტები", done: (farmerProfile?.productTypes?.length ?? 0) > 0, href: "/onboarding/farmer" },
    { label: "ბიო", done: !!farmerProfile?.bio, href: "/onboarding/farmer" },
    { label: "ვერიფიკაცია", done: verifStatus?.status === "verified", href: "/verification" },
  ];

  const restaurantItems = [
    { label: "კომპანიის სახელი", done: !!restaurantProfile?.companyName, href: "/onboarding/restaurant" },
    { label: "ტელეფონი", done: !!restaurantProfile?.phone, href: "/onboarding/restaurant" },
    { label: "ბიზნეს ტიპი", done: (restaurantProfile?.businessTypes?.length ?? 0) > 0, href: "/onboarding/restaurant" },
    { label: "რეგიონი", done: !!restaurantProfile?.primaryRegionId, href: "/onboarding/restaurant" },
    { label: "სამართლებრივი სახელი", done: !!restaurantProfile?.legalName, href: "/onboarding/restaurant" },
    { label: "ვერიფიკაცია", done: verifStatus?.status === "verified", href: "/verification" },
  ];

  const completenessItems = isFarmer ? farmerItems : restaurantItems;

  const displayName = isFarmer
    ? farmerProfile?.farmName || `${userProfile?.firstName ?? ""} ${userProfile?.lastName ?? ""}`.trim()
    : restaurantProfile?.companyName || `${userProfile?.firstName ?? ""} ${userProfile?.lastName ?? ""}`.trim();

  const hasProfile = isFarmer ? !!farmerProfile : !!restaurantProfile;

  return (
    <AppLayout>
      <PageTransition className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">ჩემი პროფილი</h1>

        <div className="space-y-6">
          {/* Profile header card */}
          <Card className="p-6">
            <div className="flex items-start gap-5">
              <div className="relative shrink-0 group">
                {(isFarmer ? farmerProfile?.profileImageUrl : restaurantProfile?.logoUrl) ? (
                  <img
                    src={isFarmer ? farmerProfile!.profileImageUrl! : restaurantProfile!.logoUrl!}
                    alt={displayName}
                    className="w-20 h-20 rounded-full object-cover border-2 border-border"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                    <User className="w-9 h-9" />
                  </div>
                )}
                {hasProfile && (
                  <button
                    onClick={() => photoInputRef.current?.click()}
                    disabled={uploadingPhoto}
                    className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    title="ფოტოს შეცვლა"
                  >
                    {uploadingPhoto ? (
                      <Loader2 className="w-5 h-5 text-white animate-spin" />
                    ) : (
                      <Camera className="w-5 h-5 text-white" />
                    )}
                  </button>
                )}
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoChange}
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 flex-wrap mb-1.5">
                  <h2 className="text-xl font-bold truncate">{displayName || "პროფილი"}</h2>
                  <StatusBadge status={verifStatus?.status || "not_started"} />
                </div>
                <div className="flex items-center gap-2 text-muted-foreground text-sm mb-4">
                  <Mail className="w-4 h-4 shrink-0" />
                  <span className="truncate">{userProfile?.email || "ელ-ფოსტა მითითებული არ არის"}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setLocation(isFarmer ? "/onboarding/farmer" : "/onboarding/restaurant")}
                    className="flex items-center gap-1.5"
                  >
                    {hasProfile ? (
                      <><Edit3 className="w-4 h-4" /> პროფილის რედაქტირება</>
                    ) : (
                      <><PlusCircle className="w-4 h-4" /> პროფილის შევსება</>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </Card>

          {/* Profile completeness */}
          <ProfileCompletenessWidget
            score={completenessScore}
            items={completenessItems}
            title="პროფილის სისრულე"
          />

          {/* Verification status card */}
          <Card className={`p-6 border-l-4 ${verifStatus?.status === "verified" ? "border-l-green-500" : "border-l-amber-400"}`}>
            <div className="flex gap-4">
              <div className={`p-3 rounded-full shrink-0 ${verifStatus?.status === "verified" ? "bg-green-100 text-green-600" : "bg-amber-100 text-amber-600"}`}>
                {verifStatus?.status === "verified"
                  ? <ShieldCheck className="w-6 h-6" />
                  : <ShieldAlert className="w-6 h-6" />
                }
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-lg mb-1.5">ვერიფიკაცია</h3>
                <p className="text-muted-foreground text-sm mb-4 leading-relaxed">
                  {verifStatus?.status === "verified"
                    ? "თქვენი პროფილი წარმატებით ვერიფიცირებულია. ნდობის ნიშანი ჩანს თქვენს ლისთინგებზე."
                    : verifStatus?.status === "pending"
                    ? "თქვენი დოკუმენტები გადამოწმების პროცესში. გთხოვთ, დაელოდოთ."
                    : "ვერიფიკაციის გასავლელად ატვირთეთ პირადობის დამადასტურებელი საბუთი."}
                </p>
                {verifStatus?.status !== "verified" && (
                  <Button
                    variant={verifStatus?.status === "pending" ? "outline" : "primary"}
                    size="sm"
                    onClick={() => setLocation("/verification")}
                  >
                    {verifStatus?.status === "pending" ? "სტატუსის ნახვა" : "ვერიფიკაციის გავლა"}
                  </Button>
                )}
                {verifStatus?.status === "verified" && (
                  <div className="flex items-center gap-2 text-green-600 text-sm font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    ვერიფიცირებული
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Farmer-specific profile summary */}
          {isFarmer && farmerProfile && (
            <Card className="p-6">
              <h3 className="font-bold text-lg mb-4">ფერმის ინფორმაცია</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {farmerProfile.farmName && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">ფერმის სახელი</p>
                    <p className="font-semibold">{farmerProfile.farmName}</p>
                  </div>
                )}
                {farmerProfile.phone && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">ტელეფონი</p>
                    <p className="font-semibold">{farmerProfile.phone}</p>
                  </div>
                )}
                {(farmerProfile.agricultureTypes?.length ?? 0) > 0 && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-muted-foreground mb-1.5">სოფლის მეურნეობის ტიპი</p>
                    <div className="flex flex-wrap gap-1.5">
                      {farmerProfile.agricultureTypes!.map((t, i) => (
                        <span key={i} className="bg-primary/10 text-primary text-xs font-medium rounded-md px-2 py-1">{t}</span>
                      ))}
                    </div>
                  </div>
                )}
                {(farmerProfile.productTypes?.length ?? 0) > 0 && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-muted-foreground mb-1.5">პროდუქტები</p>
                    <div className="flex flex-wrap gap-1.5">
                      {farmerProfile.productTypes!.map((t, i) => (
                        <span key={i} className="bg-secondary/60 text-secondary-foreground text-xs font-medium rounded-md px-2 py-1">{t}</span>
                      ))}
                    </div>
                  </div>
                )}
                {farmerProfile.bio && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-muted-foreground mb-1">ბიო</p>
                    <p className="text-sm leading-relaxed text-foreground/80">{farmerProfile.bio}</p>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Restaurant-specific profile summary */}
          {isRestaurant && restaurantProfile && (
            <Card className="p-6">
              <h3 className="font-bold text-lg mb-4">ბიზნეს ინფორმაცია</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {restaurantProfile.legalName && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">სამართლებრივი სახელი</p>
                    <p className="font-semibold">{restaurantProfile.legalName}</p>
                  </div>
                )}
                {restaurantProfile.identificationCode && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">საიდ. კოდი</p>
                    <p className="font-semibold">{restaurantProfile.identificationCode}</p>
                  </div>
                )}
                {restaurantProfile.phone && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">ტელეფონი</p>
                    <p className="font-semibold">{restaurantProfile.phone}</p>
                  </div>
                )}
                {restaurantProfile.businessSize && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">ბიზნეს ზომა</p>
                    <p className="font-semibold capitalize">{restaurantProfile.businessSize}</p>
                  </div>
                )}
                {(restaurantProfile.businessTypes?.length ?? 0) > 0 && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-muted-foreground mb-1.5">ბიზნეს ტიპი</p>
                    <div className="flex flex-wrap gap-1.5">
                      {restaurantProfile.businessTypes!.map((t, i) => (
                        <span key={i} className="bg-primary/10 text-primary text-xs font-medium rounded-md px-2 py-1">{t}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Photo Gallery */}
          {hasProfile && (
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Images className="w-5 h-5 text-primary" />
                  <h3 className="font-bold text-lg">ფოტო გალერეა</h3>
                  <span className="text-sm text-muted-foreground">({galleryImages.length}/12)</span>
                </div>
                {galleryImages.length < 12 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => galleryInputRef.current?.click()}
                    disabled={uploadingGallery}
                    className="flex items-center gap-1.5"
                  >
                    {uploadingGallery ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    ფოტოს დამატება
                  </Button>
                )}
                <input ref={galleryInputRef} type="file" accept="image/*" className="hidden" onChange={handleGalleryChange} />
              </div>
              {galleryImages.length === 0 && !uploadingGallery ? (
                <div className="flex flex-col items-center py-10 gap-3 text-center">
                  <Images className="w-12 h-12 text-muted-foreground/20" />
                  <p className="text-sm text-muted-foreground">გალერეა ცარიელია. დაამატეთ ფოტოები.</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {galleryImages.map((url, i) => (
                    <div key={url + i} className="relative group aspect-square rounded-lg overflow-hidden bg-muted">
                      <img src={url} alt={`gallery-${i}`} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button
                          onClick={() => setLightboxUrl(url)}
                          className="p-1.5 bg-white/20 rounded-full hover:bg-white/40 transition-colors"
                        >
                          <ZoomIn className="w-4 h-4 text-white" />
                        </button>
                        <button
                          onClick={() => handleGalleryDelete(url)}
                          className="p-1.5 bg-red-500/80 rounded-full hover:bg-red-600/80 transition-colors"
                        >
                          <X className="w-4 h-4 text-white" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {uploadingGallery && (
                    <div className="aspect-square rounded-lg bg-muted flex items-center justify-center">
                      <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" />
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}

          {/* Empty state — no profile yet */}
          {!hasProfile && (
            <Card className="p-8 text-center border-dashed border-2">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                <PlusCircle className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="font-bold text-lg mb-2">პროფილი ჯერ არ შევსებულა</h3>
              <p className="text-muted-foreground text-sm mb-6 max-w-sm mx-auto">
                {isFarmer
                  ? "შეავსეთ ფერმის პროფილი, რომ გამოჩნდეთ მყიდველებისთვის."
                  : "შეავსეთ რესტორნის პროფილი ფერმერებთან სანდო ურთიერთობისთვის."}
              </p>
              <Button onClick={() => setLocation(isFarmer ? "/onboarding/farmer" : "/onboarding/restaurant")}>
                პროფილის შევსება
              </Button>
            </Card>
          )}

          {/* Reviews Section */}
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Star className="w-5 h-5 text-amber-500 fill-current" />
              <h2 className="font-bold text-lg">ჩემი შეფასებები</h2>
              {(reviewsData?.reviews?.length ?? 0) > 0 && (
                <span className="ml-auto text-sm text-muted-foreground">
                  {reviewsData?.averageRating?.toFixed(1)} ★ · {reviewsData?.reviews?.length} შეფასება
                </span>
              )}
            </div>
            {(reviewsData?.reviews?.length ?? 0) === 0 ? (
              <div className="flex flex-col items-center text-center py-10 gap-3">
                <MessageSquare className="w-12 h-12 text-muted-foreground/20" />
                <div>
                  <p className="font-medium text-muted-foreground">შეფასება ჯერ არ გაქვთ</p>
                  <p className="text-sm text-muted-foreground/70 mt-1">
                    {isFarmer
                      ? "მყიდველები დატოვებენ შეფასებას თქვენი პირველი გარიგების შემდეგ."
                      : "ფერმერები დატოვებენ შეფასებას თქვენთვის."}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {reviewsData?.reviews?.map((review, idx) => (
                  <div key={idx} className="border-b border-border/60 last:border-0 pb-4 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="flex">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star
                                key={i}
                                className={`w-4 h-4 ${i < (review.rating ?? 0) ? "text-amber-500 fill-current" : "text-muted-foreground/30"}`}
                              />
                            ))}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {review.createdAt ? new Date(review.createdAt).toLocaleDateString("ka-GE") : ""}
                          </span>
                        </div>
                        {review.comment && (
                          <p className="text-sm text-foreground">{review.comment}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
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
