import { useEffect } from "react";
import { motion } from "framer-motion";
import { Link, useLocation } from "wouter";
import { ArrowRight, Sprout, Store, ShieldCheck } from "lucide-react";
import { Button, PageTransition } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useAuth } from "@workspace/replit-auth-web";

export default function Landing() {
  const { isAuthenticated, isLoading, userProfile } = useAuthGuard(false);
  const { login } = useAuth();
  const [, setLocation] = useLocation();

  // Redirect authenticated users with a role to the dashboard
  useEffect(() => {
    if (!isLoading && isAuthenticated && userProfile?.role) {
      setLocation("/dashboard");
    }
  }, [isLoading, isAuthenticated, userProfile, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent"></div>
      </div>
    );
  }

  if (isAuthenticated && userProfile?.role) {
    return null;
  }

  return (
    <PageTransition className="min-h-screen bg-background selection:bg-primary/20">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-background/80 backdrop-blur-lg border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={`${import.meta.env.BASE_URL}images/logo.png`} alt="AgroLink" className="w-10 h-10" />
            <span className="text-2xl font-bold text-primary tracking-tight">AgroLink</span>
          </div>
          <div>
            {isAuthenticated ? (
              <Button onClick={() => setLocation("/role-select")}>გაგრძელება</Button>
            ) : (
              <Button variant="outline" onClick={() => login()}>
                შესვლა / რეგისტრაცია
              </Button>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden min-h-[90vh] flex items-center">
        {/* Background Image */}
        <div className="absolute inset-0 z-0">
          <img
            src={`${import.meta.env.BASE_URL}images/hero-bg.png`}
            alt="Georgian Agriculture"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/80 to-background/40 backdrop-blur-[2px]" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="max-w-2xl"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary font-semibold text-sm mb-6 border border-primary/20">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
              </span>
              საქართველოს პირველი B2B აგრო-პლატფორმა
            </div>
            <h1 className="text-5xl lg:text-7xl font-bold text-foreground leading-tight mb-6">
              დააკავშირე <span className="text-primary">ფერმა</span> პირდაპირ <span className="text-primary">ბიზნესთან</span>
            </h1>
            <p className="text-xl text-muted-foreground mb-10 leading-relaxed max-w-xl">
              გაყიდე შენი მოსავალი პირდაპირ რესტორნებზე ან იპოვე უმაღლესი ხარისხის ადგილობრივი პროდუქტი შენი ბიზნესისთვის.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4">
              {isAuthenticated ? (
                <Button size="lg" onClick={() => setLocation("/role-select")} className="text-lg w-full sm:w-auto">
                  პროფილის შექმნა <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              ) : (
                <Button size="lg" onClick={() => login()} className="text-lg w-full sm:w-auto">
                  დაიწყეთ ახლავე <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Value Proposition */}
      <div className="py-24 bg-card relative z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-12">
            <div className="flex flex-col gap-4">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                <Sprout className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-bold">ფერმერებისთვის</h3>
              <p className="text-muted-foreground leading-relaxed">
                განათავსეთ თქვენი პროდუქცია, დაუკავშირდით პირდაპირ მყიდველებს შუამავლების გარეშე და გაზარდეთ შემოსავალი.
              </p>
            </div>
            
            <div className="flex flex-col gap-4">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                <Store className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-bold">რესტორნებისთვის</h3>
              <p className="text-muted-foreground leading-relaxed">
                იპოვეთ საიმედო მომწოდებლები, დააზღვიეთ მიწოდების ჯაჭვი და მიიღეთ გარანტირებული ხარისხი.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-bold">უსაფრთხოება</h3>
              <p className="text-muted-foreground leading-relaxed">
                ყველა მომხმარებელი გადის ვერიფიკაციას. ჭკვიანი კონტრაქტები იცავს ორივე მხარის ინტერესებს.
              </p>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
