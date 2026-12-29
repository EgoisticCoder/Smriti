"use client";

import { useCallback, useEffect, useState } from "react";

export type DashboardTheme = "light" | "dark";

const THEME_EVENT = "smriti:theme-change";

/**
 * Independent persisted Light/Dark theme per dashboard surface:
 * - "dashboard" defaults to "light" (warm parchment editorial vs warm espresso dark)
 * - "listen" defaults to "dark" (midnight sapphire studio vs cloud mist light)
 * Note: Senior Mode is strictly Light-only to match the landing page card.
 */
export function useDashboardTheme(
  scope: "dashboard" | "listen",
  defaultTheme: DashboardTheme
) {
  const storageKey = `smriti_theme_${scope}`;
  const [theme, setThemeState] = useState<DashboardTheme>(defaultTheme);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === "light" || saved === "dark") {
        setThemeState(saved);
      }
    } catch {
      // ignore
    }
    const onThemeEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ scope: string; theme: DashboardTheme }>).detail;
      if (detail?.scope === scope) setThemeState(detail.theme);
    };
    window.addEventListener(THEME_EVENT, onThemeEvent);
    return () => window.removeEventListener(THEME_EVENT, onThemeEvent);
  }, [scope, storageKey]);

  const setTheme = useCallback(
    (next: DashboardTheme) => {
      setThemeState(next);
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        // ignore
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(THEME_EVENT, { detail: { scope, theme: next } })
        );
      }
    },
    [scope, storageKey]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [setTheme, theme]);

  return { theme, isDark: theme === "dark", setTheme, toggleTheme };
}
