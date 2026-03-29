import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { WizardLayout } from "@/components/shared/WizardLayout";
import { SearchableMultiSelect } from "@/components/ui/SearchableMultiSelect";
import { Input, Label } from "@/components/ui/design-system";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  useGetFarmerProfile,
  useUpsertFarmerProfile,
  useListRegions,
  useListMunicipalities,
} from "@workspace/api-client-react";
import { useUpload } from "@workspace/object-storage-web";
import { Camera, Loader2, User } from "lucide-react";

const STEPS = [
  { id: "personal", label: "პირადი ინფორმაცია" },
  { id: "location", label: "მდებარეობა" },
  { id: "agriculture", label: "სოფლის მეურნეობის ტიპი" },
  { id: "products", label: "პროდუქტები" },
  { id: "bio", label: "ბიო და ფოტო" },
  { id: "review", label: "გადახედვა" },
];

const AGRICULTURE_TYPES = [
  { value: "crop_farming", label: "მიწათმოქმედება" },
  { value: "livestock", label: "მეცხოველეობა" },
  { value: "dairy", label: "რძის მეურნეობა" },
  { value: "poultry", label: "მეფრინველეობა" },
  { value: "beekeeping", label: "მეფუტკრეობა" },
  { value: "viticulture", label: "მევენახეობა" },
  { value: "horticulture", label: "მებოსტნეობა" },
  { value: "aquaculture", label: "თევზმეურნეობა" },
  { value: "organic", label: "ბიოლოგიური მეურნეობა" },
  { value: "greenhouse", label: "სათბური" },
  { value: "fruit_growing", label: "ხილის გაშენება" },
  { value: "hazelnut", label: "თხილის მოყვანა" },
];

const PRODUCT_TYPES = [
  { value: "vegetables", label: "ბოსტნეული" },
  { value: "fruits", label: "ხილი" },
  { value: "dairy", label: "რძის პროდუქტები" },
  { value: "meat", label: "ხორცი" },
  { value: "poultry_eggs", label: "ფრინველი / კვერცხი" },
  { value: "honey", label: "თაფლი" },
  { value: "wine", label: "ღვინო / ჭაჭა" },
  { value: "grains", label: "მარცვლეული" },
  { value: "herbs", label: "სურსათი / მწვანილი" },
  { value: "nuts", label: "კაკალი / თხილი" },
  { value: "fish", label: "თევზი" },
  { value: "organic_veg", label: "ბიო ბოსტნეული" },
];

const step0Schema = z.object({
  farmName: z.string().min(1, "ფერმის სახელი სავალდებულოა"),
  phone: z.string().optional(),
});

const step1Schema = z.object({
  regionId: z.string().optional(),
  municipalityId: z.string().optional(),
  village: z.string().optional(),
  address: z.string().optional(),
});

const step2Schema = z.object({
  agricultureTypes: z.array(z.string()).min(1, "აირჩიეთ მინიმუმ ერთი ტიპი"),
});

const step3Schema = z.object({
  productTypes: z.array(z.string()).min(1, "აირჩიეთ მინიმუმ ერთი პროდუქტი"),
});

const step4Schema = z.object({
  bio: z.string().optional(),
  profileImageUrl: z.string().url("შეიყვანეთ სწორი URL ფორმატი").optional().or(z.literal("")),
});

const fullSchema = step0Schema
  .merge(step1Schema)
  .merge(step2Schema)
  .merge(step3Schema)
  .merge(step4Schema);

type FormValues = z.infer<typeof fullSchema>;

const stepSchemas = [step0Schema, step1Schema, step2Schema, step3Schema, step4Schema];

export default function FarmerOnboarding() {
  const { userProfile, isLoading: isAuthLoading } = useAuthGuard(true);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  const { data: regions } = useListRegions();
  const { data: existingProfile } = useGetFarmerProfile({ query: { enabled: !!userProfile } });
  const upsert = useUpsertFarmerProfile();

  const form = useForm<FormValues>({
    resolver: zodResolver(fullSchema),
    defaultValues: {
      farmName: "", phone: "", regionId: "", municipalityId: "",
      village: "", address: "", agricultureTypes: [], productTypes: [],
      bio: "", profileImageUrl: "",
    },
  });

  const { watch, setValue, register, trigger, formState: { errors } } = form;

  const photoUpload = useUpload({
    onSuccess: (response) => {
      const imageUrl = `${base}/api/storage${response.objectPath}`;
      form.setValue("profileImageUrl", imageUrl);
      setUploadingPhoto(false);
      toast({ title: "ფოტო ატვირთულია!" });
    },
    onError: () => {
      setUploadingPhoto(false);
      toast({ title: "ფოტოს ატვირთვა ვერ მოხერხდა", variant: "destructive" });
    },
  });

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    photoUpload.uploadFile(file);
  };
  const values = watch();

  const { data: municipalities } = useListMunicipalities(values.regionId ?? "", {
    query: { enabled: !!values.regionId },
  });

  useEffect(() => {
    if (existingProfile) {
      form.reset({
        farmName: existingProfile.farmName ?? "",
        phone: existingProfile.phone ?? "",
        regionId: existingProfile.regionId ?? "",
        municipalityId: existingProfile.municipalityId ?? "",
        village: existingProfile.village ?? "",
        address: existingProfile.address ?? "",
        agricultureTypes: existingProfile.agricultureTypes ?? [],
        productTypes: existingProfile.productTypes ?? [],
        bio: existingProfile.bio ?? "",
        profileImageUrl: existingProfile.profileImageUrl ?? "",
      });
    }
  }, [existingProfile]);

  const regionOptions = (regions?.regions ?? []).map(r => ({ value: r.id, label: r.name }));
  const municipalityOptions = (municipalities?.municipalities ?? []).map(m => ({ value: m.id, label: m.name }));

  function autosave() {
    const data = form.getValues();
    upsert.mutate({ data: { ...data, profileImageUrl: data.profileImageUrl || undefined } });
  }

  async function handleNext() {
    if (step < stepSchemas.length) {
      const stepFields = Object.keys(stepSchemas[step].shape) as Array<keyof FormValues>;
      const valid = await trigger(stepFields);
      if (!valid) return;
    }
    autosave();
    setStep(s => s + 1);
  }

  function handleSubmit() {
    const data = form.getValues();
    upsert.mutate({ data: { ...data, profileImageUrl: data.profileImageUrl || undefined } }, {
      onSuccess: () => {
        toast({ title: "პროფილი შენახულია!", description: "თქვენი ფერმის პროფილი წარმატებით განახლდა." });
        setLocation("/profile");
      },
      onError: () => {
        toast({ title: "შეცდომა", description: "პროფილის შენახვა ვერ მოხერხდა.", variant: "destructive" });
      },
    });
  }

  if (isAuthLoading) {
    return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-10 w-10 border-4 border-primary border-t-transparent" /></div>;
  }

  return (
    <WizardLayout
      title={STEPS[step].label}
      steps={STEPS}
      currentStep={step}
      onBack={step > 0 ? () => setStep(s => s - 1) : undefined}
      onNext={handleNext}
      onSubmit={handleSubmit}
      isLastStep={step === STEPS.length - 1}
      isLoading={upsert.isPending}
    >
      {step === 0 && (
        <div className="space-y-6">
          <div>
            <Label htmlFor="farmName" className="text-base font-semibold mb-2 block">
              ფერმის სახელი <span className="text-red-500">*</span>
            </Label>
            <Input
              id="farmName"
              {...register("farmName")}
              placeholder="მაგ: გიორგის ეკო ფერმა"
              className="text-base h-12"
            />
            {errors.farmName && (
              <p className="text-sm text-red-500 mt-1.5">{errors.farmName.message}</p>
            )}
            <p className="text-xs text-muted-foreground mt-1.5">ეს სახელი გამოჩნდება თქვენს ლისთინგებზე</p>
          </div>
          <div>
            <Label htmlFor="phone" className="text-base font-semibold mb-2 block">ტელეფონი</Label>
            <Input
              id="phone"
              type="tel"
              {...register("phone")}
              placeholder="+995 5XX XX XX XX"
              className="text-base h-12"
            />
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-6">
          <div>
            <Label className="text-base font-semibold mb-2 block">რეგიონი</Label>
            <select
              value={values.regionId ?? ""}
              onChange={e => {
                setValue("regionId", e.target.value);
                setValue("municipalityId", "");
              }}
              className="w-full h-12 rounded-xl border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            >
              <option value="">აირჩიეთ რეგიონი...</option>
              {regionOptions.map(r => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          {values.regionId && (
            <div>
              <Label className="text-base font-semibold mb-2 block">მუნიციპალიტეტი</Label>
              <select
                value={values.municipalityId ?? ""}
                onChange={e => setValue("municipalityId", e.target.value)}
                className="w-full h-12 rounded-xl border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              >
                <option value="">აირჩიეთ მუნიციპალიტეტი...</option>
                {municipalityOptions.map(m => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <Label htmlFor="village" className="text-base font-semibold mb-2 block">სოფელი / დასახლება</Label>
            <Input
              id="village"
              {...register("village")}
              placeholder="მაგ: ნინოწმინდა"
              className="text-base h-12"
            />
          </div>
          <div>
            <Label htmlFor="address" className="text-base font-semibold mb-2 block">ზუსტი მისამართი</Label>
            <Input
              id="address"
              {...register("address")}
              placeholder="მაგ: ქ. თბილისი, ვაზისუბნის ქ. 5"
              className="text-base h-12"
            />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <p className="text-muted-foreground text-sm leading-relaxed">
            მონიშნეთ ყველა ის სოფლის მეურნეობის სახეობა, რომელსაც ეწევით.
          </p>
          <SearchableMultiSelect
            options={AGRICULTURE_TYPES}
            value={values.agricultureTypes}
            onChange={v => setValue("agricultureTypes", v, { shouldValidate: true })}
            placeholder="სოფლის მეურნეობის ტიპები..."
            searchPlaceholder="ძიება ტიპებში..."
          />
          {errors.agricultureTypes && (
            <p className="text-sm text-red-500">{errors.agricultureTypes.message as string}</p>
          )}
          {values.agricultureTypes.length > 0 && (
            <p className="text-xs text-primary font-medium">
              შერჩეულია: {values.agricultureTypes.length} ტიპი
            </p>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <p className="text-muted-foreground text-sm leading-relaxed">
            მონიშნეთ ყველა ის პროდუქტი, რომლის წარმოებასა ან მიყიდვას გეგმავთ.
          </p>
          <SearchableMultiSelect
            options={PRODUCT_TYPES}
            value={values.productTypes}
            onChange={v => setValue("productTypes", v, { shouldValidate: true })}
            placeholder="პროდუქტები..."
            searchPlaceholder="ძიება პროდუქტებში..."
          />
          {errors.productTypes && (
            <p className="text-sm text-red-500">{errors.productTypes.message as string}</p>
          )}
          {values.productTypes.length > 0 && (
            <p className="text-xs text-primary font-medium">
              შერჩეულია: {values.productTypes.length} პროდუქტი
            </p>
          )}
        </div>
      )}

      {step === 4 && (
        <div className="space-y-6">
          <div>
            <Label className="text-base font-semibold mb-2 block">ფერმის შესახებ</Label>
            <Textarea
              {...register("bio")}
              placeholder="მოგვიყევით თქვენი ფერმის შესახებ: გამოცდილება, სპეციალიზაცია, პროდუქციის ხარისხი..."
              rows={5}
              className="text-base resize-none"
            />
          </div>
          <div>
            <Label className="text-base font-semibold mb-3 block">პროფილის ფოტო</Label>
            <div className="flex items-center gap-5">
              <div className="relative shrink-0">
                {values.profileImageUrl ? (
                  <img
                    src={values.profileImageUrl}
                    alt="პროფილი"
                    className="w-24 h-24 rounded-full object-cover border-2 border-border"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                    <User className="w-10 h-10" />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                >
                  {uploadingPhoto ? <Loader2 className="w-5 h-5 text-white animate-spin" /> : <Camera className="w-5 h-5 text-white" />}
                </button>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-input bg-background hover:bg-muted transition-colors text-sm font-medium disabled:opacity-50"
                >
                  {uploadingPhoto ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> ატვირთვა...</>
                  ) : (
                    <><Camera className="w-4 h-4" /> {values.profileImageUrl ? "ფოტოს შეცვლა" : "ფოტოს ატვირთვა"}</>
                  )}
                </button>
                <p className="text-xs text-muted-foreground mt-2">JPG, PNG ან WebP · მაქს. 5MB</p>
                {values.profileImageUrl && (
                  <button
                    type="button"
                    onClick={() => form.setValue("profileImageUrl", "")}
                    className="text-xs text-destructive hover:underline mt-1"
                  >
                    ფოტოს წაშლა
                  </button>
                )}
              </div>
            </div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoChange}
            />
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="space-y-5">
          <div className="bg-muted/50 rounded-2xl p-5 space-y-3">
            <ReviewRow label="ფერმის სახელი" value={values.farmName} />
            <ReviewRow label="ტელეფონი" value={values.phone} />
            <ReviewRow label="რეგიონი" value={regionOptions.find(r => r.value === values.regionId)?.label} />
            <ReviewRow label="მუნიციპალიტეტი" value={municipalityOptions.find(m => m.value === values.municipalityId)?.label} />
            <ReviewRow label="სოფელი" value={values.village} />
            <ReviewRow label="მისამართი" value={values.address} />
            <ReviewRow
              label="სოფლის მეურნეობის ტიპი"
              value={values.agricultureTypes.map(v => AGRICULTURE_TYPES.find(a => a.value === v)?.label).filter(Boolean).join(", ")}
            />
            <ReviewRow
              label="პროდუქტები"
              value={values.productTypes.map(v => PRODUCT_TYPES.find(p => p.value === v)?.label).filter(Boolean).join(", ")}
            />
            <ReviewRow label="ბიო" value={values.bio} />
          </div>
          <p className="text-xs text-muted-foreground text-center">
            შეგიძლიათ ნებისმიერ დროს დაბრუნდეთ და შეცვალოთ ინფორმაცია
          </p>
        </div>
      )}
    </WizardLayout>
  );
}

function ReviewRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex gap-3">
      <span className="text-sm text-muted-foreground shrink-0 w-40">{label}:</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}
