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

function UserAvatar({ name, size = "sm" }: { name?: string | null; size?: "sm" | "md" }) {
  const initials = (name || "?")
    .trim()
    .split(" ")
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? "")
    .join("");
  const cls = size === "md"
    ? "w-9 h-9 text-sm"
    : "w-7 h-7 text-xs";
  return (
    <div className={cn("rounded-xl bg-primary/15 text-primary font-bold flex items-center justify-center shrink-0 border border-primary/20", cls)}>
      {initials || "?"}
    </div>
  );
}

const ROLE_LABEL: Record<string, string> = {
  farmer: "ფერმერი",
  restaurant: "ბიზნესი",
  admin: "ადმინი",
};

export function AppLayout({ children }: AppLayoutProps) {
  const [location] = useLocation();
  const { logout, user } = useAuth();
  const { data: currentUser } = useGetCurrentUser({ query: { enabled: !!user } });
  const { theme, toggleTheme } = useTheme();

  const isAdmin = currentUser?.role === "admin";
  const displayName = currentUser?.firstName
    ? `${currentUser.firstName}${currentUser.lastName ? " " + currentUser.lastName : ""}`
    : user?.name || user?.login || "მომხმარებელი";

  const baseNavItems = [
    { href: "/dashboard", icon: LayoutDashboard, label: "მთავარი" },
    { href: "/listings", icon: Search, label: "ძიება" },
    { href: "/messages", icon: MessageSquare, label: "შეტყობინებები" },
    { href: "/contracts", icon: FileText, label: "შეთავაზებები" },
    { href: "/saved", icon: Heart, label: "შენახული" },
    { href: "/analytics", icon: BarChart3, label: "ანალიტიკა" },
    { href: "/profile", icon: User, label: "პროფილი" },
  ];

  const farmerItems = currentUser?.role === "farmer"
    ? [{ href: "/my-listings", icon: Package, label: "ჩემი განცხ." }]
    : [];

  const adminItems = isAdmin
    ? [{ href: "/admin", icon: ShieldAlert, label: "ადმინ" }]
    : [];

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

  const bottomNavItems = [
    { href: "/support", icon: LifeBuoy, label: "მხარდაჭერა" },
    { href: "/settings", icon: Settings, label: "პარამეტრები" },
  ];

  const isActive = (href: string) =>
    href === "/dashboard"
      ? location === href
      : location === href || location.startsWith(href + "/") || location.startsWith(href + "?");

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">

      {/* ── Desktop Sidebar ──────────────────────────────────────── */}
      <aside className="hidden md:flex w-64 flex-col fixed inset-y-0 left-0 bg-card border-r border-border z-50">

        {/* Brand */}
        <div className="px-5 py-5 flex items-center gap-2.5 border-b border-border/60">
          <img
            src={`${import.meta.env.BASE_URL}images/logo.png`}
            className="w-8 h-8 object-contain"
            alt="AgroLink"
          />
          <div>
            <span className="text-base font-bold tracking-tight text-primary leading-none block">AgroLink</span>
            <span className="text-[10px] text-muted-foreground font-medium">Georgia</span>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "sidebar-nav-item group",
                  active ? "sidebar-nav-item-active" : "sidebar-nav-item-inactive"
                )}
              >
                <item.icon className={cn(
                  "w-[18px] h-[18px] shrink-0 transition-none",
                  active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                )} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {/* Divider before bottom items */}
          <div className="pt-3 mt-1 border-t border-border/60">
            {bottomNavItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "sidebar-nav-item group",
                    active ? "sidebar-nav-item-active" : "sidebar-nav-item-inactive"
                  )}
                >
                  <item.icon className={cn(
                    "w-[18px] h-[18px] shrink-0",
                    active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                  )} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* User section */}
        <div className="border-t border-border/60 p-3 space-y-1">
          {/* User card */}
          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl">
            <UserAvatar name={displayName} size="md" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground truncate leading-tight">{displayName}</p>
              {currentUser?.role && (
                <p className="text-xs text-muted-foreground leading-tight mt-0.5">
                  {ROLE_LABEL[currentUser.role] ?? currentUser.role}
                </p>
              )}
            </div>
          </div>

          {/* Actions row */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => logout()}
              className="flex items-center flex-1 gap-2 px-3 py-2 rounded-xl text-sm text-muted-foreground hover:bg-destructive/8 hover:text-destructive transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>გამოსვლა</span>
            </button>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl hover:bg-muted transition-colors text-muted-foreground"
              aria-label="თემა"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <NotificationsPanel />
          </div>
        </div>
      </aside>

      {/* ── Main Content ─────────────────────────────────────────── */}
      <main className="flex-1 md:pl-64 pb-24 md:pb-0 min-h-screen overflow-x-hidden">

        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between px-4 py-3 bg-card border-b border-border sticky top-0 z-40">
          <div className="flex items-center gap-2">
            <img
              src={`${import.meta.env.BASE_URL}images/logo.png`}
              className="w-7 h-7 object-contain"
              alt="AgroLink"
            />
            <span className="text-base font-bold text-primary">AgroLink</span>
          </div>
          <div className="flex items-center gap-1">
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

      {/* ── Mobile Bottom Nav ─────────────────────────────────────── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-card/95 backdrop-blur-lg border-t border-border z-50 pb-safe">
        <div className="flex justify-around px-1 py-1">
          {navItems.slice(0, 6).map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-1.5 px-2 rounded-xl min-w-[44px] transition-colors",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <div className={cn(
                  "p-1.5 rounded-lg transition-all",
                  active ? "bg-primary/10" : ""
                )}>
                  <item.icon className="w-[18px] h-[18px]" />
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
