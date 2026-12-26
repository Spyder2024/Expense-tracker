"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Wallet, User } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

const NAV_ITEMS = [
  { name: "Overview", href: "/", icon: Home },
  { name: "Debts", href: "/debts", icon: Wallet },
  { name: "Profile", href: "/profile", icon: User },
];

export function Navigation() {
  const pathname = usePathname();

  if (pathname === "/login") {
    return null;
  }

  return (
    <>
      {/* Mobile Bottom Frosted Tab Bar (< 768px) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-surface/85 backdrop-blur-xl border-t border-border-subtle">
        <div className="flex items-center justify-around h-16 px-3 max-w-md mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex flex-col items-center justify-center flex-1 h-full px-2 text-[11px] transition-colors active:scale-[0.96] ${
                  isActive
                    ? "text-brand-accent font-semibold"
                    : "text-fg-muted font-medium hover:text-fg-primary"
                }`}
              >
                <Icon className={`w-5 h-5 mb-0.5 ${isActive ? "stroke-[2.25px]" : "stroke-[1.75px]"}`} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Desktop Left Frosted Sidebar (>= 768px) */}
      <aside className="hidden md:flex flex-col w-64 fixed left-0 top-0 bottom-0 z-40 bg-surface/85 backdrop-blur-xl border-r border-border-subtle p-5 justify-between">
        <div className="space-y-7">
          <Link href="/" className="flex items-center gap-3 px-2 py-1">
            <div className="w-9 h-9 rounded-[11px] bg-brand-accent text-brand-accent-fg flex items-center justify-center font-semibold text-base shrink-0">
              ₹
            </div>
            <span className="text-[17px] font-semibold tracking-tight text-fg-primary leading-none">
              Money Tracker
            </span>
          </Link>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all active:scale-[0.98] min-h-[42px] ${
                    isActive
                      ? "bg-butter-soft text-brand-accent font-semibold"
                      : "text-fg-muted font-medium hover:bg-surface-sunken hover:text-fg-primary"
                  }`}
                >
                  <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? "stroke-[2.25px]" : "stroke-[1.75px]"}`} />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-border-subtle flex items-center justify-between px-1">
          <span className="text-xs text-fg-muted font-medium">Appearance</span>
          <ThemeToggle />
        </div>
      </aside>
    </>
  );
}
