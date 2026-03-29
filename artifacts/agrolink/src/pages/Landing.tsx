import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link, useLocation } from "wouter";
import {
  ArrowRight, Sprout, Store, ShieldCheck, CheckCircle2, Star, TrendingUp,
  MessageSquare, FileText, BarChart3, MapPin, Truck, Award, Users,
  ChevronDown, Sun, Moon,
} from "lucide-react";
import { Button, PageTransition, Badge } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useAuth } from "@workspace/replit-auth-web";
import { useTheme } from "@/lib/theme";

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  show: (i: number) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.5, delay: i * 0.08, ease: "easeOut" },
  }),
};

const STATS = [
  { value: "500+", label: "ვერიფ. ფერმერი" },
  { value: "120+", label: "ბიზნეს-პარტნიორი" },
  { value: "12", label: "რეგიონი" },
  { value: "98%", label: "კმაყოფილება" },
];

const HOW_FARMER = [
  { step: "01", title: "პროფილის შექმნა", desc: "შექმენით ფერმერის პროფილი — ფერმა, ტიპი, რეგიონი." },
  { step: "02", title: "განცხადება", desc: "დაამატეთ პროდუქტი, ფასი, რაოდენობა, მიწოდების პირობები." },
  { step: "03", title: "კომუნიკაცია", desc: "ჩატი პირდაპირ მყიდველთან. სწრაფი შეთანხმება." },
  { step: "04", title: "გაყიდვა", desc: "მიაწოდეთ, მიიღეთ შეფასება, გაიზარდეთ." },
];

const HOW_BUSINESS = [
  { step: "01", title: "ბიზნეს-პროფილი", desc: "რეგისტრაცია — სახეობა, მოთხოვნები, ლოკაცია." },
  { step: "02", title: "ძიება", desc: "ფილტრები — კატეგორია, რეგიონი, ფასი, ვერიფიკაცია." },
  { step: "03", title: "კონტაქტი", desc: "პირდაპირი ჩატი ფერმერთან. შეთანხმება." },
  { step: "04", title: "მიწოდება", desc: "ხელშეკრულება, მიწოდება, ხარისხის კონტროლი." },
];

const FEATURES = [
  { icon: ShieldCheck, title: "ვერიფიკაცია", desc: "ყველა ფერმერი და ბიზნესი გადის პირადობის შემოწმებას. ყალბი პროფილი — ნული." },
  { icon: FileText, title: "AI ხელშეკრულებები", desc: "სამართლებრივად სწორი ხელშეკრულებები ქართული კანონმდებლობის საფუძველზე — წამებში." },
  { icon: MessageSquare, title: "რეალური დროის ჩატი", desc: "WebSocket ჩატი — ტაიპინგ-ინდიკატორი, კითხვის დასტური, ფაილების გაზიარება." },
  { icon: BarChart3, title: "ბაზრის ანალიტიკა", desc: "ფასების ტენდენციები, მოთხოვნა, სეზონური ვარიაციები — გრაფიკულად." },
  { icon: Truck, title: "მიწოდების მართვა", desc: "ადგილობრივი, რეგიონული ან ეროვნული მიწოდება — ყველა ტარიფი ერთ ადგილას." },
  { icon: Award, title: "შეფასებები", desc: "გამჭვირვალე ორმხრივი შეფასება ყოველი გარიგების შემდეგ. რეპუტაცია — ყველაზე ღირებული." },
];

const TESTIMONIALS = [
  {
    name: "გიორგი მაისაშვილი",
    role: "ფერმერი, კახეთი",
    initials: "გმ",
    color: "bg-emerald-100 text-emerald-700",
    text: "AgroLink-მა სრულად შეცვალა ჩემი ბიზნესი. ახლა პირდაპირ ვყიდი თბილისის რესტორნებში — შუამავლის გარეშე. შემოსავალი 40%-ით გაიზარდა.",
    rating: 5,
  },
  {
    name: "ნინო კვარაცხელია",
    role: "რესტ. ხელმძღვ., ბათუმი",
    initials: "ნკ",
    color: "bg-blue-100 text-blue-700",
    text: "ახლა ვიცით ვისგან ვყიდულობთ. ყველა ჩვენი ფერმერი ვერიფიცირებულია, ხარისხი სტაბილურია. ხელშეკრულებები ავტომ. გენერირდება.",
    rating: 5,
  },
  {
    name: "დავით ჩიქოვანი",
    role: "ფერმერი, იმერეთი",
    initials: "დჩ",
    color: "bg-amber-100 text-amber-700",
    text: "პლატფორმა მარტივი და ლამაზია. ჩატი მოსახერხებელია, ხელშეკრულება ყოველთვის მომზადებულია. ვურჩევ ყველა ფერმერს.",
    rating: 5,
  },
];

const PRICING = [
  {
    name: "ფერმერი",
    price: "9.99₾",
    period: "/თვეში",
    desc: "მომწოდებლებისთვის",
    features: [
      "განუსაზღვრელი განცხადებები",
      "ჩატი მყიდველებთან",
      "AI ხელშეკრულებები",
      "ფერმის ანალიტიკა",
      "ვერიფიკაცია + ბეჯი",
    ],
    highlight: false,
  },
  {
    name: "ბიზნესი",
    price: "29.99₾",
    period: "/თვეში",
    desc: "HoReCa-სთვის",
    features: [
      "ფერმერების ბაზა",
      "სრული ძიება + ფილტრები",
      "ჩატი მომწოდებლებთან",
      "ხელშ. მართვა + AI",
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
        <div className="animate-spin rounded-full h-10 w-10 border-[3px] border-primary border-t-transparent" />
      </div>
    );
  }

  if (isAuthenticated && userProfile?.role) return null;

  return (
    <PageTransition className="min-h-screen bg-background">

      {/* ── Navigation ───────────────────────────────────────────── */}
      <nav className="fixed top-0 w-full z-50 bg-background/90 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src={`${import.meta.env.BASE_URL}images/logo.png`} alt="AgroLink" className="w-8 h-8" />
            <div>
              <span className="text-base font-bold text-primary tracking-tight block leading-none">AgroLink</span>
              <span className="text-[10px] text-muted-foreground font-medium leading-none">Georgia</span>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            <a href="#how-it-works" className="hover:text-foreground transition-colors">როგორ მუშაობს</a>
            <a href="#features" className="hover:text-foreground transition-colors">შესაძლებლობები</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">ფასები</a>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl hover:bg-muted transition-colors text-muted-foreground"
              aria-label="თემის შეცვლა"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {isAuthenticated ? (
              <Button onClick={() => setLocation("/role-select")} size="sm">გაგრძელება</Button>
            ) : (
              <Button onClick={() => login()} size="sm">
                შესვლა / რეგ.
              </Button>
            )}
          </div>
        </div>
      </nav>

      {/* ── Hero ──────────────────────────────────────────────────── */}
      <div className="relative pt-24 pb-24 lg:pt-36 lg:pb-32 overflow-hidden min-h-screen flex items-center">
        <div className="absolute inset-0 z-0">
          <img
            src={`${import.meta.env.BASE_URL}images/hero-bg.png`}
            alt="Georgian Agriculture"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background/96 via-background/75 to-background/20" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="max-w-xl"
          >
            {/* Status pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold mb-8">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative flex rounded-full h-1.5 w-1.5 bg-primary" />
              </span>
              საქართველოს პირველი B2B აგრო-პლატფორმა
            </div>

            <h1 className="text-5xl lg:text-6xl font-bold text-foreground leading-[1.08] mb-5">
              დააკავშირე{" "}
              <span className="text-primary">ფერმა</span>
              <br />
              პირდაპირ{" "}
              <span className="text-primary">ბიზნესთან</span>
            </h1>

            <p className="text-lg text-muted-foreground mb-3 leading-relaxed">
              გაყიდე მოსავალი პირდაპირ რესტორნებზე ან იპოვე
              ხარისხიანი ადგილობრივი პროდუქტი — შუამავლების გარეშე.
            </p>

            {/* Trust indicators */}
            <div className="flex items-center gap-3 mb-9 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-primary" /> ვერიფ. მომხმ.</span>
              <span className="text-border">·</span>
              <span className="flex items-center gap-1"><FileText className="w-3.5 h-3.5 text-primary" /> AI ხელშეკ.</span>
              <span className="text-border">·</span>
              <span className="flex items-center gap-1"><Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" /> 98% კმაყ.</span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              {isAuthenticated ? (
                <Button size="lg" onClick={() => setLocation("/role-select")}>
                  პროფილის შექმნა <ArrowRight className="ml-1 w-4 h-4" />
                </Button>
              ) : (
                <>
                  <Button size="lg" onClick={() => login()}>
                    დაიწყეთ უფასოდ <ArrowRight className="ml-1 w-4 h-4" />
                  </Button>
                  <Button size="lg" variant="outline" onClick={() => login()}>
                    შესვლა
                  </Button>
                </>
              )}
            </div>
          </motion.div>
        </div>

        <a
          href="#stats"
          className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 animate-bounce text-muted-foreground/50"
        >
          <ChevronDown className="w-5 h-5" />
        </a>
      </div>

      {/* ── Stats ─────────────────────────────────────────────────── */}
      <div id="stats" className="py-14 bg-primary">
        <div className="max-w-4xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {STATS.map((s, i) => (
            <motion.div key={s.label} custom={i} variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }}>
              <div className="text-3xl font-bold text-primary-foreground mb-0.5">{s.value}</div>
              <div className="text-primary-foreground/65 text-xs font-medium uppercase tracking-wide">{s.label}</div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* ── Value Proposition ──────────────────────────────────────── */}
      <div className="py-24 bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-3">ვინ ისარგებლებს</p>
            <h2 className="text-3xl md:text-4xl font-bold mb-4">ორი მხარე. ერთი პლატფორმა.</h2>
            <p className="text-muted-foreground max-w-lg mx-auto text-sm leading-relaxed">
              ფერმერები და ბიზნეს-მყიდველები — ორივეს მოთხოვნა სრულდება AgroLink-ის ერთ სივრცეში
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: Sprout, title: "ფერმერებისთვის",
                badge: "პროდუქტი", badgeColor: "success" as const,
                desc: "განათავსეთ პროდუქცია, დაუკავშირდით მყიდველებს პირდაპირ, გაზარდეთ შემოსავალი. სრული ანალიტიკა ფერმის შესახებ.",
              },
              {
                icon: Store, title: "რესტორნებისთვის",
                badge: "მყიდველი", badgeColor: "neutral" as const,
                desc: "ვერიფიცირებული მომწოდებლები. ახალი პროდუქტი — პირდაპირ ფერმიდან. გარანტირებული ხარისხი.",
              },
              {
                icon: ShieldCheck, title: "უსაფრთხოება",
                badge: "სანდო", badgeColor: "warning" as const,
                desc: "ყველა მომხ. გადის ვერიფიკაციას. AI ხელშეკ. ქართული კანონმდ-ბით. გამჭვ. შეფასებები.",
              },
            ].map((item, i) => (
              <motion.div
                key={item.title}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className="flex flex-col gap-4 p-7 bg-background rounded-2xl border border-border/60 hover:border-primary/25 transition-all"
              >
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-xl bg-primary/8 flex items-center justify-center text-primary">
                    <item.icon className="w-6 h-6" />
                  </div>
                  <Badge variant={item.badgeColor}>{item.badge}</Badge>
                </div>
                <h3 className="text-lg font-bold">{item.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* ── How It Works ───────────────────────────────────────────── */}
      <div id="how-it-works" className="py-24 bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-3">მარტივი პროცესი</p>
            <h2 className="text-3xl md:text-4xl font-bold mb-4">როგორ მუშაობს?</h2>
            <p className="text-muted-foreground text-sm mb-8">აირჩიეთ ვინ ხართ</p>
            <div className="inline-flex bg-muted rounded-xl p-1 gap-1">
              <button
                onClick={() => setActivePov("farmer")}
                className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activePov === "farmer"
                    ? "bg-card shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                ფერმერი
              </button>
              <button
                onClick={() => setActivePov("business")}
                className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activePov === "business"
                    ? "bg-card shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                ბიზნესი
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-4 gap-5">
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
                <div className="relative z-10 flex flex-col gap-3 p-6 bg-card rounded-2xl border border-border hover:border-primary/25 transition-colors">
                  <span className="text-3xl font-black text-primary/15 leading-none">{step.step}</span>
                  <h4 className="font-bold">{step.title}</h4>
                  <p className="text-muted-foreground text-sm leading-relaxed">{step.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Features ───────────────────────────────────────────────── */}
      <div id="features" className="py-24 bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-3">შესაძლებლობები</p>
            <h2 className="text-3xl md:text-4xl font-bold mb-4">ყველაფერი ერთ ადგილას</h2>
            <p className="text-muted-foreground max-w-lg mx-auto text-sm">B2B სოფლის მეურნეობის ბიზნესისთვის საჭირო ყველა ინსტრუმენტი</p>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className="p-6 bg-background rounded-2xl border border-border hover:border-primary/25 transition-all hover:shadow-sm group"
              >
                <div className="w-10 h-10 rounded-xl bg-primary/8 flex items-center justify-center text-primary mb-4 group-hover:bg-primary/12 transition-colors">
                  <f.icon className="w-5 h-5" />
                </div>
                <h4 className="font-bold mb-2 text-[15px]">{f.title}</h4>
                <p className="text-muted-foreground text-sm leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Testimonials ───────────────────────────────────────────── */}
      <div className="py-24 bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-3">მომხმარებლები</p>
            <h2 className="text-3xl md:text-4xl font-bold">ვინც უკვე სარგებლობს</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {TESTIMONIALS.map((t, i) => (
              <motion.div
                key={t.name}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className="p-6 bg-card rounded-2xl border border-border flex flex-col gap-4"
              >
                <div className="flex gap-0.5">
                  {Array.from({ length: t.rating }).map((_, j) => (
                    <Star key={j} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-muted-foreground text-sm leading-relaxed flex-1">"{t.text}"</p>
                <div className="flex items-center gap-3 pt-1 border-t border-border/50">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${t.color}`}>
                    {t.initials}
                  </div>
                  <div>
                    <div className="font-semibold text-sm leading-tight">{t.name}</div>
                    <div className="text-xs text-muted-foreground leading-tight">{t.role}</div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Pricing ─────────────────────────────────────────────────── */}
      <div id="pricing" className="py-24 bg-card">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-3">ფასები</p>
            <h2 className="text-3xl md:text-4xl font-bold mb-3">მარტივი, გამჭვირვალე</h2>
            <p className="text-muted-foreground text-sm">თვიური გამოწერა · გაუქმება ნებისმიერ დროს</p>
          </div>
          <div className="grid md:grid-cols-2 gap-6 max-w-2xl mx-auto">
            {PRICING.map((plan, i) => (
              <motion.div
                key={plan.name}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
                className={`p-8 rounded-2xl border-2 flex flex-col gap-6 ${
                  plan.highlight
                    ? "border-primary bg-primary text-primary-foreground shadow-xl shadow-primary/20"
                    : "border-border bg-background"
                }`}
              >
                <div>
                  <div className={`text-xs font-semibold uppercase tracking-widest mb-3 ${plan.highlight ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                    {plan.name}
                  </div>
                  <div className="flex items-end gap-1 mb-1">
                    <span className="text-4xl font-black">{plan.price}</span>
                    <span className={`text-sm mb-1 ${plan.highlight ? "text-primary-foreground/60" : "text-muted-foreground"}`}>{plan.period}</span>
                  </div>
                  <p className={`text-sm ${plan.highlight ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{plan.desc}</p>
                </div>
                <ul className="space-y-2.5 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className={`w-4 h-4 shrink-0 ${plan.highlight ? "text-primary-foreground/80" : "text-primary"}`} />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={() => login()}
                  variant={plan.highlight ? "secondary" : "primary"}
                  className="w-full"
                >
                  დაწყება
                </Button>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* ── CTA ─────────────────────────────────────────────────────── */}
      <div className="py-20 bg-primary">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="max-w-3xl mx-auto px-4 text-center"
        >
          <h2 className="text-3xl md:text-4xl font-bold text-primary-foreground mb-4">
            მზად ხართ დასაწყებად?
          </h2>
          <p className="text-primary-foreground/70 mb-8 text-base">
            შეუერთდით 500+ ფერმერს და 120+ ბიზნეს-პარტნიორს
          </p>
          <Button
            size="lg"
            variant="secondary"
            onClick={() => login()}
            className="font-bold"
          >
            უფასოდ დარეგისტრირდი <ArrowRight className="ml-1.5 w-4 h-4" />
          </Button>
        </motion.div>
      </div>

      {/* ── Footer ──────────────────────────────────────────────────── */}
      <footer className="py-10 bg-background border-t border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <img src={`${import.meta.env.BASE_URL}images/logo.png`} className="w-7 h-7" alt="AgroLink" />
              <span className="font-bold text-primary text-sm">AgroLink Georgia</span>
            </div>
            <p className="text-xs text-muted-foreground text-center">
              © 2025 AgroLink Georgia · საქართველოს სოფლის მეურნეობის B2B პლატფორმა
            </p>
            <div className="flex gap-5 text-xs text-muted-foreground">
              <a href="#" className="hover:text-foreground transition-colors">კონფ. პოლ.</a>
              <a href="#" className="hover:text-foreground transition-colors">პირობები</a>
              <a href="#" className="hover:text-foreground transition-colors">კონტაქტი</a>
            </div>
          </div>
        </div>
      </footer>
    </PageTransition>
  );
}
