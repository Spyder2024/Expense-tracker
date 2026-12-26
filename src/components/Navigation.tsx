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
      {/* Mobile Bottom Navigation (< 768px) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-surface border-t border-border-subtle">
        <div className="flex items-center justify-around h-16 px-3 max-w-md mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex flex-col items-center justify-center flex-1 h-full px-2 text-xs transition-colors ${
                  isActive
                    ? "text-fg-primary font-semibold"
                    : "text-fg-muted font-medium hover:text-fg-primary"
                }`}
              >
                <span
                  className={`flex items-center justify-center w-10 h-7 rounded-full mb-0.5 transition-colors ${
                    isActive ? "bg-butter-soft text-fg-primary" : ""
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? "stroke-[2.25px]" : "stroke-2"}`} />
                </span>
                <span>{item.name}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Desktop / Tablet Left Sidebar (>= 768px) */}
      <aside className="hidden md:flex flex-col w-64 fixed left-0 top-0 bottom-0 z-40 bg-surface border-r border-border-subtle p-6 justify-between">
        <div className="space-y-8">
          <Link href="/" className="flex items-center gap-3 px-1">
            <div className="w-9 h-9 rounded-xl bg-butter text-[#262013] flex items-center justify-center font-bold text-base shrink-0">
              M
            </div>
            <span className="text-lg font-semibold tracking-tight text-fg-primary leading-none">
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
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors min-h-[44px] ${
                    isActive
                      ? "bg-brand-accent text-brand-accent-fg font-semibold"
                      : "text-fg-muted font-medium hover:bg-surface-sunken hover:text-fg-primary"
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-border-subtle flex items-center justify-between">
          <span className="text-xs text-fg-muted font-medium">Appearance</span>
          <ThemeToggle />
        </div>
      </aside>
    </>
  );
}
