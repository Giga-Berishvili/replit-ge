import { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Button } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useUpdateUserProfile, useGetCurrentUser } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Settings as SettingsIcon, User, Bell, Shield, ChevronRight, Save, Lock, CreditCard, CheckCircle2, Star, Zap } from "lucide-react";
import { useAuth } from "@workspace/replit-auth-web";
import { Link } from "wouter";

type Tab = "account" | "notifications" | "privacy" | "subscription";

type NotifPrefs = { new_message: boolean; contract_action: boolean; listing_status: boolean; review_received: boolean; system: boolean };
type PrivacyPrefs = { profileVisible: boolean; ratingsVisible: boolean; activityTracking: boolean };

export default function Settings() {
  const { userProfile, isLoading } = useAuthGuard(true);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<Tab>("account");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [edited, setEdited] = useState(false);
  const updateProfile = useUpdateUserProfile();

  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>({
    new_message: true,
    contract_action: true,
    listing_status: true,
    review_received: true,
    system: false,
  });

  const [privacyPrefs, setPrivacyPrefs] = useState<PrivacyPrefs>({
    profileVisible: true,
    ratingsVisible: true,
    activityTracking: false,
  });

  const [subPrices, setSubPrices] = useState({ farmer: "9.99", business: "29.99" });
  const [currentPlan] = useState<"free" | "farmer" | "business">("free");

  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  useEffect(() => {
    fetch(`${base}/api/subscription/prices`, { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.farmer) setSubPrices({ farmer: data.farmer, business: data.business });
      })
      .catch(() => {});
  }, []);

  const { data: currentUser } = useGetCurrentUser({ query: { enabled: !!user } });

  useEffect(() => {
    if (currentUser && !edited) {
      setFirstName(currentUser.firstName ?? "");
      setLastName(currentUser.lastName ?? "");
    }
  }, [currentUser]);

  const handleSaveProfile = () => {
    updateProfile.mutate(
      { firstName: firstName || undefined, lastName: lastName || undefined },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["users", "me"] });
          toast({ title: "პროფილი განახლდა" });
          setEdited(false);
        },
        onError: () => toast({ title: "შეცდომა", variant: "destructive" }),
      }
    );
  };

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "account", label: "ანგარიში", icon: <User className="w-4 h-4" /> },
    { id: "notifications", label: "შეტყობინებები", icon: <Bell className="w-4 h-4" /> },
    { id: "subscription", label: "გამოწერა", icon: <CreditCard className="w-4 h-4" /> },
    { id: "privacy", label: "კონფიდენციალობა", icon: <Shield className="w-4 h-4" /> },
  ];

  if (isLoading) {
    return (
      <AppLayout>
        <div className="space-y-6 animate-pulse max-w-2xl mx-auto">
          <div className="h-8 bg-muted rounded-xl w-36" />
          <div className="h-12 bg-muted rounded-xl" />
          <div className="h-64 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  const notifItems: { key: keyof NotifPrefs; label: string; desc: string }[] = [
    { key: "new_message", label: "ახალი შეტყობინებები", desc: "ჩატის ახალი შეტყობინებები" },
    { key: "contract_action", label: "კონტრაქტის ცვლილებები", desc: "ხელშეკრულებებთან დაკავშირებული განახლებები" },
    { key: "listing_status", label: "განცხადების სტატუსი", desc: "განცხადების დამტკიცება/უარყოფა" },
    { key: "review_received", label: "ახალი შეფასება", desc: "ვინმემ დაგტოვათ შეფასება" },
    { key: "system", label: "სისტემური შეტყობინებები", desc: "საიტის სიახლეები და განახლებები" },
  ];

  const privacyItems: { key: keyof PrivacyPrefs; label: string; desc: string }[] = [
    { key: "profileVisible", label: "პროფილის ხილვადობა", desc: "ჩემი პროფილი ხელმისაწვდომია სხვა მომხმარებლებისთვის" },
    { key: "ratingsVisible", label: "შეფასებების ჩვენება", desc: "ჩემი შეფასებები ხილულია პროფილზე" },
    { key: "activityTracking", label: "საქმიანობის ისტორია", desc: "ანალიტიკური მიზნებისთვის ქმედებების შენახვა" },
  ];

  return (
    <AppLayout>
      <PageTransition>
        <div className="max-w-2xl mx-auto space-y-6">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <SettingsIcon className="w-6 h-6 text-primary" /> პარამეტრები
          </h1>

          {/* Tab Bar */}
          <div className="flex gap-1 p-1 bg-muted rounded-xl">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? "bg-background shadow-sm text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.icon}
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Account Tab */}
          {activeTab === "account" && (
            <Card className="p-6 space-y-6">
              <h2 className="font-bold text-lg">ანგარიშის ინფორმაცია</h2>

              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-2xl">
                  {(currentUser?.firstName || currentUser?.email || "?").charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-semibold">{currentUser?.firstName} {currentUser?.lastName}</p>
                  <p className="text-sm text-muted-foreground">{currentUser?.email}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {userProfile?.role === "farmer" ? "ფერმერი" : "რესტორანი/კვება"}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">სახელი</label>
                    <input
                      className="w-full border border-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                      value={firstName}
                      onChange={e => { setFirstName(e.target.value); setEdited(true); }}
                      placeholder="სახელი"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">გვარი</label>
                    <input
                      className="w-full border border-border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                      value={lastName}
                      onChange={e => { setLastName(e.target.value); setEdited(true); }}
                      placeholder="გვარი"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">ელ. ფოსტა</label>
                  <input
                    className="w-full border border-border rounded-xl px-4 py-2.5 text-sm bg-muted/50 cursor-not-allowed"
                    value={currentUser?.email ?? ""}
                    disabled
                  />
                  <p className="text-xs text-muted-foreground mt-1">ელ. ფოსტა Replit-ით მართული</p>
                </div>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-border/60">
                <Link href={userProfile?.role === "farmer" ? "/onboarding/farmer" : "/onboarding/restaurant"}>
                  <button className="text-sm text-primary hover:underline flex items-center gap-1">
                    პროფილის სრული რედაქტირება <ChevronRight className="w-4 h-4" />
                  </button>
                </Link>
                <Button
                  onClick={handleSaveProfile}
                  disabled={!edited || updateProfile.isPending}
                  className="flex items-center gap-2"
                  size="sm"
                >
                  <Save className="w-4 h-4" /> შენახვა
                </Button>
              </div>
            </Card>
          )}

          {/* Notifications Tab */}
          {activeTab === "notifications" && (
            <Card className="p-6 space-y-4">
              <h2 className="font-bold text-lg">შეტყობინების პარამეტრები</h2>
              <p className="text-sm text-muted-foreground">აირჩიეთ, რომელ შეტყობინებებს მიიღებთ</p>
              <div className="space-y-4">
                {notifItems.map(({ key, label, desc }) => (
                  <label key={key} className="flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <p className="font-medium text-sm">{label}</p>
                      <p className="text-xs text-muted-foreground">{desc}</p>
                    </div>
                    <div
                      onClick={() => setNotifPrefs(p => ({ ...p, [key]: !p[key] }))}
                      className={`w-11 h-6 rounded-full transition-colors flex items-center cursor-pointer ${
                        notifPrefs[key] ? "bg-primary" : "bg-muted"
                      }`}
                    >
                      <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        notifPrefs[key] ? "translate-x-5" : "translate-x-0.5"
                      }`} />
                    </div>
                  </label>
                ))}
              </div>
              <div className="pt-3 border-t border-border/60">
                <Button size="sm" onClick={() => toast({ title: "პარამეტრები შენახულია" })}>შენახვა</Button>
              </div>
            </Card>
          )}

          {/* Subscription Tab */}
          {activeTab === "subscription" && (
            <div className="space-y-4">
              <Card className="p-6">
                <h2 className="font-bold text-lg mb-1">გამოწერის გეგმა</h2>
                <p className="text-sm text-muted-foreground mb-6">აირჩიეთ გეგმა, რომელიც შეესაბამება თქვენს საჭიროებებს</p>

                {/* Current Plan */}
                <div className="p-4 rounded-xl bg-muted/50 border border-border mb-6">
                  <div className="flex items-center gap-2 mb-1">
                    <Star className="w-4 h-4 text-muted-foreground" />
                    <span className="font-semibold text-sm">მიმდინარე გეგმა: <span className="text-primary">უფასო</span></span>
                  </div>
                  <p className="text-xs text-muted-foreground">გაფართოვებული შესაძლებლობებისთვის განაახლეთ გეგმა</p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  {/* Farmer Plan */}
                  <div className={`p-5 rounded-2xl border-2 relative ${currentPlan === "farmer" ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"} transition-all`}>
                    {currentPlan === "farmer" && (
                      <span className="absolute -top-3 left-4 bg-primary text-white text-xs font-bold px-3 py-1 rounded-full">მიმდინარე</span>
                    )}
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-lg bg-green-100 text-green-700 flex items-center justify-center">
                        <Zap className="w-4 h-4" />
                      </div>
                      <span className="font-bold">ფერმერის გეგმა</span>
                    </div>
                    <div className="mb-4">
                      <span className="text-3xl font-bold">₾{subPrices.farmer}</span>
                      <span className="text-sm text-muted-foreground">/თვე</span>
                    </div>
                    <ul className="space-y-2 mb-5 text-sm">
                      {["განუსაზღვრელი განცხადებები", "ვერიფიკაციის ნიშანი", "ანალიტიკის ხელსაწყოები", "პრიორიტეტული პოზიცია", "ჩატის ისტორია 12 თვე"].map(f => (
                        <li key={f} className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      size="sm"
                      className="w-full"
                      variant={currentPlan === "farmer" ? "outline" : "primary"}
                      onClick={() => toast({ title: "მალე ხელმისაწვდომი", description: "გადახდის სისტემა მუშავდება" })}
                    >
                      {currentPlan === "farmer" ? "მიმდინარე გეგმა" : "განახლება"}
                    </Button>
                  </div>

                  {/* Business Plan */}
                  <div className={`p-5 rounded-2xl border-2 relative ${currentPlan === "business" ? "border-primary bg-primary/5" : "border-primary/30 bg-primary/3 hover:border-primary/60"} transition-all`}>
                    <span className="absolute -top-3 left-4 bg-amber-500 text-white text-xs font-bold px-3 py-1 rounded-full">პოპულარული</span>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                        <Star className="w-4 h-4" />
                      </div>
                      <span className="font-bold">ბიზნეს გეგმა</span>
                    </div>
                    <div className="mb-4">
                      <span className="text-3xl font-bold">₾{subPrices.business}</span>
                      <span className="text-sm text-muted-foreground">/თვე</span>
                    </div>
                    <ul className="space-y-2 mb-5 text-sm">
                      {["ყველა ფერმერის შესაძლებლობა", "გაფართოებული ანალიტიკა", "API წვდომა", "მენეჯერის მხარდაჭერა", "პრემიუმ ლოგო პლატფორმაზე"].map(f => (
                        <li key={f} className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      size="sm"
                      className="w-full"
                      variant={currentPlan === "business" ? "outline" : "primary"}
                      onClick={() => toast({ title: "მალე ხელმისაწვდომი", description: "გადახდის სისტემა მუშავდება" })}
                    >
                      {currentPlan === "business" ? "მიმდინარე გეგმა" : "განახლება"}
                    </Button>
                  </div>
                </div>
              </Card>

              <Card className="p-5 flex items-start gap-3">
                <CreditCard className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-sm">გადახდის მეთოდები</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    ვიზა, Mastercard, TBC Pay, BOG Pay — ყველა გადახდა დაცულია SSL-ით
                  </p>
                </div>
              </Card>
            </div>
          )}

          {/* Privacy Tab */}
          {activeTab === "privacy" && (
            <Card className="p-6 space-y-6">
              <h2 className="font-bold text-lg">კონფიდენციალობა</h2>
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-4 rounded-xl bg-muted/50">
                  <Lock className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-sm">მონაცემთა დაცვა</p>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      AgroLink Georgia-ი იცავს თქვენს პერსონალურ მონაცემებს საქართველოს კანონმდებლობის შესაბამისად.
                    </p>
                  </div>
                </div>
                {privacyItems.map(({ key, label, desc }) => (
                  <label key={key} className="flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <p className="font-medium text-sm">{label}</p>
                      <p className="text-xs text-muted-foreground">{desc}</p>
                    </div>
                    <div
                      onClick={() => setPrivacyPrefs(p => ({ ...p, [key]: !p[key] }))}
                      className={`w-11 h-6 rounded-full transition-colors flex items-center cursor-pointer ${
                        privacyPrefs[key] ? "bg-primary" : "bg-muted"
                      }`}
                    >
                      <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        privacyPrefs[key] ? "translate-x-5" : "translate-x-0.5"
                      }`} />
                    </div>
                  </label>
                ))}
              </div>
              <div className="pt-3 border-t border-border/60 flex gap-3">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive border-destructive/50 hover:bg-destructive/10"
                  onClick={() => toast({ title: "მოთხოვნა გაიგზავნა", description: "ანგარიშის წაშლა 30 დღეში." })}
                >
                  ანგარიშის წაშლა
                </Button>
                <Button
                  size="sm"
                  onClick={() => toast({ title: "მონაცემები მოთხოვნილია", description: "Email-ზე მიიღებთ 48 საათში." })}
                >
                  მონაცემების გადმოწერა
                </Button>
              </div>
            </Card>
          )}
        </div>
      </PageTransition>
    </AppLayout>
  );
}
