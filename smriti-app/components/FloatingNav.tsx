"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Accessibility,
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
import { useLanguage } from "./LanguageProvider";

export function FloatingNav({
  tone = "editorial",
  surfaceTheme = "light",
}: {
  tone?: "hero" | "editorial";
  surfaceTheme?: "light" | "dark";
}) {
  const pathname = usePathname();
  const isHero = tone === "hero" || surfaceTheme === "dark";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pwa = usePwaInstall();
  const { t } = useLanguage();

  const DESKTOP_NAV = [
    { href: "/", label: t("navWelcome"), icon: Home },
    { href: "/dashboard", label: t("navDashboard"), icon: LayoutDashboard },
    { href: "/calendar", label: t("navCalendar"), icon: CalendarDays },
    { href: "/trips", label: t("navTrips"), icon: Compass },
    { href: "/people", label: t("navPeople"), icon: Users },
    { href: "/add", label: t("navAddStory"), icon: Mic },
    { href: "/settings", label: t("navSettings"), icon: Settings },
  ];

  const MOBILE_TABS = [
    { href: "/dashboard", label: t("navHome"), icon: LayoutDashboard },
    { href: "/calendar", label: t("navCalendar"), icon: CalendarDays },
    { href: "/add", label: t("navAddStory"), icon: Mic },
    { href: "/listen", label: t("navListen"), icon: Headphones },
  ];

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      {/* LIQUID-GLASS TOP PILL BAR */}
      <header className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3 sm:top-4 sm:px-5">
        <nav
          aria-label="Primary navigation"
          className={`pointer-events-auto flex w-full max-w-6xl items-center justify-between gap-2 rounded-full px-3 py-2 transition-colors sm:px-4 ${
            isHero ? "liquid-glass-dark text-[#FAF7F2]" : "liquid-glass text-[#151624]"
          }`}
        >
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-full px-1 py-0.5 transition hover:opacity-85"
            aria-label="Back to Smriti landing page"
          >
            <BrandMark className="h-7 w-7 sm:h-8 sm:w-8" variant={isHero ? "light" : "dark"} />
            <span className="flex items-baseline gap-1.5">
              <span className="font-editorial text-xl font-semibold leading-none tracking-tight">
                Smriti
              </span>
              <span className="font-bn hidden text-xs opacity-75 sm:inline">স্মৃতি</span>
            </span>
          </Link>

          <div className="hidden items-center gap-0.5 xl:flex">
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
                      transition={{ type: "spring", stiffness: 440, damping: 32 }}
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

          {/* Right cluster — ONLY ONE global language switcher */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <SiteLangSwitcher tone={surfaceTheme === "dark" && tone !== "hero" ? "espresso" : isHero ? "hero" : "compact"} />
            <NotificationBell tone={isHero ? "hero" : "editorial"} />
            <Link
              href="/senior"
              aria-label={t("navSeniorMode")}
              title={t("navSeniorMode")}
              className={`hidden h-9 w-9 items-center justify-center rounded-full border transition sm:inline-flex ${
                isHero
                  ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
                  : "border-[#151624]/15 bg-white/90 text-[#151624] hover:border-[#C94B1A] hover:text-[#C94B1A]"
              }`}
            >
              <Accessibility className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/listen"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C94B1A] px-3 py-2 text-xs font-semibold text-white shadow-[0_6px_18px_-6px_rgba(201,75,26,0.75)] transition hover:-translate-y-0.5 hover:bg-[#E56A32] sm:px-3.5"
            >
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t("navListen")}</span>
            </Link>
          </div>
        </nav>
      </header>

      {/* MOBILE BOTTOM LIQUID-GLASS DOCK */}
      <nav
        aria-label="Mobile navigation"
        className={`${
          isHero ? "liquid-glass-dark text-[#FAF7F2]" : "liquid-glass text-[#151624]"
        } fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),10px)] z-50 mx-auto max-w-md rounded-[26px] px-2 py-2 xl:hidden`}
      >
        <div className="grid grid-cols-5 items-center gap-1">
          {MOBILE_TABS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <motion.div key={item.href} whileTap={{ scale: 0.9 }}>
                <Link
                  href={item.href}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-center text-[10px] font-semibold leading-tight transition ${
                    active
                      ? item.href === "/listen"
                        ? "bg-[#C94B1A] text-white shadow-sm"
                        : isHero
                          ? "bg-[#E6BF70] text-[#151311] shadow-sm"
                          : "bg-[#151624] text-white shadow-sm"
                      : isHero
                        ? "text-[#E7E2D8]/80"
                        : "text-[#4E4B5C]"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  <span className="max-w-full truncate">{item.label}</span>
                </Link>
              </motion.div>
            );
          })}

          <motion.button
            type="button"
            onClick={() => {
              if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
                try {
                  navigator.vibrate(10);
                } catch {
                  // ignore
                }
              }
              setDrawerOpen(true);
            }}
            whileTap={{ scale: 0.86, y: 2 }}
            transition={{ type: "spring", stiffness: 520, damping: 20 }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-[10px] font-semibold ${
              isHero ? "text-[#E7E2D8]/80" : "text-[#4E4B5C]"
            }`}
          >
            <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
            <span>{t("navMore")}</span>
          </motion.button>
        </div>
      </nav>

      {/* SPRING-BOUNCING MOBILE "MORE" DRAWER */}
      <AnimatePresence>
        {drawerOpen ? (
          <div className="fixed inset-0 z-[60] xl:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 bg-[#121324]/55 backdrop-blur-xs"
              aria-hidden="true"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="absolute inset-x-0 bottom-0 max-h-[min(88svh,44rem)] overflow-y-auto rounded-t-[30px] border-t border-[#151624]/12 bg-[#FAF7F2] px-5 pb-[max(env(safe-area-inset-bottom),24px)] pt-4 text-[#151624] shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-labelledby="mobile-navigation-title"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#151624]/15" aria-hidden="true" />
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 id="mobile-navigation-title" className="font-editorial text-2xl font-semibold">
                  {t("navWhereToGo")}
                </h2>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="cursor-pointer rounded-full border border-[#151624]/15 bg-white p-2"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <motion.div
                initial="hidden"
                animate="visible"
                variants={{
                  hidden: {},
                  visible: { transition: { staggerChildren: 0.038, delayChildren: 0.06 } },
                }}
                className="grid grid-cols-2 gap-2.5"
              >
                {[
                  { href: "/dashboard", label: t("navDashboard"), icon: LayoutDashboard },
                  { href: "/calendar", label: t("navCalendar"), icon: CalendarDays },
                  { href: "/trips", label: t("navTrips"), icon: Compass },
                  { href: "/people", label: t("navPeople"), icon: Users },
                  { href: "/add", label: t("navAddStory"), icon: Mic },
                  { href: "/settings", label: t("navSettings"), icon: Settings },
                  { href: "/senior", label: t("navSeniorMode"), icon: Accessibility },
                  { href: "/open", label: t("navSwitchFamily"), icon: Users },
                  { href: "/", label: t("navWelcome"), icon: Home },
                ].map((link) => {
                  const Icon = link.icon;
                  return (
                    <motion.div
                      key={link.href}
                      variants={{
                        hidden: { opacity: 0, y: 20, scale: 0.9 },
                        visible: { opacity: 1, y: 0, scale: 1 },
                      }}
                      whileTap={{ scale: 0.93 }}
                      transition={{ type: "spring", stiffness: 470, damping: 20 }}
                    >
                      <Link
                        href={link.href}
                        onClick={() => setDrawerOpen(false)}
                        className="flex items-center gap-2.5 rounded-2xl border border-[#151624]/10 bg-white px-3.5 py-3.5 text-sm font-semibold shadow-sm transition hover:border-[#C94B1A]"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-[#C94B1A]" />
                        <span className="truncate">{link.label}</span>
                      </Link>
                    </motion.div>
                  );
                })}
              </motion.div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  setDrawerOpen(false);
                  pwa.setGuideOpen(true);
                }}
                className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#151624] py-3.5 text-sm font-semibold text-white"
              >
                <Download className="h-4 w-4 text-[#E6BF70]" />
                <span>{pwa.isInstalled ? "App Guide & Reminders" : t("installBtn")}</span>
              </motion.button>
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
