"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  CalendarDays,
  Compass,
  Download,
  Headphones,
  Home,
  LayoutDashboard,
  Menu,
  Mic,
  Settings,
  Users,
  X,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import { NotificationBell } from "./NotificationBell";
import { PwaGuideModal, usePwaInstall } from "./PwaManager";
import { SiteLangSwitcher } from "./SiteLangSwitcher";

const DESKTOP_NAV = [
  { href: "/", label: "Welcome", icon: Home },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/trips", label: "Trips", icon: Compass },
  { href: "/people", label: "People", icon: Users },
  { href: "/add", label: "Add Story", icon: Mic },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

const MOBILE_TABS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/add", label: "Add", icon: Mic },
  { href: "/listen", label: "Listen", icon: Headphones },
] as const;

export function FloatingNav({ tone = "editorial" }: { tone?: "hero" | "editorial" }) {
  const pathname = usePathname();
  const isHero = tone === "hero";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pwa = usePwaInstall();

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      {/* TOP BAR */}
      <header className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3 sm:top-4 sm:px-6">
        <nav
          aria-label="Primary navigation"
          className={`pointer-events-auto flex w-full max-w-6xl items-center justify-between gap-2 rounded-full border px-3 py-2 backdrop-blur-md transition-colors sm:px-4 ${
            isHero
              ? "border-white/15 bg-[#121324]/80 text-[#FAF7F2] shadow-[0_14px_40px_-16px_rgba(0,0,0,0.55)]"
              : "border-[#151624]/12 bg-[#FAF7F2]/92 text-[#151624] shadow-[0_14px_38px_-18px_rgba(21,22,36,0.22)]"
          }`}
        >
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-full px-1.5 py-1 hover:opacity-85 transition"
            aria-label="Back to Smriti landing page"
            title="Go to main landing page"
          >
            <BrandMark className="h-7 w-7" variant={isHero ? "light" : "dark"} />
            <span className="flex items-baseline gap-1.5">
              <span className="font-editorial text-xl font-semibold leading-none tracking-tight">
                Smriti
              </span>
              <span className="font-bn hidden text-xs opacity-75 sm:inline">স্মৃতি</span>
            </span>
          </Link>

          <div className="hidden items-center gap-0.5 lg:flex">
            {DESKTOP_NAV.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? isHero
                        ? "text-[#121324]"
                        : "text-[#FAF7F2]"
                      : isHero
                        ? "text-[#FAF7F2]/80 hover:text-white"
                        : "text-[#4E4B5C] hover:text-[#151624]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="smriti-nav-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className={`absolute inset-0 -z-10 rounded-full ${
                        isHero ? "bg-[#FAF7F2]" : "bg-[#151624]"
                      }`}
                    />
                  )}
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <SiteLangSwitcher tone={tone} className="hidden sm:inline-flex" />
            <NotificationBell tone={tone} />
            <button
              type="button"
              onClick={() => pwa.setGuideOpen(true)}
              aria-label="Install app guide"
              className={`hidden h-9 w-9 items-center justify-center rounded-full border transition sm:inline-flex ${
                isHero
                  ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
                  : "border-[#151624]/15 bg-white text-[#151624] hover:border-[#C94B1A]"
              }`}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
            </button>
            <Link
              href="/listen"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C94B1A] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_6px_18px_-6px_rgba(201,75,26,0.75)] transition-all hover:-translate-y-0.5 hover:bg-[#E56A32]"
            >
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Listen</span>
            </Link>
          </div>
        </nav>
      </header>

      {/* PERSISTENT MOBILE BOTTOM TAB BAR — ZERO NEED FOR PHONE BACK BUTTON! */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-[#151624]/12 bg-[#FAF7F2]/96 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center gap-1">
          {MOBILE_TABS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? item.href === "/listen"
                      ? "bg-[#C94B1A] text-white"
                      : "bg-[#151624] text-white"
                    : "text-[#4E4B5C]"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-[11px] font-semibold text-[#4E4B5C]"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* MOBILE "MORE" DRAWER */}
      <AnimatePresence>
        {drawerOpen ? (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 bg-[#121324]/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 320 }}
              className="absolute inset-x-0 bottom-0 rounded-t-[28px] border-t border-[#151624]/15 bg-[#FAF7F2] px-5 pb-[max(env(safe-area-inset-bottom),24px)] pt-5 text-[#151624] shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="font-editorial text-2xl font-semibold">Where to go</h2>
                <div className="flex items-center gap-2">
                  <SiteLangSwitcher tone="editorial" />
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close menu"
                    className="rounded-full border border-[#151624]/15 p-2"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
                  { href: "/calendar", label: "Calendar", icon: CalendarDays },
                  { href: "/trips", label: "Trips & Albums", icon: Compass },
                  { href: "/people", label: "Family Members", icon: Users },
                  { href: "/add", label: "Add Story", icon: Mic },
                  { href: "/settings", label: "Settings", icon: Settings },
                  { href: "/open", label: "Switch / Join Family", icon: Users },
                  { href: "/", label: "Welcome Page", icon: Home },
                ].map((link) => {
                  const Icon = link.icon;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-2.5 rounded-2xl border border-[#151624]/12 bg-white px-4 py-3 text-sm font-semibold"
                    >
                      <Icon className="h-4 w-4 text-[#C94B1A]" />
                      <span>{link.label}</span>
                    </Link>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  pwa.setGuideOpen(true);
                }}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[#151624] py-3 text-sm font-semibold text-white"
              >
                <Download className="h-4 w-4" />
                <span>{pwa.isInstalled ? "App Guide & Reminders" : "Install Smriti App"}</span>
              </button>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <PwaGuideModal
        open={pwa.guideOpen}
        onClose={() => pwa.setGuideOpen(false)}
        canPromptInstall={pwa.canPromptInstall}
        onInstallClick={pwa.promptInstall}
        isIos={pwa.isIos}
        isInstalled={pwa.isInstalled}
      />
    </>
  );
}
