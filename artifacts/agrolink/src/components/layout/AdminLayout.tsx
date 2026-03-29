import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { AppLayout } from "./AppLayout";
import {
  ShieldAlert, Users, Package, Flag, MessageSquare,
  ShieldCheck, Database, Settings, BarChart3,
  Menu, X, ChevronRight, Star, TrendingUp,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/admin", icon: BarChart3, label: "დეშბორდი", exact: true },
  { href: "/admin/users", icon: Users, label: "მომხმარებლები" },
  { href: "/admin/listings", icon: Package, label: "განცხადებები" },
  { href: "/admin/conversations", icon: MessageSquare, label: "ჩატები" },
  { href: "/admin/verification", icon: ShieldCheck, label: "ვერიფიკაცია" },
  { href: "/admin/reports", icon: Flag, label: "მოხსენებები" },
  { href: "/admin/reviews", icon: Star, label: "შეფასებები" },
  { href: "/admin/market-prices", icon: TrendingUp, label: "საბაზრო ფასები" },
  { href: "/admin/database", icon: Database, label: "მონაცემთა ბაზა" },
  { href: "/admin/settings", icon: Settings, label: "პარამეტრები" },
];

interface AdminLayoutProps {
  children: React.ReactNode;
  title: string;
}

export function AdminLayout({ children, title }: AdminLayoutProps) {
  const { userProfile, isLoading } = useAuthGuard(true);
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (isLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-4 max-w-6xl mx-auto">
          <div className="h-8 bg-muted rounded-xl w-48" />
          <div className="h-96 bg-muted rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  if (userProfile?.role !== "admin") {
    return (
      <AppLayout>
        <div className="text-center py-20">
          <ShieldAlert className="w-16 h-16 text-destructive mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">წვდომა შეზღუდულია</h2>
          <p className="text-muted-foreground">ეს გვერდი მხოლოდ ადმინისტრატორებისთვისაა</p>
        </div>
      </AppLayout>
    );
  }

  function isActive(href: string, exact?: boolean) {
    if (exact) return location === href;
    return location.startsWith(href);
  }

  const Sidebar = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4 text-primary-foreground" />
          </div>
          <div>
            <p className="font-bold text-sm">ადმინ პანელი</p>
            <p className="text-xs text-muted-foreground">AgroLink Georgia</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(item => {
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              {item.label}
              {active && <ChevronRight className="w-3.5 h-3.5 ml-auto opacity-70" />}
            </Link>
          );
        })}
      </nav>
      <div className="p-3 border-t border-border">
        <Link href="/" className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors px-3 py-2 rounded-xl hover:bg-muted">
          ← მთავარ საიტზე
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex flex-col w-56 shrink-0 border-r border-border bg-card h-screen sticky top-0">
        {Sidebar}
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-56 bg-card border-r border-border flex flex-col">
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg hover:bg-muted"
            >
              <X className="w-4 h-4" />
            </button>
            {Sidebar}
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 z-40 bg-card/95 backdrop-blur border-b border-border px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-xl hover:bg-muted"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="font-bold text-lg truncate">{title}</h1>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 lg:p-6 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
