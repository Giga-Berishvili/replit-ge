import { useState, useCallback, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation, useRoute } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Button, Card, Input, Badge } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import {
  useListCategories,
  useListProductsByCategory,
  useListRegions,
  useListMunicipalities,
  useCreateListing,
  usePublishListing,
  useAddListingImage,
  useAddListingDocument,
  useUpdateListingDraft,
  useGetMarketPrices,
  useGetListingById,
} from "@workspace/api-client-react";
import {
  ChevronRight, ChevronLeft, CheckCircle2, Package, Truck, MapPin,
  Camera, FileText, DollarSign, RefreshCw, Leaf, FileSignature,
  Eye, Send, Lightbulb, AlertCircle, X, Plus, Trash2, Upload,
  Image as ImageIcon, Shield, FlaskConical, Award, FileCheck,
} from "lucide-react";

const TOTAL_STEPS = 15;

const steps = [
  { id: 1, label: "კატეგორია", icon: Package },
  { id: 2, label: "პროდუქტი", icon: Package },
  { id: 3, label: "ჯიში", icon: Leaf },
  { id: 4, label: "რეგიონი", icon: MapPin },
  { id: 5, label: "მუნიციპ.", icon: MapPin },
  { id: 6, label: "მიწოდება", icon: Truck },
  { id: 7, label: "ზონები", icon: MapPin },
  { id: 8, label: "ფასი", icon: DollarSign },
  { id: 9, label: "რაოდენ.", icon: Package },
  { id: 10, label: "სიხშირე", icon: RefreshCw },
  { id: 11, label: "წარმოება", icon: Leaf },
  { id: 12, label: "აღწერა", icon: FileSignature },
  { id: 13, label: "ფოტოები", icon: Camera },
  { id: 14, label: "დოკუმენტები", icon: FileText },
  { id: 15, label: "გამოქვეყნება", icon: Send },
];

const schema = z.object({
  categoryId: z.string().min(1, "კატეგორია სავალდებულოა"),
  productId: z.string().optional(),
  productName: z.string().min(2, "პროდუქტის სახელი სავალდებულოა"),
  variety: z.string().optional(),
  regionId: z.string().optional(),
  municipality: z.string().optional(),
  deliveryType: z.enum(["none", "local_only", "selected_regions", "anywhere"]).default("none"),
  deliveryRegions: z.array(z.string()).optional(),
  deliveryRateMode: z.enum(["free", "paid"]).default("free"),
  deliveryRates: z.array(z.object({
    regionId: z.string(),
    regionName: z.string(),
    price: z.number().min(0),
  })).optional(),
  pricePerUnit: z.coerce.number().positive("ფასი უნდა იყოს დადებითი").optional(),
  unitType: z.string().min(1, "ერთეული სავალდებულოა").default("კგ"),
  minOrderQty: z.coerce.number().positive().optional(),
  availableStock: z.coerce.number().positive().optional(),
  priceNegotiable: z.boolean().default(false),
  supplyFrequency: z.enum(["one_time", "daily", "weekly", "biweekly", "monthly", "seasonal", "custom"]).default("weekly"),
  supplyQtyPerPeriod: z.coerce.number().positive().optional(),
  supplyNotes: z.string().optional(),
  productionType: z.enum(["open_field", "greenhouse", "soil_grown", "mixed", "hydroponic", "organic_certified"]).optional(),
  feedType: z.enum(["grain_fed", "grass_fed", "mixed", "organic"]).optional(),
  productionNotes: z.string().optional(),
  description: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

const DELIVERY_OPTIONS = [
  { value: "none", label: "მიტანა არ შეიძლება", desc: "მხოლოდ საკუთარ ადგილას" },
  { value: "local_only", label: "ადგილობრივი", desc: "მუნიციპალიტეტის ფარგლებში" },
  { value: "selected_regions", label: "შერჩეულ რეგიონებში", desc: "თქვენ ირჩევთ" },
  { value: "anywhere", label: "მთელ საქართველოში", desc: "ნებისმიერ ადგილას" },
];

const SUPPLY_OPTIONS = [
  { value: "one_time", label: "ერთჯერადი" },
  { value: "daily", label: "ყოველდღიური" },
  { value: "weekly", label: "კვირეული" },
  { value: "biweekly", label: "ორ კვირაში ერთხელ" },
  { value: "monthly", label: "თვიური" },
  { value: "seasonal", label: "სეზონური" },
];

const PRODUCTION_OPTIONS = [
  { value: "open_field", label: "ღია მინდვრი" },
  { value: "greenhouse", label: "სათბური" },
  { value: "soil_grown", label: "ნიადაგში" },
  { value: "mixed", label: "შერეული" },
  { value: "hydroponic", label: "ჰიდროპონიკა" },
  { value: "organic_certified", label: "სერტ. ორგანული" },
];

const FEED_OPTIONS = [
  { value: "grain_fed", label: "🌾 მარცვლით კვება" },
  { value: "grass_fed", label: "🌿 ბალახით კვება" },
  { value: "mixed", label: "🔀 შერეული კვება" },
  { value: "organic", label: "🌱 ორგანული კვება" },
];

const ANIMAL_CATEGORIES = ["meat", "fish", "dairy", "eggs"];
const PLANT_CATEGORIES = ["vegetables", "fruits", "herbs", "flowers", "grains", "seedlings"];
const SPECIALTY_CATEGORIES = ["honey", "wine", "nuts", "mushrooms"];

const UNIT_OPTIONS = ["კგ", "გ", "ც", "ლ", "ყუთი", "კ/კ", "მ²"];

const DOC_TYPE_OPTIONS = [
  { value: "license", label: "ლიცენზია", icon: Shield },
  { value: "lab_result", label: "ლაბ. შედეგი", icon: FlaskConical },
  { value: "veterinary_cert", label: "ვეტ. სერტ.", icon: Award },
  { value: "food_safety_cert", label: "სურ. უსაფ.", icon: FileCheck },
  { value: "analysis_report", label: "ანალიზი", icon: FileText },
  { value: "other", label: "სხვა", icon: FileText },
] as const;

type DocType = typeof DOC_TYPE_OPTIONS[number]["value"];

interface ImageEntry { url: string; saved: boolean; id?: string }
interface DocEntry { url: string; fileName: string; docType: DocType; saved: boolean; id?: string }

const SAMPLE_UNSPLASH_IMAGES = [
  "https://images.unsplash.com/photo-1519996529931-28324d5a630e?w=800",
  "https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800",
  "https://images.unsplash.com/photo-1470549638415-0a0755be0619?w=800",
];

function PhotoGuidancePanel() {
  return (
    <Card className="bg-amber-50 border-amber-200 p-4">
      <div className="flex gap-3">
        <Lightbulb className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-amber-900 mb-1.5">ფოტოს გაიდლაინი</p>
          <ul className="text-sm text-amber-800 space-y-0.5">
            <li>• ბუნებრივ განათებაში გადაიღეთ</li>
            <li>• ნათლად ჩანდეს პროდუქტი</li>
            <li>• მინ. 800×600 px</li>
            <li>• სუფთა ან ბუნებრივი ფონი</li>
          </ul>
        </div>
      </div>
    </Card>
  );
}

function StepIndicator({ current, total }: { current: number; total: number }) {
  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-muted-foreground">ნაბიჯი {current} / {total}</span>
        <span className="text-sm font-medium text-primary">{Math.round((current / total) * 100)}%</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-all duration-500"
          style={{ width: `${(current / total) * 100}%` }}
        />
      </div>
      <div className="flex gap-1.5 mt-4 flex-wrap">
        {steps.map((step) => {
          const Icon = step.icon;
          const done = step.id < current;
          const active = step.id === current;
          return (
            <div
              key={step.id}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
                active ? "bg-primary text-primary-foreground" :
                done ? "bg-primary/15 text-primary" :
                "bg-muted text-muted-foreground"
              }`}
            >
              {done ? <CheckCircle2 className="w-3 h-3" /> : <Icon className="w-3 h-3" />}
              <span className="hidden sm:inline">{step.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ListingCreationWizard() {
  const { userProfile } = useAuthGuard(true);
  const [, setLocation] = useLocation();
  const [matchEdit, editParams] = useRoute("/listings/:id/edit");
  const editId = matchEdit ? editParams?.id : null;

  const [step, setStep] = useState(1);
  const [createdId, setCreatedId] = useState<string | null>(editId ?? null);
  const [images, setImages] = useState<ImageEntry[]>([]);
  const [docs, setDocs] = useState<DocEntry[]>([]);
  const [newDocType, setNewDocType] = useState<DocType>("license");
  const [autosaving, setAutosaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [categorySearch, setCategorySearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const lastAutosave = useRef<Record<string, unknown>>({});

  const { data: existingListing } = useGetListingById(editId ?? "", {
    query: { enabled: !!editId },
  });

  const createListing = useCreateListing();
  const publishListing = usePublishListing();
  const addImage = useAddListingImage();
  const addDocument = useAddListingDocument();
  const updateDraft = useUpdateListingDraft();

  const [isImageUploading, setIsImageUploading] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [isDocUploading, setIsDocUploading] = useState(false);
  const [docUploadError, setDocUploadError] = useState<string | null>(null);
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  async function uploadImageFile(file: File) {
    if (!createdId) return;
    setIsImageUploading(true);
    setImageUploadError(null);
    const sortOrder = images.length;
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("sortOrder", String(sortOrder));
      const res = await fetch(`${base}/api/listings/${createdId}/upload-image`, {
        method: "POST", credentials: "include", body: formData,
      });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json() as { id: string; url: string };
      setImages(prev => [...prev, { url: data.url, saved: true, id: data.id }]);
    } catch {
      setImageUploadError("ფოტოს ატვირთვა ვერ მოხერხდა. სცადეთ თავიდან.");
    } finally {
      setIsImageUploading(false);
    }
  }

  async function uploadDocumentFile(file: File, docType: DocType) {
    if (!createdId) return;
    setIsDocUploading(true);
    setDocUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentType", docType);
      formData.append("fileName", file.name);
      const res = await fetch(`${base}/api/listings/${createdId}/upload-document`, {
        method: "POST", credentials: "include", body: formData,
      });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json() as { id: string; url: string; fileName: string; documentType: string };
      setDocs(prev => [...prev, { url: data.url, fileName: data.fileName, docType: data.documentType as DocType, saved: true, id: data.id }]);
    } catch {
      setDocUploadError("დოკუმენტის ატვირთვა ვერ მოხერხდა. სცადეთ თავიდან.");
    } finally {
      setIsDocUploading(false);
    }
  }

  const pendingDocType = useRef<DocType>("license");

  const { data: categories } = useListCategories();
  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      deliveryType: "none",
      supplyFrequency: "weekly",
      priceNegotiable: false,
      unitType: "კგ",
      deliveryRegions: [],
      deliveryRateMode: "free",
      deliveryRates: [],
    },
  });

  // Pre-populate form when editing an existing listing
  useEffect(() => {
    if (!existingListing) return;
    form.reset({
      categoryId: existingListing.categoryId ?? "",
      productName: existingListing.productName ?? "",
      variety: existingListing.variety ?? undefined,
      regionId: existingListing.regionId ?? undefined,
      municipality: existingListing.municipality ?? undefined,
      deliveryType: (existingListing.deliveryType as FormData["deliveryType"]) ?? "none",
      deliveryRegions: (existingListing.deliveryRegions as string[]) ?? [],
      deliveryRateMode: (existingListing.deliveryRateMode as FormData["deliveryRateMode"]) ?? "free",
      deliveryRates: (existingListing.deliveryRates as FormData["deliveryRates"]) ?? [],
      pricePerUnit: existingListing.pricePerUnit ? Number(existingListing.pricePerUnit) : undefined,
      unitType: existingListing.unitType ?? "კგ",
      minOrderQty: existingListing.minOrderQty ? Number(existingListing.minOrderQty) : undefined,
      availableStock: existingListing.availableStock ? Number(existingListing.availableStock) : undefined,
      priceNegotiable: existingListing.priceNegotiable ?? false,
      supplyFrequency: (existingListing.supplyFrequency as FormData["supplyFrequency"]) ?? "weekly",
      supplyQtyPerPeriod: existingListing.supplyQtyPerPeriod ? Number(existingListing.supplyQtyPerPeriod) : undefined,
      supplyNotes: existingListing.supplyNotes ?? undefined,
      productionType: (existingListing.productionType as FormData["productionType"]) ?? undefined,
      description: existingListing.description ?? undefined,
    });
    // Pre-load existing images
    if (existingListing.images?.length) {
      setImages(existingListing.images.map((img: { url: string; id?: string }) => ({ url: img.url, saved: true, id: img.id })));
    }
    // Pre-load existing documents
    if (existingListing.documents?.length) {
      setDocs(existingListing.documents.map((doc: { url: string; fileName: string; documentType: string; id?: string }) => ({
        url: doc.url,
        fileName: doc.fileName ?? "document",
        docType: (doc.documentType as DocType) ?? "other",
        saved: true,
        id: doc.id,
      })));
    }
    lastAutosave.current = { categoryId: existingListing.categoryId };
  }, [existingListing]);

  const watchedCategoryId = form.watch("categoryId");
  const watchedProductId = form.watch("productId");
  const watchedRegionId = form.watch("regionId");
  const watchedDeliveryType = form.watch("deliveryType");

  const { data: products } = useListProductsByCategory(watchedCategoryId || "", {
    query: { enabled: !!watchedCategoryId },
  });
  const { data: regions } = useListRegions();
  const { data: municipalities } = useListMunicipalities(watchedRegionId || "", {
    query: { enabled: !!watchedRegionId },
  });
  const { data: marketPriceData } = useGetMarketPrices(
    { categoryId: watchedCategoryId || undefined, productId: watchedProductId || undefined },
    { query: { enabled: !!watchedCategoryId } }
  );

  const doAutosave = useCallback(async (id: string) => {
    const vals = form.getValues();
    const patch: Record<string, unknown> = {};
    const fieldMap: Record<string, unknown> = {
      categoryId: vals.categoryId,
      productName: vals.productName,
      productId: vals.productId,
      variety: vals.variety,
      regionId: vals.regionId,
      municipality: vals.municipality,
      deliveryType: vals.deliveryType,
      deliveryRegions: vals.deliveryRegions,
      deliveryRateMode: vals.deliveryRateMode,
      deliveryRates: vals.deliveryRates,
      pricePerUnit: vals.pricePerUnit,
      unitType: vals.unitType,
      minOrderQty: vals.minOrderQty,
      availableStock: vals.availableStock,
      priceNegotiable: vals.priceNegotiable,
      supplyFrequency: vals.supplyFrequency,
      supplyQtyPerPeriod: vals.supplyQtyPerPeriod,
      supplyNotes: vals.supplyNotes,
      productionType: vals.productionType,
      productionNotes: vals.productionNotes,
      description: vals.description,
    };
    for (const [k, v] of Object.entries(fieldMap)) {
      if (v !== undefined && v !== null && v !== "" && JSON.stringify(v) !== JSON.stringify(lastAutosave.current[k])) {
        patch[k] = v;
      }
    }
    if (Object.keys(patch).length === 0) return;
    setAutosaving(true);
    try {
      await updateDraft.mutateAsync({ listingId: id, data: patch });
      lastAutosave.current = { ...lastAutosave.current, ...patch };
    } catch (_) {
    } finally {
      setAutosaving(false);
    }
  }, [form, updateDraft]);

  const nextStep = async () => {
    const fields = getStepFields(step);
    const valid = await form.trigger(fields as (keyof FormData)[]);
    if (!valid) return;

    // In create mode (no createdId), create a draft when leaving step 1
    if (step === 1 && !createdId && !editId) {
      await handleCreateDraft();
      return;
    }

    if (createdId) {
      await doAutosave(createdId);
    }

    setStep(s => Math.min(s + 1, TOTAL_STEPS));
  };

  const prevStep = () => setStep(s => Math.max(s - 1, 1));

  const handleCreateDraft = async () => {
    const data = form.getValues();
    setCreateError(null);
    try {
      const res = await createListing.mutateAsync({
        data: {
          ...data,
          categoryId: data.categoryId,
          productName: data.productName || "სახელი მოგვიანებით",
          pricePerUnit: data.pricePerUnit,
          minOrderQty: data.minOrderQty,
          availableStock: data.availableStock,
          supplyQtyPerPeriod: data.supplyQtyPerPeriod,
          deliveryRegions: data.deliveryRegions || [],
        }
      });
      setCreatedId(res.id);
      lastAutosave.current = { categoryId: data.categoryId };
      setStep(s => Math.min(s + 1, TOTAL_STEPS));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "განცხადების შექმნა ვერ მოხერხდა";
      setCreateError(msg);
    }
  };

  const handleRemoveImage = (url: string) => {
    setImages(prev => prev.filter(img => img.url !== url));
  };

  const handleAddSampleImage = (sampleUrl: string) => {
    if (!createdId) return;
    const tempEntry: ImageEntry = { url: sampleUrl, saved: false };
    setImages(prev => [...prev, tempEntry]);
    const sortOrder = images.length;
    addImage.mutate({ listingId: createdId, data: { url: sampleUrl, sortOrder } }, {
      onSuccess: (res) => {
        setImages(prev => prev.map(img => img.url === sampleUrl && !img.saved ? { ...img, saved: true, id: res.id } : img));
      },
      onError: () => {
        setImages(prev => prev.filter(img => !(img.url === sampleUrl && !img.saved)));
      },
    });
  };

  const handlePublish = async () => {
    if (!createdId) return;
    publishListing.mutate({ listingId: createdId });
  };

  function getStepFields(s: number): (keyof FormData)[] {
    switch (s) {
      case 1: return ["categoryId"];
      case 2: return ["productName"];
      case 3: return [];
      case 4: return ["regionId"];
      case 5: return [];
      case 6: return ["deliveryType"];
      case 7: return [];
      case 8: return ["pricePerUnit", "unitType"];
      case 9: return ["minOrderQty"];
      case 10: return ["supplyFrequency"];
      case 11: return [];
      case 12: return [];
      default: return [];
    }
  }

  if (userProfile?.role !== "farmer") {
    return (
      <AppLayout>
        <div className="text-center py-20">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
          <h2 className="text-2xl font-bold">წვდომა შეზღუდულია</h2>
          <p className="text-muted-foreground mt-2">მხოლოდ ფერმერებს შეუძლიათ განცხადებების შექმნა.</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <PageTransition className="max-w-2xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold mb-2">ახალი განცხადება</h1>
              <p className="text-muted-foreground">შეავსეთ ინფორმაცია პროდუქტის შესახებ</p>
            </div>
            {autosaving && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-full">
                <div className="w-2 h-2 bg-primary rounded-full animate-pulse" />
                ინახება...
              </div>
            )}
            {createdId && !autosaving && (
              <div className="flex items-center gap-1.5 text-xs text-green-700 bg-green-50 border border-green-200 px-3 py-1.5 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" />
                შენახულია
              </div>
            )}
          </div>
        </div>

        <StepIndicator current={step} total={TOTAL_STEPS} />

        <Card className="p-6 sm:p-8 shadow-sm">
          {/* Step 1: Category */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">კატეგორია</h2>
                <p className="text-muted-foreground text-sm">აირჩიეთ თქვენი პროდუქტის კატეგორია</p>
              </div>
              <div className="relative">
                <input
                  type="search"
                  value={categorySearch}
                  onChange={e => setCategorySearch(e.target.value)}
                  placeholder="კატეგორიის ძიება..."
                  className="w-full border border-border rounded-xl px-4 py-3 pl-10 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <Package className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {categories?.categories
                  .filter(cat => !categorySearch || cat.nameKa.toLowerCase().includes(categorySearch.toLowerCase()))
                  .map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        form.setValue("categoryId", cat.id);
                        form.setValue("productId", "");
                        form.setValue("productName", "");
                        setCategorySearch("");
                      }}
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        form.watch("categoryId") === cat.id
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40 hover:bg-muted/50"
                      }`}
                    >
                      <div className="text-2xl mb-2">{cat.icon}</div>
                      <div className="text-sm font-semibold">{cat.nameKa}</div>
                    </button>
                  ))}
              </div>
              {form.formState.errors.categoryId && (
                <p className="text-destructive text-sm">{form.formState.errors.categoryId.message}</p>
              )}
            </div>
          )}

          {/* Step 2: Product */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">პროდუქტი</h2>
                <p className="text-muted-foreground text-sm">დაასახელეთ პროდუქტი</p>
              </div>
              {products?.products && products.products.length > 0 && (
                <div>
                  <label className="text-sm font-semibold mb-3 block">სტანდარტული პროდუქტი (სურვილისამებრ)</label>
                  <div className="relative mb-3">
                    <input
                      type="search"
                      value={productSearch}
                      onChange={e => setProductSearch(e.target.value)}
                      placeholder="პროდუქტის ძიება..."
                      className="w-full border border-border rounded-xl px-4 py-2.5 pl-9 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                    <Package className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {products.products
                      .filter(p => !productSearch || p.nameKa.toLowerCase().includes(productSearch.toLowerCase()))
                      .map(p => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            form.setValue("productId", p.id);
                            form.setValue("productName", p.nameKa);
                            setProductSearch("");
                          }}
                          className={`px-4 py-2 rounded-lg border text-sm font-medium transition-all ${
                            form.watch("productId") === p.id
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border hover:border-primary/40"
                          }`}
                        >
                          {p.nameKa}
                        </button>
                      ))}
                  </div>
                </div>
              )}
              <div>
                <label className="text-sm font-semibold mb-2 block">პროდუქტის სახელი *</label>
                <Input
                  {...form.register("productName")}
                  placeholder="მაგ. ჩერი პომიდორი, ყვითელი კიტრი..."
                  className={form.formState.errors.productName ? "border-destructive" : ""}
                />
                {form.formState.errors.productName && (
                  <p className="text-destructive text-sm mt-1">{form.formState.errors.productName.message}</p>
                )}
              </div>
            </div>
          )}

          {/* Step 3: Variety & Details */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">ჯიში და დეტალები</h2>
                <p className="text-muted-foreground text-sm">მიუთითეთ ჯიში, ასეთის არსებობის შემთხვევაში</p>
              </div>
              <div>
                <label className="text-sm font-semibold mb-2 block">ჯიში / ვარიანტი</label>
                <Input
                  {...form.register("variety")}
                  placeholder="მაგ. საფერავი, ბეჭდვური, პრიმა..."
                />
                <p className="text-xs text-muted-foreground mt-1.5">არ გაქვთ კონკრეტული ჯიში? გამოტოვეთ ეს ველი.</p>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex gap-3">
                <Lightbulb className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div className="text-sm text-blue-800">
                  <p className="font-semibold mb-1">რატომ არის ჯიში მნიშვნელოვანი?</p>
                  <p>რესტორნები და HoReCa მყიდველები ხშირად ეძებენ კონკრეტულ ჯიშებს. მაგ. „საფერავი", „ველური ყვავილი", „ადგილობრივი ბულგარული".</p>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Region */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">რეგიონი</h2>
                <p className="text-muted-foreground text-sm">სად მდებარეობს თქვენი მეურნეობა?</p>
              </div>
              <div>
                <label className="text-sm font-semibold mb-2 block">რეგიონი *</label>
                <select
                  {...form.register("regionId")}
                  onChange={(e) => {
                    form.setValue("regionId", e.target.value);
                    form.setValue("municipality", "");
                  }}
                  className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="">– რეგიონი –</option>
                  {regions?.regions.map(r => (
                    <option key={r.id} value={r.id}>{r.nameKa}</option>
                  ))}
                </select>
              </div>
              <div className="bg-muted/50 rounded-xl p-4">
                <p className="text-sm text-muted-foreground">შეარჩიეთ ის რეგიონი, სადაც თქვენი მეურნეობა ან საწყობი მდებარეობს. ეს ეხმარება მყიდველებს ლოგისტიკის დაგეგმვაში.</p>
              </div>
            </div>
          )}

          {/* Step 5: Municipality */}
          {step === 5 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">მუნიციპალიტეტი</h2>
                <p className="text-muted-foreground text-sm">კონკრეტული ადგილმდებარეობა</p>
              </div>
              {municipalities?.municipalities && municipalities.municipalities.length > 0 ? (
                <div>
                  <label className="text-sm font-semibold mb-2 block">მუნიციპალიტეტი</label>
                  <select
                    {...form.register("municipality")}
                    className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="">– მუნიციპალიტეტი –</option>
                    {municipalities.municipalities.map(m => (
                      <option key={m.id} value={m.nameKa}>{m.nameKa}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="bg-muted/50 rounded-xl p-5 text-center">
                  <MapPin className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">
                    {form.watch("regionId") ? "ეს რეგიონი ანაწილებს მთლიანად. გამოტოვეთ ეს ნაბიჯი." : "გთხოვთ, ჯერ შეარჩიოთ რეგიონი."}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Step 6: Delivery Type */}
          {step === 6 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">მიწოდების სახეობა</h2>
                <p className="text-muted-foreground text-sm">როგორ მიაწვდით პროდუქტს?</p>
              </div>
              <div className="space-y-3">
                {DELIVERY_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => form.setValue("deliveryType", opt.value as FormData["deliveryType"])}
                    className={`w-full p-4 rounded-xl border-2 text-left transition-all flex items-start gap-4 ${
                      form.watch("deliveryType") === opt.value
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/40"
                    }`}
                  >
                    <Truck className={`w-5 h-5 mt-0.5 shrink-0 ${form.watch("deliveryType") === opt.value ? "text-primary" : "text-muted-foreground"}`} />
                    <div>
                      <div className="font-semibold">{opt.label}</div>
                      <div className="text-sm text-muted-foreground">{opt.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 7: Delivery Zones + Pricing */}
          {step === 7 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">მიწოდება და ტარიფი</h2>
                <p className="text-muted-foreground text-sm">ზონები და ტრანსპორტირების ღირებულება</p>
              </div>

              {/* Zone selection */}
              {(watchedDeliveryType === "anywhere") ? (
                <div className="bg-green-50 border border-green-200 dark:bg-green-950/30 dark:border-green-800 rounded-xl p-5 flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-green-800 dark:text-green-400">მთელი საქართველო</p>
                    <p className="text-sm text-green-700 dark:text-green-500">ეროვნული მიწოდება — ყველა რეგიონში მიაქვს.</p>
                  </div>
                </div>
              ) : (watchedDeliveryType === "none") ? (
                <div className="bg-muted/60 rounded-xl p-5 flex items-center gap-3">
                  <MapPin className="w-6 h-6 text-muted-foreground shrink-0" />
                  <div>
                    <p className="font-semibold">მიტანა არ შეიძლება</p>
                    <p className="text-sm text-muted-foreground">მყიდველი თავად ჩამოდის.</p>
                  </div>
                </div>
              ) : (watchedDeliveryType === "local_only") ? (
                <div className="bg-blue-50 border border-blue-200 dark:bg-blue-950/30 dark:border-blue-800 rounded-xl p-5 flex items-center gap-3">
                  <MapPin className="w-6 h-6 text-blue-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-blue-800 dark:text-blue-400">ადგილობრივი მიტანა</p>
                    <p className="text-sm text-blue-700 dark:text-blue-500">მუნიციპალიტეტის ფარგლებში.</p>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-sm font-semibold mb-3 block">შეარჩიეთ მიწოდების რეგიონები</label>
                  <div className="flex flex-wrap gap-2">
                    {regions?.regions.map(r => {
                      const selectedRegions = form.watch("deliveryRegions") || [];
                      const isSelected = selectedRegions.includes(r.id);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            const curr = form.watch("deliveryRegions") || [];
                            const next = isSelected ? curr.filter(id => id !== r.id) : [...curr, r.id];
                            form.setValue("deliveryRegions", next);
                            // Also remove rates for deselected regions
                            if (isSelected) {
                              const rates = form.watch("deliveryRates") || [];
                              form.setValue("deliveryRates", rates.filter(rate => rate.regionId !== r.id));
                            }
                          }}
                          className={`px-3 py-1.5 rounded-lg border text-sm font-medium transition-all ${
                            isSelected ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/40"
                          }`}
                        >
                          {r.nameKa}
                        </button>
                      );
                    })}
                  </div>
                  {(form.watch("deliveryRegions") || []).length === 0 && (
                    <p className="text-sm text-muted-foreground mt-3">შეარჩიეთ სულ მცირე ერთი რეგიონი.</p>
                  )}
                </div>
              )}

              {/* Delivery pricing — only when delivery is possible */}
              {watchedDeliveryType !== "none" && (
                <div className="space-y-4 pt-2 border-t border-border/60">
                  <div>
                    <label className="text-sm font-semibold mb-3 block flex items-center gap-2">
                      <Truck className="w-4 h-4 text-primary" />
                      ტრანსპორტირების ტარიფი
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      {(["free", "paid"] as const).map(mode => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            form.setValue("deliveryRateMode", mode);
                            if (mode === "free") form.setValue("deliveryRates", []);
                          }}
                          className={`p-4 rounded-xl border-2 text-left transition-all ${
                            form.watch("deliveryRateMode") === mode
                              ? "border-primary bg-primary/5"
                              : "border-border hover:border-primary/40"
                          }`}
                        >
                          <div className="text-lg mb-1">{mode === "free" ? "🆓" : "₾"}</div>
                          <div className="font-semibold text-sm">{mode === "free" ? "უფასო მიტანა" : "ფასიანი მიტანა"}</div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {mode === "free" ? "ტრანსპორტირება ჩართულია ფასში" : "ტარიფი რეგიონის მიხედვით"}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Per-region price inputs when paid */}
                  {form.watch("deliveryRateMode") === "paid" && (() => {
                    const allRegions = regions?.regions ?? [];
                    const selectedRegionIds = form.watch("deliveryRegions") || [];
                    // Show only selected regions for "selected_regions", all for "anywhere"/"local_only"
                    const targetRegions = watchedDeliveryType === "selected_regions"
                      ? allRegions.filter(r => selectedRegionIds.includes(r.id))
                      : watchedDeliveryType === "local_only"
                        ? allRegions.filter(r => r.id === form.watch("regionId"))
                        : allRegions;

                    const rates = form.watch("deliveryRates") || [];
                    const getRate = (regionId: string) => rates.find(r => r.regionId === regionId)?.price ?? "";
                    const setRate = (regionId: string, regionName: string, price: number) => {
                      const current = form.watch("deliveryRates") || [];
                      const withoutThis = current.filter(r => r.regionId !== regionId);
                      form.setValue("deliveryRates", price > 0 ? [...withoutThis, { regionId, regionName, price }] : withoutThis);
                    };

                    if (targetRegions.length === 0) {
                      return (
                        <p className="text-sm text-muted-foreground">ჯერ შეარჩიეთ მიწოდების ზონები.</p>
                      );
                    }

                    return (
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-muted-foreground">ტარიფი რეგიონის მიხედვით (₾)</label>
                        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                          {targetRegions.map(r => (
                            <div key={r.id} className="flex items-center gap-3">
                              <span className="flex-1 text-sm font-medium min-w-0 truncate">{r.nameKa}</span>
                              <div className="relative w-28 shrink-0">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">₾</span>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  placeholder="0"
                                  value={getRate(r.id)}
                                  onChange={e => setRate(r.id, r.nameKa, parseFloat(e.target.value) || 0)}
                                  className="w-full border border-border rounded-lg pl-7 pr-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground">0₾ ნიშნავს, რომ ის კონკრეტული ტარიფი მოლაპარაკებით განისაზღვრება.</p>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {/* Step 8: Pricing */}
          {step === 8 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">ფასი</h2>
                <p className="text-muted-foreground text-sm">განსაზღვრეთ ერთეულის ფასი</p>
              </div>
              {/* Market price reference hint */}
              {marketPriceData?.prices && marketPriceData.prices.length > 0 && (() => {
                const ref = marketPriceData.prices[0];
                return (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-1">
                      <DollarSign className="w-4 h-4 text-amber-600" />
                      <span className="text-sm font-semibold text-amber-800">საბაზრო საცნობარო ფასი</span>
                    </div>
                    <p className="text-sm text-amber-700">
                      <strong>₾{ref.minPrice} – ₾{ref.maxPrice}</strong> / {ref.unit}
                      {ref.avgPrice && <span className="ml-2 text-amber-600">(საშ. ₾{ref.avgPrice})</span>}
                    </p>
                    <p className="text-xs text-amber-600 mt-1">წყარო: {ref.dataSource || "AgroLink Georgia"}{ref.validFrom ? ` · ${new Date(ref.validFrom).toLocaleDateString("ka-GE")}` : ""}</p>
                    <p className="text-xs text-amber-500/80 mt-1.5 border-t border-amber-200 pt-1.5">
                      ინდიკატური მიმართულება — არ წარმოადგენს გარანტირებულ ფასს.
                    </p>
                  </div>
                );
              })()}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold mb-2 block">ფასი (₾) *</label>
                  <Input
                    {...form.register("pricePerUnit", { valueAsNumber: true })}
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    className={form.formState.errors.pricePerUnit ? "border-destructive" : ""}
                  />
                  {form.formState.errors.pricePerUnit && (
                    <p className="text-destructive text-sm mt-1">{form.formState.errors.pricePerUnit.message}</p>
                  )}
                </div>
                <div>
                  <label className="text-sm font-semibold mb-2 block">ერთეული *</label>
                  <select
                    {...form.register("unitType")}
                    className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    {UNIT_OPTIONS.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  {...form.register("priceNegotiable")}
                  className="w-4 h-4 rounded accent-primary"
                />
                <span className="text-sm font-medium">ფასი მოლაპარაკების საგანია</span>
              </label>
            </div>
          )}

          {/* Step 9: Quantities */}
          {step === 9 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">რაოდენობა და მარაგი</h2>
                <p className="text-muted-foreground text-sm">მინიმალური შეკვეთა და ხელმისაწვდომი მარაგი</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold mb-2 block">მინ. შეკვეთა</label>
                  <Input {...form.register("minOrderQty", { valueAsNumber: true })} type="number" placeholder="10" />
                  <p className="text-xs text-muted-foreground mt-1">ყველაზე პატარა შეკვეთა</p>
                </div>
                <div>
                  <label className="text-sm font-semibold mb-2 block">ხელმისაწვდომი მარაგი</label>
                  <Input {...form.register("availableStock", { valueAsNumber: true })} type="number" placeholder="500" />
                  <p className="text-xs text-muted-foreground mt-1">სულ {form.watch("unitType") || "ერთ."}-ში</p>
                </div>
              </div>
              <div className="bg-muted/50 rounded-xl p-4">
                <p className="text-sm text-muted-foreground">გამოხატეთ რაოდენობები <strong>{form.watch("unitType") || "კგ"}</strong>-ში. რესტორნები ამ ინფორმაციით გეგმავენ შესყიდვებს.</p>
              </div>
            </div>
          )}

          {/* Step 10: Supply Frequency */}
          {step === 10 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">მიწოდების სიხშირე</h2>
                <p className="text-muted-foreground text-sm">რამდენად ხშირად შეგიძლიათ მიწოდება?</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {SUPPLY_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => form.setValue("supplyFrequency", opt.value as FormData["supplyFrequency"])}
                    className={`p-4 rounded-xl border-2 text-center text-sm font-semibold transition-all ${
                      form.watch("supplyFrequency") === opt.value
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-border hover:border-primary/40"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold mb-2 block">რაოდენობა პერიოდზე</label>
                  <Input {...form.register("supplyQtyPerPeriod", { valueAsNumber: true })} type="number" placeholder="100" />
                </div>
              </div>
              <div>
                <label className="text-sm font-semibold mb-2 block">დამატებითი ინფო მიწოდებაზე</label>
                <textarea
                  {...form.register("supplyNotes")}
                  className="w-full border border-border rounded-xl px-4 py-3 text-sm resize-none bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  rows={3}
                  placeholder="მაგ. ვაწვდი ორშაბათ-პარასკევი..."
                />
              </div>
            </div>
          )}

          {/* Step 11: Production Details — dynamic by category */}
          {step === 11 && (() => {
            const isAnimal = ANIMAL_CATEGORIES.includes(watchedCategoryId || "");
            const isPlant = PLANT_CATEGORIES.includes(watchedCategoryId || "");
            return (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold mb-1">წარმოების დეტალები</h2>
                  <p className="text-muted-foreground text-sm">
                    {isAnimal ? "ცხოველის კვება და მოვლა" : isPlant ? "გამოყვანის მეთოდი" : "წარმოების შესახებ"}
                  </p>
                </div>

                {/* Animal categories → feed type */}
                {isAnimal && (
                  <div>
                    <label className="text-sm font-semibold mb-3 block">კვების სახეობა</label>
                    <div className="flex flex-wrap gap-2">
                      {FEED_OPTIONS.map(opt => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => form.setValue("feedType", opt.value as FormData["feedType"])}
                          className={`px-4 py-2 rounded-lg border text-sm font-medium transition-all ${
                            form.watch("feedType") === opt.value
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border hover:border-primary/40"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">რა კვებაზეა გამოყვანილი ცხოველი / თევზი?</p>
                  </div>
                )}

                {/* Plant categories → production type (greenhouse/hydroponic etc.) */}
                {isPlant && (
                  <div>
                    <label className="text-sm font-semibold mb-3 block">გამოყვანის მეთოდი</label>
                    <div className="flex flex-wrap gap-2">
                      {PRODUCTION_OPTIONS.map(opt => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => form.setValue("productionType", opt.value as FormData["productionType"])}
                          className={`px-4 py-2 rounded-lg border text-sm font-medium transition-all ${
                            form.watch("productionType") === opt.value
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border hover:border-primary/40"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Specialty (wine, honey, nuts, mushrooms) → just notes */}
                {!isAnimal && !isPlant && (
                  <div className="bg-muted/50 rounded-xl p-4">
                    <p className="text-sm text-muted-foreground">ამ კატეგორიისთვის ჩაწერეთ პროდუქციის წარმოების სპეციფიკა ქვემოთ.</p>
                  </div>
                )}

                <div>
                  <label className="text-sm font-semibold mb-2 block">
                    {isAnimal ? "ჯიში / სხვა ინფო" : isPlant ? "დამატებითი შენიშვნები" : "წარმოების დეტალები"}
                  </label>
                  <textarea
                    {...form.register("productionNotes")}
                    className="w-full border border-border rounded-xl px-4 py-3 text-sm resize-none bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                    rows={4}
                    placeholder={
                      isAnimal
                        ? "მაგ. ქართული ჯიში, ბუნებრივ გარემოში გაზრდილი, ანტიბიოტიკების გარეშე..."
                        : isPlant
                        ? "მაგ. სერტიფიცირებული ორგანული, ნაყოფი კრეფილია ხელით..."
                        : "მაგ. ადგილობრივი ჯიში, ტრადიციული მეთოდი..."
                    }
                  />
                </div>
              </div>
            );
          })()}

          {/* Step 12: Description */}
          {step === 12 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">აღწერა</h2>
                <p className="text-muted-foreground text-sm">დეტალური ინფორმაცია მყიდველებისთვის</p>
              </div>
              <div>
                <label className="text-sm font-semibold mb-2 block">პროდუქტის სრული აღწერა</label>
                <textarea
                  {...form.register("description")}
                  className="w-full border border-border rounded-xl px-4 py-3 text-sm resize-none bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  rows={7}
                  placeholder="დეტალურად აღწერეთ: წარმოშობა, გემო, ხარისხი, შენახვის პირობები..."
                />
              </div>
              {createListing.isError && (
                <Card className="bg-destructive/5 border-destructive/20 p-4 flex gap-3">
                  <AlertCircle className="w-5 h-5 text-destructive shrink-0" />
                  <p className="text-sm text-destructive">განცხადება ვერ შეიქმნა. გთხოვთ სცადოთ ხელახლა.</p>
                </Card>
              )}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex gap-3">
                <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <p className="text-sm text-blue-800">შემდეგ ნაბიჯზე განცხადება ავტომატურად შეინახება, შემდეგ შეძლებთ ფოტოებისა და დოკუმენტების დამატებას.</p>
              </div>
            </div>
          )}

          {/* Step 13: Images */}
          {step === 13 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">პროდუქტის ფოტოები</h2>
                <p className="text-muted-foreground text-sm">დაამატეთ მაღალხარისხიანი ფოტოები (URL)</p>
              </div>

              <PhotoGuidancePanel />

              {images.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-muted-foreground">{images.length} ფოტო დამატებულია</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {images.map((img, i) => (
                      <div key={i} className="relative group rounded-xl overflow-hidden aspect-square bg-muted">
                        <img
                          src={img.url}
                          alt={`ფოტო ${i + 1}`}
                          className="w-full h-full object-cover"
                          onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/400x400?text=?"; }}
                        />
                        {img.saved && (
                          <div className="absolute top-2 right-2 bg-green-500 rounded-full p-0.5">
                            <CheckCircle2 className="w-3 h-3 text-white" />
                          </div>
                        )}
                        {!img.saved && (
                          <div className="absolute top-2 right-2 bg-amber-500 rounded-full p-0.5 animate-pulse">
                            <div className="w-3 h-3 rounded-full bg-white/80" />
                          </div>
                        )}
                        <button
                          onClick={() => handleRemoveImage(img.url)}
                          className="absolute bottom-2 right-2 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <label className="text-sm font-semibold block">ფოტოს ატვირთვა</label>
                <label className={`flex flex-col items-center justify-center gap-2 w-full border-2 border-dashed rounded-xl p-6 cursor-pointer transition-colors ${isImageUploading ? "border-primary/40 bg-primary/5 cursor-not-allowed" : "border-border hover:border-primary/40 hover:bg-muted/50"}`}>
                  {isImageUploading ? (
                    <>
                      <RefreshCw className="w-8 h-8 text-primary animate-spin" />
                      <span className="text-sm text-primary font-medium">ატვირთვა…</span>
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-8 h-8 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">დააჭირეთ ფოტოს ასარჩევად (JPG, PNG, WEBP)</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={isImageUploading || !createdId}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        e.target.value = "";
                        await uploadImageFile(file);
                      }
                    }}
                  />
                </label>
                {imageUploadError && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {imageUploadError}
                  </p>
                )}
                <div>
                  <p className="text-xs text-muted-foreground mb-2">ან გამოიყენეთ სატესტო ნიმუში:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_UNSPLASH_IMAGES.map((url, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleAddSampleImage(url)}
                        className="px-2.5 py-1 rounded-md border border-dashed border-border text-xs hover:border-primary hover:text-primary transition-colors"
                      >
                        ნიმუში {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {images.length === 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-amber-800">ფოტოების გარეშე განცხადებას ნაკლები ყურადღება ექნება. გირჩევთ მინ. 1 ფოტო დაამატოთ.</p>
                </div>
              )}
            </div>
          )}

          {/* Step 14: Documents */}
          {step === 14 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">სერტიფიკატები & დოკუმენტები</h2>
                <p className="text-muted-foreground text-sm">ხარისხის სერტიფიკატები ზრდის ნდობას (სურვილისამებრ)</p>
              </div>

              {docs.length > 0 && (
                <div className="space-y-2">
                  {docs.map((doc, i) => {
                    const typeInfo = DOC_TYPE_OPTIONS.find(d => d.value === doc.docType);
                    const Icon = typeInfo?.icon || FileText;
                    return (
                      <div key={i} className="flex items-center gap-3 p-3 bg-muted/40 rounded-xl border border-border">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{doc.fileName}</p>
                          <p className="text-xs text-muted-foreground">{typeInfo?.label || doc.docType}</p>
                        </div>
                        {doc.saved ? (
                          <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border-2 border-amber-400 border-t-transparent animate-spin shrink-0" />
                        )}
                        <button onClick={() => setDocs(prev => prev.filter((_, j) => j !== i))}>
                          <X className="w-4 h-4 text-muted-foreground hover:text-destructive transition-colors" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <Card className="p-4 space-y-4 border-dashed">
                <p className="text-sm font-semibold">ახალი დოკუმენტის დამატება</p>
                <div>
                  <label className="text-xs text-muted-foreground mb-1.5 block">დოკუმენტის ტიპი</label>
                  <div className="flex flex-wrap gap-2">
                    {DOC_TYPE_OPTIONS.map(opt => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setNewDocType(opt.value)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                            newDocType === opt.value
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border hover:border-primary/40"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <label className={`flex flex-col items-center justify-center gap-2 w-full border-2 border-dashed rounded-xl p-5 cursor-pointer transition-colors ${isDocUploading ? "border-primary/40 bg-primary/5 cursor-not-allowed" : "border-border hover:border-primary/40 hover:bg-muted/50"}`}>
                  {isDocUploading ? (
                    <>
                      <RefreshCw className="w-7 h-7 text-primary animate-spin" />
                      <span className="text-sm text-primary font-medium">ატვირთვა…</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-7 h-7 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">დააჭირეთ ფაილის ასარჩევად (PDF, JPG, PNG)</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                    className="hidden"
                    disabled={isDocUploading || !createdId}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        e.target.value = "";
                        await uploadDocumentFile(file, newDocType);
                      }
                    }}
                  />
                </label>
                {docUploadError && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {docUploadError}
                  </p>
                )}
              </Card>

              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex gap-3">
                <Shield className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <p className="text-sm text-blue-800">
                  სერტიფიკატები ზრდის HoReCa მყიდველების ნდობას. ვეტ. სერტ., ბიო ლიცენზია, ლაბ. შედეგი — ყველა მნიშვნელოვანია.
                </p>
              </div>
            </div>
          )}

          {/* Step 15: Preview & Publish */}
          {step === 15 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">გამოქვეყნება</h2>
                <p className="text-muted-foreground text-sm">განიხილეთ და გამოაქვეყნეთ</p>
              </div>

              <div className="bg-muted/50 rounded-2xl p-5 space-y-3">
                <PreviewRow label="კატეგორია" value={
                  categories?.categories.find(c => c.id === form.watch("categoryId"))?.nameKa || "–"
                } />
                <PreviewRow label="პროდუქტი" value={form.watch("productName") || "–"} />
                {form.watch("variety") && <PreviewRow label="ჯიში" value={form.watch("variety") || ""} />}
                <PreviewRow label="ფასი" value={
                  form.watch("pricePerUnit")
                    ? `₾${form.watch("pricePerUnit")} / ${form.watch("unitType")}`
                    : "–"
                } />
                <PreviewRow label="მიწოდება" value={
                  (() => {
                    const type = DELIVERY_OPTIONS.find(d => d.value === form.watch("deliveryType"))?.label || "–";
                    const rateMode = form.watch("deliveryRateMode");
                    if (form.watch("deliveryType") === "none") return type;
                    return `${type} · ${rateMode === "free" ? "უფასო" : "ფასიანი"}`;
                  })()
                } />
                <PreviewRow label="სიხშირე" value={
                  SUPPLY_OPTIONS.find(s => s.value === form.watch("supplyFrequency"))?.label || "–"
                } />
                <PreviewRow label="ფოტოები" value={`${images.length} ცალი`} />
                <PreviewRow label="დოკუმენტები" value={`${docs.length} ცალი`} />
                {form.watch("description") && (
                  <div className="border-t border-border pt-3">
                    <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">აღწერა</p>
                    <p className="text-sm line-clamp-3">{form.watch("description")}</p>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {publishListing.isSuccess ? (
                  <div className="flex items-center gap-2 text-blue-700 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <p className="text-sm font-medium">განცხადება გაიგზავნა განხილვაზე! გადამოწმების შემდეგ გამოქვეყნდება.</p>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-green-700 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <p className="text-sm font-medium">განცხადება შეინახა. გამოაგზავნეთ განხილვაზე!</p>
                  </div>
                )}
                {!publishListing.isSuccess && (
                  <Button
                    className="w-full"
                    size="lg"
                    onClick={handlePublish}
                    isLoading={publishListing.isPending}
                  >
                    <Send className="w-5 h-5 mr-2" /> გამოაგზავნე განხილვაზე
                  </Button>
                )}
                <Button variant="outline" className="w-full" onClick={() => setLocation("/my-listings")}>
                  <Eye className="w-5 h-5 mr-2" /> ჩემი განცხადებები
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Error display */}
        {createError && (
          <div className="mt-4 flex items-start gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{createError}</span>
          </div>
        )}

        {/* Navigation */}
        {step < TOTAL_STEPS && (
          <div className="flex gap-4 mt-6">
            {step > 1 && (
              <Button variant="outline" onClick={prevStep} className="flex-1">
                <ChevronLeft className="w-5 h-5 mr-1" /> უკან
              </Button>
            )}
            <Button onClick={nextStep} className="flex-1" isLoading={step === 1 && createListing.isPending}>
              შემდეგი <ChevronRight className="w-5 h-5 ml-1" />
            </Button>
          </div>
        )}
        {step === TOTAL_STEPS && (
          <Button variant="outline" onClick={prevStep} className="w-full mt-6">
            <ChevronLeft className="w-5 h-5 mr-1" /> უკან
          </Button>
        )}
      </PageTransition>
    </AppLayout>
  );
}

function PreviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center text-sm">
      <span className="text-muted-foreground font-medium">{label}</span>
      <span className="font-semibold text-right">{value}</span>
    </div>
  );
}
