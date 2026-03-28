import React from "react";
import { Link, useLocation } from "wouter";
import {
  Search, MessageSquare, User, LogOut, LayoutDashboard, Package,
  FileText, Heart, Settings, LifeBuoy, BarChart3, ShieldAlert, Sun, Moon,
} from "lucide-react";
import { useAuth } from "@workspace/replit-auth-web";
import { cn } from "@/components/ui/design-system";
import { useGetCurrentUser } from "@workspace/api-client-react";
import NotificationsPanel from "@/components/shared/NotificationsPanel";
import { useTheme } from "@/lib/theme";

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const [location] = useLocation();
  const { logout, user } = useAuth();
  const { data: currentUser } = useGetCurrentUser({ query: { enabled: !!user } });
  const { theme, toggleTheme } = useTheme();

  const isAdmin = currentUser?.role === "admin";

  const baseNavItems = [
    { href: "/dashboard", icon: LayoutDashboard, label: "მთავარი" },
    { href: "/listings", icon: Search, label: "ძიება" },
    { href: "/messages", icon: MessageSquare, label: "ჩატები" },
    { href: "/contracts", icon: FileText, label: "კონტრაქტები" },
    { href: "/saved", icon: Heart, label: "შენახული" },
    { href: "/analytics", icon: BarChart3, label: "ანალიტიკა" },
    { href: "/profile", icon: User, label: "პროფილი" },
  ];

  const farmerItems = currentUser?.role === "farmer"
    ? [{ href: "/my-listings", icon: Package, label: "განცხადებები" }]
    : [];

  const adminItems = isAdmin
    ? [{ href: "/admin", icon: ShieldAlert, label: "ადმინი" }]
    : [];

  const bottomItems = [
    { href: "/support", icon: LifeBuoy, label: "მხარდაჭერა" },
    { href: "/settings", icon: Settings, label: "პარამეტრები" },
  ];

  const navItems = [
    baseNavItems[0],
    ...farmerItems,
    baseNavItems[1],
    baseNavItems[2],
    baseNavItems[3],
    baseNavItems[4],
    baseNavItems[5],
    baseNavItems[6],
    ...adminItems,
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-68 flex-col fixed inset-y-0 left-0 bg-card border-r border-border shadow-sm z-50">
        <div className="p-5 flex items-center gap-3">
          <img src={`${import.meta.env.BASE_URL}images/logo.png`} className="w-9 h-9 object-contain" alt="AgroLink" />
          <span className="text-xl font-bold tracking-tight text-primary">AgroLink</span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-all duration-150 group text-sm",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className={cn("w-4 h-4 shrink-0 transition-transform group-hover:scale-110", isActive && "text-primary")} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="px-3 py-2 border-t border-border/50 space-y-1">
          {bottomItems.map((item) => {
            const isActive = location.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-xl font-medium transition-all duration-150 group text-xs",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className={cn("w-4 h-4 shrink-0 transition-transform group-hover:scale-110", isActive && "text-primary")} />
                {item.label}
              </Link>
            );
          })}
        </div>

        <div className="p-3 border-t border-border flex items-center gap-2">
          <button
            onClick={() => logout()}
            className="flex items-center flex-1 gap-2 px-3 py-2.5 rounded-xl font-medium text-sm text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors group"
          >
            <LogOut className="w-4 h-4 shrink-0 group-hover:-translate-x-0.5 transition-transform" />
            გამოსვლა
          </button>
          <button
            onClick={toggleTheme}
            className="p-2.5 rounded-xl hover:bg-muted transition-colors text-muted-foreground"
            aria-label="თემა"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <NotificationsPanel />
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 md:pl-68 pb-24 md:pb-0 min-h-screen overflow-x-hidden">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-4 bg-card border-b border-border sticky top-0 z-40">
          <div className="flex items-center gap-2">
            <img src={`${import.meta.env.BASE_URL}images/logo.png`} className="w-8 h-8 object-contain" alt="AgroLink" />
            <span className="text-lg font-bold text-primary">AgroLink</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-full hover:bg-muted transition-colors text-muted-foreground"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <NotificationsPanel />
          </div>
        </header>

        <div className="p-4 md:p-8 max-w-6xl mx-auto w-full">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-card/95 backdrop-blur-lg border-t border-border z-50 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <div className="flex justify-around p-1.5">
          {navItems.slice(0, 6).map((item) => {
            const isActive = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-0.5 p-2 rounded-xl min-w-[44px] transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
              >
                <div className={cn("p-1 rounded-lg transition-all", isActive && "bg-primary/10")}>
                  <item.icon className="w-4 h-4" />
                </div>
                <span className="text-[9px] font-semibold leading-none">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
