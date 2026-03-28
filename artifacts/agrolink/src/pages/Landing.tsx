import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link, useLocation } from "wouter";
import {
  ArrowRight, Sprout, Store, ShieldCheck, CheckCircle2, Star, TrendingUp,
  MessageSquare, FileText, BarChart3, MapPin, Truck, Award, Users,
  ChevronDown, Sun, Moon,
} from "lucide-react";
import { Button, PageTransition } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useAuth } from "@workspace/replit-auth-web";
import { useTheme } from "@/lib/theme";

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { duration: 0.55, delay: i * 0.1, ease: "easeOut" } }),
};

const STATS = [
  { value: "500+", label: "ფერმერი" },
  { value: "120+", label: "ბიზნეს-პარტნიორი" },
  { value: "12", label: "რეგიონი" },
  { value: "98%", label: "კმაყოფილება" },
];

const HOW_FARMER = [
  { step: "01", title: "რეგისტრაცია", desc: "შექმენით ფერმერის პროფილი, მიუთითეთ თქვენი ფერმა, ტიპი და რეგიონი." },
  { step: "02", title: "განცხადების ატვირთვა", desc: "დაამატეთ პროდუქტი, ფასი, რაოდენობა და მიწოდების პირობები." },
  { step: "03", title: "შეთანხმება", desc: "ესაუბრეთ მყიდველებს პირდაპირ, გააფორმეთ ხელშეკრულება." },
  { step: "04", title: "გაყიდვა", desc: "მიაწოდეთ პროდუქტი, მიიღეთ შეფასება და გაიზარდეთ." },
];

const HOW_BUSINESS = [
  { step: "01", title: "რეგისტრაცია", desc: "შექმენით ბიზნეს-პროფილი, მიუთითეთ სახეობა და მოთხოვნები." },
  { step: "02", title: "ძიება", desc: "გამოიყენეთ ფილტრები — კატეგორია, რეგიონი, ფასი, ვერიფიკაცია." },
  { step: "03", title: "კომუნიკაცია", desc: "ჩატი პირდაპირ ფერმერთან, სწრაფი შეთანხმება." },
  { step: "04", title: "მიწოდება", desc: "ხელშეკრულება, მიწოდება, ხარისხის კონტროლი." },
];

const FEATURES = [
  { icon: ShieldCheck, title: "ვერიფიცირებული მომხმარებლები", desc: "ყველა ფერმერი და ბიზნესი გადის პირადობის შემოწმებას. ყალბი პროფილი — ნული." },
  { icon: FileText, title: "ჭკვიანი ხელშეკრულებები", desc: "AI-ით გენერირებული სამართლებრივი ხელშეკრულებები ქართული კანონმდებლობის საფუძველზე." },
  { icon: MessageSquare, title: "რეალური დროის ჩატი", desc: "WebSocket-ზე დაფუძნებული ჩატი — ტაიპინგ-ინდიკატორი, კითხვის დასტური, ფაილების გაზიარება." },
  { icon: BarChart3, title: "ბაზრის ანალიტიკა", desc: "ნახეთ ბაზრის ტენდენციები, ფასები, მოთხოვნა რეგიონების მიხედვით." },
  { icon: Truck, title: "მიწოდების მართვა", desc: "ადგილობრივი, რეგიონული ან ეროვნული მიწოდება — თქვენი არჩევანია." },
  { icon: Award, title: "შეფასებისა და რეიტინგის სისტემა", desc: "გამჭვირვალე შეფასებები ყოველი გარიგების შემდეგ. რეპუტაცია — ყველაზე ღირებული." },
];

const TESTIMONIALS = [
  {
    name: "გიორგი მაისაშვილი",
    role: "ფერმერი, კახეთი",
    text: "AgroLink-მა სრულად შეცვალა ჩემი ბიზნესი. ახლა პირდაპირ ვყიდი თბილისის რესტორნებში — შუამავლის გარეშე. შემოსავალი 40%-ით გაიზარდა.",
    rating: 5,
  },
  {
    name: "ნინო კვარაცხელია",
    role: "რესტორნის ხელმძღვანელი, ბათუმი",
    text: "ახლა ვიცით ვისგან ვყიდულობთ. ყველა ჩვენი ფერმერი ვერიფიცირებულია, ხარისხი სტაბილურია. ხელშეკრულებები ავტომატურად გენერირდება.",
    rating: 5,
  },
  {
    name: "დავით ჩიქოვანი",
    role: "ფერმერი, იმერეთი",
    text: "პლატფორმა მარტივი და ლამაზია. ჩატი მოსახერხებელია, ხელშეკრულება ყოველთვის მომზადებულია. ვურჩევ ყველა ფერმერს.",
    rating: 5,
  },
];

const PRICING = [
  {
    name: "ფერმერი",
    price: "9.99₾",
    period: "/თვეში",
    desc: "მომწოდებლებისთვის — ფერმა, განცხადებები, ანალიტიკა",
    features: [
      "განუსაზღვრელი განცხადებები",
      "ჩატი მყიდველებთან",
      "ხელშეკრულების გენერაცია",
      "ფერმის ანალიტიკა",
      "ვერიფიკაცია + ბეჯი",
    ],
    highlight: false,
  },
  {
    name: "ბიზნესი",
    price: "29.99₾",
    period: "/თვეში",
    desc: "HoReCa-სთვის — ძიება, შეკვეთა, მიწოდება",
    features: [
      "ფერმერების ბაზა",
      "სრული ძიება + ფილტრები",
      "ჩატი მომწოდებლებთან",
      "ხელშეკრულების მართვა",
      "ბაზრის ანალიტიკა",
      "პრიორიტეტული მხარდაჭერა",
    ],
    highlight: true,
  },
];

export default function Landing() {
  const { isAuthenticated, isLoading, userProfile } = useAuthGuard(false);
  const { login } = useAuth();
  const [, setLocation] = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [activePov, setActivePov] = useState<"farmer" | "business">("farmer");

  useEffect(() => {
    if (!isLoading && isAuthenticated && userProfile?.role) {
      setLocation("/dashboard");
    }
  }, [isLoading, isAuthenticated, userProfile, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (isAuthenticated && userProfile?.role) return null;

  return (
    <PageTransition className="min-h-screen bg-background selection:bg-primary/20">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-background/85 backdrop-blur-lg border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between py-3">
          <div className="flex items-center gap-3">
            <img src={`${import.meta.env.BASE_URL}images/logo.png`} alt="AgroLink" className="w-9 h-9" />
            <span className="text-xl font-bold text-primary tracking-tight">AgroLink</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <a href="#how-it-works" className="hover:text-foreground transition-colors">როგორ მუშაობს</a>
            <a href="#features" className="hover:text-foreground transition-colors">შესაძლებლობები</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">ფასები</a>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-full hover:bg-muted transition-colors text-muted-foreground"
              aria-label="თემის შეცვლა"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {isAuthenticated ? (
              <Button onClick={() => setLocation("/role-select")} size="sm">გაგრძელება</Button>
            ) : (
              <Button onClick={() => login()} size="sm">
                შესვლა / რეგისტრაცია
              </Button>
            )}
          </div>
        </div>
      </nav>

      {/* ── Hero ───────────────────────────────────────────────────── */}
      <div className="relative pt-28 pb-20 lg:pt-40 lg:pb-32 overflow-hidden min-h-[92vh] flex items-center">
        <div className="absolute inset-0 z-0">
          <img
            src={`${import.meta.env.BASE_URL}images/hero-bg.png`}
            alt="Georgian Agriculture"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background/97 via-background/80 to-background/30 backdrop-blur-[1px]" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: "easeOut" }}
            className="max-w-2xl"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary font-semibold text-sm mb-6 border border-primary/20">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
              </span>
              საქართველოს პირველი B2B აგრო-პლატფორმა
            </div>
            <h1 className="text-5xl lg:text-7xl font-bold text-foreground leading-tight mb-6">
              დააკავშირე{" "}
              <span className="text-primary">ფერმა</span>
              <br />
              პირდაპირ{" "}
              <span className="text-primary">ბიზნესთან</span>
            </h1>
            <p className="text-xl text-muted-foreground mb-10 leading-relaxed max-w-xl">
              გაყიდე შენი მოსავალი პირდაპირ რესტორნებზე ან იპოვე
              უმაღლესი ხარისხის ადგილობრივი პროდუქტი შენი ბიზნესისთვის.
              შუამავლების გარეშე.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              {isAuthenticated ? (
                <Button size="lg" onClick={() => setLocation("/role-select")} className="text-base">
                  პროფილის შექმნა <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              ) : (
                <>
                  <Button size="lg" onClick={() => login()} className="text-base">
                    დაიწყეთ ახლავე <ArrowRight className="ml-2 w-5 h-5" />
                  </Button>
                  <Button size="lg" variant="outline" onClick={() => login()} className="text-base">
                    შესვლა
                  </Button>
                </>
              )}
            </div>
          </motion.div>
        </div>

        <a
          href="#stats"
          className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 animate-bounce text-muted-foreground/60"
        >
          <ChevronDown className="w-6 h-6" />
        </a>
      </div>

      {/* ── Stats ───────────────────────────────────────────────────── */}
      <div id="stats" className="py-16 bg-primary text-primary-foreground">
        <div className="max-w-5xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {STATS.map((s, i) => (
            <motion.div key={s.label} custom={i} variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }}>
              <div className="text-4xl font-bold mb-1">{s.value}</div>
              <div className="text-primary-foreground/80 text-sm font-medium">{s.label}</div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* ── Value Proposition ───────────────────────────────────────── */}
      <div className="py-24 bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">ვინ ისარგებლებს AgroLink-ით?</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">პლატფორმა შეიქმნა ორი ძირითადი მომხმარებლისთვის — ფერმერი და ბიზნეს-მყიდველი</p>
          </div>
          <div className="grid md:grid-cols-3 gap-10">
            {[
              {
                icon: Sprout, title: "ფერმერებისთვის",
                desc: "განათავსეთ თქვენი პროდუქცია, დაუკავშირდით პირდაპირ მყიდველებს შუამავლების გარეშე და გაზარდეთ შემოსავალი. სრული ანალიტიკა თქვენი ფერმის შესახებ.",
              },
              {
                icon: Store, title: "რესტორნებისთვის",
                desc: "იპოვეთ საიმედო, ვერიფიცირებული მომწოდებლები. ადგილობრივი, ახალი პროდუქტი — პირდაპირ ფერმიდან. გარანტირებული ხარისხი, გამჭვირვალე ფასები.",
              },
              {
                icon: ShieldCheck, title: "უსაფრთხოება",
                desc: "ყველა მომხმარებელი გადის ვერიფიკაციას. AI-ხელშეკრულებები ქართული კანონმდებლობით. გამჭვირვალე შეფასებები. თქვენი ინტერესი — ჩვენი პრიორიტეტი.",
              },
            ].map((item, i) => (
              <motion.div key={item.title} custom={i} variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }} className="flex flex-col gap-4">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                  <item.icon className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-bold">{item.title}</h3>
                <p className="text-muted-foreground leading-relaxed text-sm">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* ── How It Works ────────────────────────────────────────────── */}
      <div id="how-it-works" className="py-24 bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold mb-4">როგორ მუშაობს?</h2>
            <p className="text-muted-foreground max-w-xl mx-auto mb-8">
              აირჩიეთ ვინ ხართ — გაჩვენებთ თქვენს გზას
            </p>
            <div className="inline-flex bg-muted rounded-xl p-1 gap-1">
              <button
                onClick={() => setActivePov("farmer")}
                className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all ${activePov === "farmer" ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                ფერმერი
              </button>
              <button
                onClick={() => setActivePov("business")}
                className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all ${activePov === "business" ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                ბიზნესი
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-4 gap-6">
            {(activePov === "farmer" ? HOW_FARMER : HOW_BUSINESS).map((step, i) => (
              <motion.div
                key={step.step}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className="relative"
              >
                {i < 3 && (
                  <div className="hidden md:block absolute top-6 left-full w-full h-px bg-border z-0" />
                )}
                <div className="relative z-10 flex flex-col gap-4 p-6 bg-card rounded-2xl border border-border hover:border-primary/30 transition-colors">
                  <span className="text-4xl font-black text-primary/20">{step.step}</span>
                  <h4 className="font-bold text-lg">{step.title}</h4>
                  <p className="text-muted-foreground text-sm leading-relaxed">{step.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Features ────────────────────────────────────────────────── */}
      <div id="features" className="py-24 bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">პლატფორმის შესაძლებლობები</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">ყველაფერი, რაც გჭირდება B2B სოფლის მეურნეობის ბიზნესისთვის — ერთ ადგილას</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className="p-6 bg-background rounded-2xl border border-border hover:border-primary/30 transition-all hover:shadow-md group"
              >
                <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
                  <f.icon className="w-5 h-5" />
                </div>
                <h4 className="font-bold mb-2">{f.title}</h4>
                <p className="text-muted-foreground text-sm leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Testimonials ────────────────────────────────────────────── */}
      <div className="py-24 bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-4xl font-bold mb-4">მომხმარებლები ამბობენ</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t, i) => (
              <motion.div
                key={t.name}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className="p-6 bg-card rounded-2xl border border-border"
              >
                <div className="flex gap-0.5 mb-4">
                  {Array.from({ length: t.rating }).map((_, j) => (
                    <Star key={j} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-muted-foreground text-sm leading-relaxed mb-5 italic">"{t.text}"</p>
                <div>
                  <div className="font-semibold text-sm">{t.name}</div>
                  <div className="text-xs text-muted-foreground">{t.role}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Pricing ─────────────────────────────────────────────────── */}
      <div id="pricing" className="py-24 bg-card">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-4xl font-bold mb-4">მარტივი ფასები</h2>
            <p className="text-muted-foreground">გამჭვირვალე და პროგნოზირებადი — თვიური გამოწერა, გაუქმება ნებისმიერ დროს</p>
          </div>
          <div className="grid md:grid-cols-2 gap-8 max-w-3xl mx-auto">
            {PRICING.map((plan, i) => (
              <motion.div
                key={plan.name}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className={`p-8 rounded-2xl border-2 flex flex-col ${plan.highlight ? "border-primary bg-primary text-primary-foreground shadow-xl shadow-primary/20" : "border-border bg-background"}`}
              >
                <div className="mb-6">
                  <div className={`text-sm font-semibold mb-1 ${plan.highlight ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{plan.name}</div>
                  <div className="flex items-end gap-1">
                    <span className="text-4xl font-black">{plan.price}</span>
                    <span className={`text-sm mb-1 ${plan.highlight ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{plan.period}</span>
                  </div>
                  <p className={`text-sm mt-2 ${plan.highlight ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{plan.desc}</p>
                </div>
                <ul className="space-y-3 flex-1 mb-8">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className={`w-4 h-4 shrink-0 ${plan.highlight ? "text-primary-foreground" : "text-primary"}`} />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={() => login()}
                  variant={plan.highlight ? "outline" : "default"}
                  className={plan.highlight ? "border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10" : ""}
                >
                  დაიწყეთ <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Regions ─────────────────────────────────────────────────── */}
      <div className="py-20 bg-background">
        <div className="max-w-5xl mx-auto px-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-4 text-primary">
            <MapPin className="w-5 h-5" />
            <span className="font-semibold text-sm">გაშუქება</span>
          </div>
          <h2 className="text-3xl font-bold mb-3">ყველა რეგიონი</h2>
          <p className="text-muted-foreground mb-10">AgroLink ფარავს საქართველოს ყველა რეგიონს</p>
          <div className="flex flex-wrap gap-3 justify-center">
            {["თბილისი","კახეთი","ქართლი","შიდა ქართლი","ქვემო ქართლი","იმერეთი","სამეგრელო","გურია","აჭარა","სამცხე-ჯავახეთი","მცხეთა-მთიანეთი","რაჭა-ლეჩხუმი"].map(r => (
              <span key={r} className="px-4 py-2 bg-card border border-border rounded-full text-sm font-medium hover:border-primary hover:text-primary transition-colors cursor-default">
                {r}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── CTA ─────────────────────────────────────────────────────── */}
      <div className="py-24 bg-primary text-primary-foreground text-center">
        <div className="max-w-3xl mx-auto px-4">
          <motion.div initial={{ opacity: 0, scale: 0.96 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ duration: 0.5 }}>
            <div className="flex justify-center mb-6">
              <Users className="w-12 h-12 opacity-80" />
            </div>
            <h2 className="text-4xl font-bold mb-4">შეუერთდით AgroLink-ს დღეს</h2>
            <p className="text-primary-foreground/80 text-lg mb-10 max-w-xl mx-auto">
              ასობით ფერმერი და ბიზნესი უკვე ვაჭრობს პირდაპირ. დროა გახდეთ ნაწილი.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                size="lg"
                onClick={() => login()}
                variant="outline"
                className="border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10 text-base"
              >
                ფერმერად რეგისტრაცია <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
              <Button
                size="lg"
                onClick={() => login()}
                variant="outline"
                className="border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10 text-base"
              >
                ბიზნეს-პარტნიორი <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </div>
          </motion.div>
        </div>
      </div>

      {/* ── Footer ──────────────────────────────────────────────────── */}
      <footer className="py-10 bg-card border-t border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src={`${import.meta.env.BASE_URL}images/logo.png`} alt="AgroLink" className="w-7 h-7" />
            <span className="font-bold text-primary">AgroLink Georgia</span>
          </div>
          <div className="flex gap-6 text-sm text-muted-foreground">
            <a href="#" className="hover:text-foreground transition-colors">კონფიდენციალობა</a>
            <a href="#" className="hover:text-foreground transition-colors">პირობები</a>
            <a href="#" className="hover:text-foreground transition-colors">კონტაქტი</a>
          </div>
          <p className="text-xs text-muted-foreground">2025 AgroLink Georgia. ყველა უფლება დაცულია.</p>
        </div>
      </footer>
    </PageTransition>
  );
}
