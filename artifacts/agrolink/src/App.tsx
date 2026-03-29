import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import { DemoBanner } from "@/components/shared/DemoBanner";

import Landing from "@/pages/Landing";
import RoleSelect from "@/pages/RoleSelect";
import Dashboard from "@/pages/Dashboard";
import Listings from "@/pages/Listings";
import ListingDetail from "@/pages/ListingDetail";
import Messages from "@/pages/Messages";
import ChatDetail from "@/pages/ChatDetail";
import Profile from "@/pages/Profile";
import PublicProfile from "@/pages/PublicProfile";
import FarmerOnboarding from "@/pages/FarmerOnboarding";
import RestaurantOnboarding from "@/pages/RestaurantOnboarding";
import VerificationCenter from "@/pages/VerificationCenter";
import MobileVerificationUpload from "@/pages/MobileVerificationUpload";
import ListingCreationWizard from "@/pages/ListingCreationWizard";
import MyListings from "@/pages/MyListings";
import Contracts from "@/pages/Contracts";
import ContractDetail from "@/pages/ContractDetail";
import SavedItems from "@/pages/SavedItems";
import Settings from "@/pages/Settings";
import SupportCenter from "@/pages/SupportCenter";
import Analytics from "@/pages/Analytics";
import AdminPanel from "@/pages/admin/AdminPanel";
import AdminUsers from "@/pages/admin/AdminUsers";
import AdminListings from "@/pages/admin/AdminListings";
import AdminReports from "@/pages/admin/AdminReports";
import AdminConversations from "@/pages/admin/AdminConversations";
import AdminVerification from "@/pages/admin/AdminVerification";
import AdminDatabase from "@/pages/admin/AdminDatabase";
import AdminReviews from "@/pages/admin/AdminReviews";
import AdminMarketPrices from "@/pages/admin/AdminMarketPrices";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      {/* Public routes — no auth required */}
      <Route path="/" component={Landing} />
      <Route path="/listings" component={Listings} />
      <Route path="/users/:userId" component={PublicProfile} />
      <Route path="/verify-mobile/:token" component={MobileVerificationUpload} />

      {/* Auth-required routes */}
      <Route path="/role-select" component={RoleSelect} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/messages" component={Messages} />
      <Route path="/messages/:id" component={ChatDetail} />
      <Route path="/profile" component={Profile} />
      <Route path="/onboarding/farmer" component={FarmerOnboarding} />
      <Route path="/onboarding/restaurant" component={RestaurantOnboarding} />
      <Route path="/verification" component={VerificationCenter} />
      {/* specific listing routes MUST come before /:id wildcard */}
      <Route path="/listings/new" component={ListingCreationWizard} />
      <Route path="/listings/:id/edit" component={ListingCreationWizard} />
      <Route path="/listings/:id" component={ListingDetail} />
      <Route path="/my-listings" component={MyListings} />
      <Route path="/contracts" component={Contracts} />
      <Route path="/contracts/:id" component={ContractDetail} />
      <Route path="/saved" component={SavedItems} />
      <Route path="/settings" component={Settings} />
      <Route path="/support" component={SupportCenter} />
      <Route path="/analytics" component={Analytics} />
      <Route path="/admin" component={AdminPanel} />
      <Route path="/admin/users" component={AdminUsers} />
      <Route path="/admin/listings" component={AdminListings} />
      <Route path="/admin/reports" component={AdminReports} />
      <Route path="/admin/conversations" component={AdminConversations} />
      <Route path="/admin/verification" component={AdminVerification} />
      <Route path="/admin/reviews" component={AdminReviews} />
      <Route path="/admin/market-prices" component={AdminMarketPrices} />
      <Route path="/admin/database" component={AdminDatabase} />
      <Route path="/admin/settings" component={AdminPanel} />

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider>
      <I18nProvider locale="ka-GE">
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <DemoBanner />
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </QueryClientProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

export default App;
