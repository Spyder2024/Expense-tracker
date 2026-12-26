import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Navigation } from "@/components/Navigation";
import { Analytics } from "@vercel/analytics/react";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Student Money Tracker",
  description: "Personal expenses, UPI quick logs, multi-bank accounts, and smart peer splits",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="bg-canvas text-fg-primary min-h-screen flex flex-col font-sans antialiased">
        <ThemeProvider>
          {/* Mobile Sticky Frosted Header (< 768px) */}
          <header className="md:hidden sticky top-0 z-40 bg-surface/80 backdrop-blur-xl border-b border-border-subtle px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[10px] bg-brand-accent text-brand-accent-fg flex items-center justify-center font-semibold text-sm">
                  ₹
                </div>
                <span className="text-base font-semibold text-fg-primary tracking-tight">
                  Money Tracker
                </span>
              </div>
              <ThemeToggle />
            </div>
          </header>

          {/* Main Content */}
          <div className="flex-1 md:pl-64 flex flex-col">
            <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-6 md:px-10 md:py-10 pb-24 md:pb-12">
              {children}
            </main>
          </div>

          <Navigation />
        </ThemeProvider>

        <Analytics />
      </body>
    </html>
  );
}
