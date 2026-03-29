import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { WizardLayout } from "@/components/shared/WizardLayout";
import { SearchableMultiSelect } from "@/components/ui/SearchableMultiSelect";
import { Input, Label } from "@/components/ui/design-system";
import { useToast } from "@/hooks/use-toast";
import {
  useGetRestaurantProfile,
  useUpsertRestaurantProfile,
  useListRegions,
} from "@workspace/api-client-react";
import { useUpload } from "@workspace/object-storage-web";
import { Building2, Camera, Loader2 } from "lucide-react";

const STEPS = [
  { id: "contact", label: "საკონტაქტო ინფორმაცია" },
  { id: "legal", label: "იურიდიული დეტალები" },
  { id: "business", label: "ბიზნეს ტიპი" },
  { id: "size", label: "ზომა და ფილიალები" },
  { id: "regions", label: "სასყიდი/მიწოდების რეგიონები" },
  { id: "logo", label: "ლოგო" },
  { id: "review", label: "გადახედვა" },
];

const BUSINESS_TYPES = [
  { value: "restaurant", label: "რესტორანი" },
  { value: "hotel", label: "სასტუმრო" },
  { value: "cafe", label: "კაფე / ბარი" },
  { value: "catering", label: "კეთერინგი" },
  { value: "supermarket", label: "სუპერმარკეტი" },
  { value: "wholesale", label: "საბითუმო ვაჭრობა" },
  { value: "school_canteen", label: "სასადილო / სკოლა" },
  { value: "food_processor", label: "სასურსათო გადამამუშავებელი" },
  { value: "bakery", label: "საცხობი" },
];

const BUSINESS_SIZES = [
  { value: "small", label: "მცირე (1–10 თანამშრომელი)" },
  { value: "medium", label: "საშუალო (11–50 თანამშრომელი)" },
  { value: "large", label: "მსხვილი (50+ თანამშრომელი)" },
];

const step0Schema = z.object({
  companyName: z.string().min(1, "კომპანიის სახელი სავალდებულოა"),
  phone: z.string().optional(),
});

const step1Schema = z.object({
  legalName: z.string().optional(),
  identificationCode: z.string().optional(),
});

const step2Schema = z.object({
  businessTypes: z.array(z.string()).min(1, "აირჩიეთ მინიმუმ ერთი ბიზნეს ტიპი"),
});

const step3Schema = z.object({
  businessSize: z.string().optional(),
  branchCount: z.number().positive().optional(),
});

const step4Schema = z.object({
  primaryRegionId: z.string().optional(),
  preferredDeliveryRegions: z.array(z.string()).optional(),
});

const step5Schema = z.object({
  logoUrl: z.string().url("შეიყვანეთ სწორი URL ფორმატი").optional().or(z.literal("")),
});

const fullSchema = step0Schema
  .merge(step1Schema)
  .merge(step2Schema)
  .merge(step3Schema)
  .merge(step4Schema)
  .merge(step5Schema);

type FormValues = z.infer<typeof fullSchema>;

const stepSchemas = [step0Schema, step1Schema, step2Schema, step3Schema, step4Schema, step5Schema];

export default function RestaurantOnboarding() {
  const { userProfile, isLoading: isAuthLoading } = useAuthGuard(true);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  const { data: regions } = useListRegions();
  const { data: existingProfile } = useGetRestaurantProfile({ query: { enabled: !!userProfile } });
  const upsert = useUpsertRestaurantProfile();

  const form = useForm<FormValues>({
    resolver: zodResolver(fullSchema),
    defaultValues: {
      companyName: "", phone: "", legalName: "", identificationCode: "",
      businessTypes: [], businessSize: "", branchCount: undefined,
      primaryRegionId: "", preferredDeliveryRegions: [], logoUrl: "",
    },
  });

  const { watch, setValue, register, trigger, formState: { errors } } = form;
  const values = watch();

  const logoUpload = useUpload({
    onSuccess: (response) => {
      const imageUrl = `${base}/api/storage${response.objectPath}`;
      form.setValue("logoUrl", imageUrl);
      setUploadingLogo(false);
      toast({ title: "ლოგო ატვირთულია!" });
    },
    onError: () => {
      setUploadingLogo(false);
      toast({ title: "ლოგოს ატვირთვა ვერ მოხერხდა", variant: "destructive" });
    },
  });

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    logoUpload.uploadFile(file);
  };

  useEffect(() => {
    if (existingProfile) {
      form.reset({
        companyName: existingProfile.companyName ?? "",
        phone: existingProfile.phone ?? "",
        legalName: existingProfile.legalName ?? "",
        identificationCode: existingProfile.identificationCode ?? "",
        businessTypes: existingProfile.businessTypes ?? [],
        businessSize: existingProfile.businessSize ?? "",
        branchCount: existingProfile.branchCount ?? undefined,
        primaryRegionId: existingProfile.primaryRegionId ?? "",
        preferredDeliveryRegions: existingProfile.preferredDeliveryRegions ?? [],
        logoUrl: existingProfile.logoUrl ?? "",
      });
    }
  }, [existingProfile]);

  const regionOptions = (regions?.regions ?? []).map(r => ({ value: r.id, label: r.name }));

  function autosave() {
    const data = form.getValues();
    upsert.mutate({ data: { ...data, logoUrl: data.logoUrl || undefined } });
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
    upsert.mutate({ data: { ...data, logoUrl: data.logoUrl || undefined } }, {
      onSuccess: () => {
        toast({ title: "პროფილი შენახულია!", description: "თქვენი რესტორნის პროფილი წარმატებით განახლდა." });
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
            <Label className="text-base font-semibold mb-2 block">
              კომპანიის სახელი <span className="text-red-500">*</span>
            </Label>
            <Input
              {...register("companyName")}
              placeholder="მაგ: რესტორანი მაჭახელა"
              className="text-base h-12"
            />
            {errors.companyName && (
              <p className="text-sm text-red-500 mt-1.5">{errors.companyName.message}</p>
            )}
          </div>
          <div>
            <Label className="text-base font-semibold mb-2 block">ტელეფონი</Label>
            <Input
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
            <Label className="text-base font-semibold mb-2 block">სამართლებრივი სახელი</Label>
            <Input
              {...register("legalName")}
              placeholder="მაგ: შპს მაჭახელა"
              className="text-base h-12"
            />
          </div>
          <div>
            <Label className="text-base font-semibold mb-2 block">საიდენტიფიკაციო კოდი</Label>
            <Input
              {...register("identificationCode")}
              placeholder="9 ან 11 ციფრი"
              className="text-base h-12"
            />
            <p className="text-xs text-muted-foreground mt-1.5">
              სავალდებულოა კონტრაქტებისა და გადახდების განხორციელებისთვის
            </p>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <p className="text-muted-foreground text-sm leading-relaxed">
            მონიშნეთ ბიზნესის ყველა ტიპი, რომელიც შეგეხება.
          </p>
          <SearchableMultiSelect
            options={BUSINESS_TYPES}
            value={values.businessTypes}
            onChange={v => setValue("businessTypes", v, { shouldValidate: true })}
            placeholder="ბიზნეს ტიპები..."
            searchPlaceholder="ძიება..."
          />
          {errors.businessTypes && (
            <p className="text-sm text-red-500">{errors.businessTypes.message as string}</p>
          )}
          {values.businessTypes.length > 0 && (
            <p className="text-xs text-primary font-medium">
              შერჩეულია: {values.businessTypes.length} ტიპი
            </p>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-6">
          <div>
            <Label className="text-base font-semibold mb-3 block">ბიზნეს ზომა</Label>
            <div className="space-y-3">
              {BUSINESS_SIZES.map(s => (
                <label
                  key={s.value}
                  className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-colors ${values.businessSize === s.value ? "border-primary bg-primary/5" : "border-input hover:border-muted-foreground/30"}`}
                >
                  <input
                    type="radio"
                    name="businessSize"
                    value={s.value}
                    checked={values.businessSize === s.value}
                    onChange={() => setValue("businessSize", s.value)}
                    className="sr-only"
                  />
                  <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${values.businessSize === s.value ? "border-primary" : "border-muted-foreground/40"}`}>
                    {values.businessSize === s.value && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
                  </span>
                  <span className="text-sm font-medium">{s.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <Label className="text-base font-semibold mb-2 block">ფილიალების რაოდენობა</Label>
            <Input
              type="number"
              min="1"
              value={values.branchCount ?? ""}
              onChange={e => setValue("branchCount", e.target.value === "" ? undefined : Number(e.target.value))}
              placeholder="მაგ: 3"
              className="text-base h-12"
            />
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-6">
          <div>
            <Label className="text-base font-semibold mb-2 block">ძირითადი რეგიონი</Label>
            <select
              value={values.primaryRegionId ?? ""}
              onChange={e => setValue("primaryRegionId", e.target.value)}
              className="w-full h-12 rounded-xl border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            >
              <option value="">აირჩიეთ მთავარი რეგიონი...</option>
              {regionOptions.map(r => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          <div>
            <Label className="text-base font-semibold mb-2 block">სასურველი მიწოდების რეგიონები</Label>
            <SearchableMultiSelect
              options={regionOptions}
              value={values.preferredDeliveryRegions ?? []}
              onChange={v => setValue("preferredDeliveryRegions", v)}
              placeholder="რეგიონები სადაც გსურთ მიწოდება..."
              searchPlaceholder="ძიება რეგიონებში..."
            />
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="space-y-6">
          <p className="text-muted-foreground text-sm leading-relaxed">
            ატვირთეთ კომპანიის ლოგო. ლოგო გამოჩნდება თქვენს პროფილსა და ლისთინგებზე.
          </p>
          <div className="flex items-center gap-6">
            <div className="relative shrink-0 group">
              {values.logoUrl ? (
                <img
                  src={values.logoUrl}
                  alt="ლოგო"
                  className="w-28 h-28 rounded-2xl object-contain border-2 border-border bg-background p-2"
                />
              ) : (
                <div className="w-28 h-28 rounded-2xl bg-primary/10 text-primary flex items-center justify-center border-2 border-dashed border-primary/30">
                  <Building2 className="w-12 h-12 opacity-60" />
                </div>
              )}
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                disabled={uploadingLogo}
                className="absolute inset-0 rounded-2xl bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                {uploadingLogo ? <Loader2 className="w-6 h-6 text-white animate-spin" /> : <Camera className="w-6 h-6 text-white" />}
              </button>
            </div>
            <div className="flex-1">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                disabled={uploadingLogo}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-input bg-background hover:bg-muted transition-colors text-sm font-medium disabled:opacity-50 w-full justify-center"
              >
                {uploadingLogo ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> ატვირთვა...</>
                ) : (
                  <><Camera className="w-4 h-4" /> {values.logoUrl ? "ლოგოს შეცვლა" : "ლოგოს ატვირთვა"}</>
                )}
              </button>
              <p className="text-xs text-muted-foreground mt-2 text-center">JPG, PNG ან WebP · მაქს. 5MB</p>
              {values.logoUrl && (
                <button
                  type="button"
                  onClick={() => form.setValue("logoUrl", "")}
                  className="text-xs text-destructive hover:underline mt-2 w-full text-center block"
                >
                  ლოგოს წაშლა
                </button>
              )}
            </div>
          </div>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleLogoChange}
          />
        </div>
      )}

      {step === 6 && (
        <div className="space-y-5">
          <div className="bg-muted/50 rounded-2xl p-5 space-y-3">
            <ReviewRow label="კომპანია" value={values.companyName} />
            <ReviewRow label="სამართლებრივი სახელი" value={values.legalName} />
            <ReviewRow label="საიდ. კოდი" value={values.identificationCode} />
            <ReviewRow label="ტელეფონი" value={values.phone} />
            <ReviewRow
              label="ბიზნეს ტიპი"
              value={values.businessTypes.map(v => BUSINESS_TYPES.find(b => b.value === v)?.label).filter(Boolean).join(", ")}
            />
            <ReviewRow label="ბიზნეს ზომა" value={BUSINESS_SIZES.find(s => s.value === values.businessSize)?.label} />
            <ReviewRow label="ფილიალები" value={values.branchCount !== undefined ? String(values.branchCount) : undefined} />
            <ReviewRow
              label="მთავარი რეგიონი"
              value={regionOptions.find(r => r.value === values.primaryRegionId)?.label}
            />
            <ReviewRow
              label="მიწოდების რეგიონები"
              value={(values.preferredDeliveryRegions ?? []).map(v => regionOptions.find(r => r.value === v)?.label).filter(Boolean).join(", ")}
            />
            <ReviewRow label="ლოგო URL" value={values.logoUrl} />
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
