"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  CalendarDays,
  Compass,
  Headphones,
  Home,
  Mic,
  Settings,
  Users,
} from "lucide-react";
import { BrandMark } from "./BrandMark";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/trips", label: "Trips", icon: Compass },
  { href: "/people", label: "People", icon: Users },
  { href: "/add", label: "Add Story", icon: Mic },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function FloatingNav({ tone = "editorial" }: { tone?: "hero" | "editorial" }) {
  const pathname = usePathname();
  const isHero = tone === "hero";

  return (
    <header className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-3 sm:px-6">
      <nav
        aria-label="Primary navigation"
        className={`pointer-events-auto flex w-full max-w-5xl items-center justify-between gap-2 rounded-full border px-3 py-2 backdrop-blur-md transition-colors sm:px-4 ${
          isHero
            ? "border-white/15 bg-[#121436]/75 text-[#FAF7F2] shadow-[0_14px_40px_-16px_rgba(0,0,0,0.55)]"
            : "border-[#171A3D]/12 bg-[#FAF7F2]/85 text-[#171A3D] shadow-[0_14px_38px_-18px_rgba(23,26,61,0.22)]"
        }`}
      >
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-full px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tangerine"
        >
          <BrandMark className="h-7 w-7" variant={isHero ? "light" : "dark"} />
          <span className="flex items-baseline gap-1.5">
            <span className="font-editorial text-lg font-semibold leading-none tracking-tight">
              Smriti
            </span>
            <span className="font-bn hidden text-xs opacity-75 sm:inline">স্মৃতি</span>
          </span>
        </Link>

        <div className="hidden items-center gap-0.5 md:flex">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? isHero
                      ? "text-[#121436]"
                      : "text-[#FAF7F2]"
                    : isHero
                      ? "text-[#FAF7F2]/80 hover:text-white"
                      : "text-[#525878] hover:text-[#171A3D]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="smriti-nav-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className={`absolute inset-0 -z-10 rounded-full ${
                      isHero ? "bg-[#FAF7F2]" : "bg-[#171A3D]"
                    }`}
                  />
                )}
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/add"
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium md:hidden ${
              isHero
                ? "border-white/20 text-[#FAF7F2]"
                : "border-[#171A3D]/15 text-[#171A3D]"
            }`}
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add</span>
          </Link>
          <Link
            href="/listen"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F26E22] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_6px_18px_-6px_rgba(242,110,34,0.75)] transition-all hover:-translate-y-0.5 hover:bg-[#FF8238]"
          >
            <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Listen Mode</span>
          </Link>
        </div>
      </nav>
    </header>
  );
}
