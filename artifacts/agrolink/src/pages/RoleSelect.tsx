import { useEffect } from "react";
import { useLocation } from "wouter";
import { Sprout, Store } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@workspace/replit-auth-web";
import { useSetUserRole, useGetCurrentUser } from "@workspace/api-client-react";
import { Button, PageTransition, Card } from "@/components/ui/design-system";
import { useQueryClient } from "@tanstack/react-query";

export default function RoleSelect() {
  const { isAuthenticated, isLoading: isAuthLoading, logout } = useAuth();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  
  const setRoleMutation = useSetUserRole();
  const { data: userProfile, isLoading: isProfileLoading } = useGetCurrentUser({
    query: { enabled: isAuthenticated, retry: false },
  });

  const isLoading = isAuthLoading || isProfileLoading;

  // Redirect unauthenticated users to landing
  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      setLocation("/");
    }
  }, [isAuthLoading, isAuthenticated, setLocation]);

  // Redirect users who already have a role to dashboard
  useEffect(() => {
    if (!isLoading && userProfile?.role) {
      setLocation("/dashboard");
    }
  }, [isLoading, userProfile, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground">იტვირთება...</div>
      </div>
    );
  }

  if (!isAuthenticated || userProfile?.role) {
    return null;
  }

  const handleSelectRole = (role: "farmer" | "restaurant") => {
    setRoleMutation.mutate({ data: { role } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/users/me"] });
        setLocation("/dashboard");
      }
    });
  };

  return (
    <PageTransition className="min-h-screen bg-background flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background Texture */}
      <div className="absolute inset-0 z-0 opacity-40">
        <img src={`${import.meta.env.BASE_URL}images/auth-bg.png`} alt="" className="w-full h-full object-cover" />
      </div>

      <div className="relative z-10 w-full max-w-3xl flex flex-col items-center">
        <div className="mb-12 text-center">
          <img src={`${import.meta.env.BASE_URL}images/logo.png`} alt="AgroLink" className="w-16 h-16 mx-auto mb-6" />
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-3">აირჩიეთ თქვენი პროფილი</h1>
          <p className="text-lg text-muted-foreground max-w-md mx-auto">
            გთხოვთ მიუთითოთ, თუ რა მიზნით გსურთ პლატფორმის გამოყენება
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 w-full mb-12">
          {/* Farmer Card */}
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Card 
              className="p-8 cursor-pointer h-full border-2 hover:border-primary transition-colors flex flex-col items-center text-center group"
              onClick={() => handleSelectRole("farmer")}
            >
              <div className="w-20 h-20 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-6 group-hover:bg-primary group-hover:text-white transition-colors">
                <Sprout className="w-10 h-10" />
              </div>
              <h2 className="text-2xl font-bold mb-3">ფერმერი / მომწოდებელი</h2>
              <p className="text-muted-foreground mb-8">
                მსურს გავყიდო ჩემი მოყვანილი ან წარმოებული აგრო პროდუქცია
              </p>
              <Button className="w-full mt-auto pointer-events-none" disabled={setRoleMutation.isPending}>
                არჩევა
              </Button>
            </Card>
          </motion.div>

          {/* Restaurant Card */}
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Card 
              className="p-8 cursor-pointer h-full border-2 hover:border-primary transition-colors flex flex-col items-center text-center group"
              onClick={() => handleSelectRole("restaurant")}
            >
              <div className="w-20 h-20 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-6 group-hover:bg-primary group-hover:text-white transition-colors">
                <Store className="w-10 h-10" />
              </div>
              <h2 className="text-2xl font-bold mb-3">რესტორანი / მყიდველი</h2>
              <p className="text-muted-foreground mb-8">
                ვეძებ ხარისხიან აგრო პროდუქტებს ჩემი ბიზნესისთვის
              </p>
              <Button className="w-full mt-auto pointer-events-none" disabled={setRoleMutation.isPending}>
                არჩევა
              </Button>
            </Card>
          </motion.div>
        </div>

        <button onClick={() => logout()} className="text-muted-foreground hover:text-foreground font-medium underline-offset-4 hover:underline">
          გამოსვლა და უკან დაბრუნება
        </button>
      </div>
    </PageTransition>
  );
}
