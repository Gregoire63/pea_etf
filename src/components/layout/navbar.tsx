"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { BarChart3, GitCompareArrows, PiggyBank, Settings2, Wallet } from "lucide-react";
import { ThemeToggle } from "./theme-toggle";

const links = [
  { href: "/mon-pea",   label: "Mon PEA",    mobileLabel: "Mon PEA",   icon: PiggyBank },
  { href: "/",          label: "Classement", mobileLabel: "ETF",       icon: BarChart3 },
  { href: "/compare",   label: "Comparer",   mobileLabel: "Comparer",  icon: GitCompareArrows },
  // Sur téléphone, Portfolio s'ouvre depuis Réglages : il sert à choisir sa cible, pas tous les mois
  { href: "/portfolio", label: "Portfolio",  mobileLabel: null,        icon: Wallet },
  { href: "/reglages",  label: "Réglages",   mobileLabel: "Réglages",  icon: Settings2 },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <>
      {/* ── Barre du haut — masquée sur mobile ──────────────────────────────── */}
      <header className="hidden sm:sticky sm:top-0 sm:z-50 sm:block sm:border-b sm:bg-background/95 sm:backdrop-blur sm:supports-[backdrop-filter]:bg-background/60">
        <div className="relative mx-auto flex h-14 max-w-7xl items-center px-4">
          <Link href="/" className="flex items-center gap-2 font-bold">
            <Image
              src="/logo.png"
              alt="PEA ETF logo"
              width={28}
              height={28}
              className="h-7 w-7 object-contain"
            />
            <span className="hidden md:inline">PEA - ETF</span>
          </Link>

          {/* Navigation desktop — centrée absolument */}
          <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 sm:flex">
            {links.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={cn(
                  "flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  pathname === href
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <Icon className="hidden h-4 w-4 lg:block" />
                {label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto hidden sm:block">
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* ── Navigation mobile en bas ─────────────────────────────────────────── */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:hidden">
        <div className="flex h-16 items-center">
          {links.map(({ href, mobileLabel, icon: Icon }) => {
            if (!mobileLabel) return null;
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className={cn("h-5 w-5", active ? "text-primary" : "text-muted-foreground")} />
                {mobileLabel}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
