import { createContext, useContext, type ReactNode } from "react";

export const DEFAULT_LOCALE = "ka-GE";

export const messages = {
  "ka-GE": {
    app: {
      name: "AgroLink Georgia",
      tagline: "ქართული სოფლის მეურნეობის ციფრული ბაზარი",
    },
    nav: {
      home: "მთავარი",
      listings: "განცხადებები",
      messages: "შეტყობინებები",
      profile: "პროფილი",
      dashboard: "დაფა",
      logout: "გასვლა",
      login: "შესვლა",
    },
    auth: {
      signIn: "შესვლა",
      signOut: "გასვლა",
      notAuthenticated: "გთხოვთ შეხვიდეთ სისტემაში",
      redirecting: "გადამისამართება...",
    },
    role: {
      farmer: "ფერმერი / მომწოდებელი",
      restaurant: "რესტორანი / მყიდველი",
      selectRole: "აირჩიეთ თქვენი პროფილი",
      farmerDesc: "მსურს გავყიდო ჩემი მოყვანილი ან წარმოებული აგრო პროდუქცია",
      restaurantDesc: "ვეძებ ხარისხიან აგრო პროდუქტებს ჩემი ბიზნესისთვის",
      select: "არჩევა",
    },
    listings: {
      title: "განცხადებები",
      search: "ძებნა...",
      filter: "ფილტრი",
      noResults: "განცხადებები ვერ მოიძებნა",
      price: "ფასი",
      perUnit: "ერთეულზე",
      viewDetails: "დეტალები",
      region: "რეგიონი",
      category: "კატეგორია",
      allRegions: "ყველა რეგიონი",
      allCategories: "ყველა კატეგორია",
      verifiedOnly: "მხოლოდ ვერიფიცირებული",
      recurringSupply: "განმეორებადი მიწოდება",
      deliveryAvailable: "მიტანა ხელმისაწვდომია",
    },
    dashboard: {
      title: "პირადი კაბინეტი",
      welcome: "კეთილი იყოს თქვენი დაბრუნება",
      myListings: "ჩემი განცხადებები",
      myOrders: "ჩემი შეკვეთები",
      verification: "ვერიფიკაცია",
      stats: "სტატისტიკა",
    },
    messages: {
      title: "შეტყობინებები",
      noMessages: "შეტყობინებები არ მოიძებნა",
      send: "გაგზავნა",
      typeMessage: "შეიყვანეთ შეტყობინება...",
    },
    common: {
      loading: "იტვირთება...",
      error: "შეცდომა",
      save: "შენახვა",
      cancel: "გაუქმება",
      confirm: "დადასტურება",
      back: "უკან",
      next: "შემდეგი",
      submit: "გაგზავნა",
      edit: "რედაქტირება",
      delete: "წაშლა",
      close: "დახურვა",
      notFound: "გვერდი ვერ მოიძებნა",
      goHome: "მთავარ გვერდზე გადასვლა",
      lari: "₾",
      kg: "კგ",
      verified: "ვერიფიცირებული",
    },
    verification: {
      title: "ვერიფიკაცია",
      status: {
        not_submitted: "განაცხადი არ შეგიტანიათ",
        pending: "განხილვაშია",
        in_review: "განხილვაშია",
        verified: "ვერიფიცირებული",
        rejected: "უარყოფილია",
      },
    },
  },
} as const;

export type Locale = keyof typeof messages;
export type Messages = (typeof messages)[Locale];

type DeepLeaf<T> = T extends object
  ? { [K in keyof T]: DeepLeaf<T[K]> }[keyof T]
  : T;

type NestedPath<T, P extends string = ""> = T extends object
  ? {
      [K in keyof T & string]: P extends ""
        ? NestedPath<T[K], K>
        : NestedPath<T[K], `${P}.${K}`>;
    }[keyof T & string]
  : P;

type MessageKey = NestedPath<Messages>;

interface I18nContextValue {
  locale: Locale;
  t: (key: MessageKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function getNestedValue(obj: Record<string, unknown>, path: string): string {
  const keys = path.split(".");
  let current: unknown = obj;
  for (const key of keys) {
    if (current == null || typeof current !== "object") return path;
    current = (current as Record<string, unknown>)[key];
  }
  return typeof current === "string" ? current : path;
}

export function I18nProvider({ locale = DEFAULT_LOCALE, children }: { locale?: Locale; children: ReactNode }) {
  const t = (key: MessageKey): string => {
    return getNestedValue(messages[locale] as unknown as Record<string, unknown>, key as string);
  };

  return <I18nContext.Provider value={{ locale, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}

export function useT() {
  return useI18n().t;
}
