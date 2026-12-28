"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getStoredLang, setStoredLang } from "@/lib/client/session";
import { getLanguageConfig } from "@/lib/languages";
import type { StarterLang } from "@/lib/types";
import appTranslations from "@/lib/i18n/appTranslations.json";

export type AppCopyKey = keyof (typeof appTranslations)["en-IN"];
export type AppCopy = Record<AppCopyKey, string>;

const LANG_EVENT = "smriti:lang-change";

export function getAppCopy(lang: StarterLang): AppCopy {
  const dict = appTranslations as Record<string, Partial<AppCopy>>;
  return {
    ...appTranslations["en-IN"],
    ...(dict[lang] ?? {}),
  };
}

interface LanguageContextValue {
  lang: StarterLang;
  setLang: (next: StarterLang) => void;
  copy: AppCopy;
  t: (key: AppCopyKey, fallback?: string) => string;
  htmlLang: string;
  translateDynamic: (text: string, sourceLang?: StarterLang) => Promise<string>;
}

const DEFAULT_VALUE: LanguageContextValue = {
  lang: "en-IN",
  setLang: () => {},
  copy: appTranslations["en-IN"],
  t: (key, fallback) => appTranslations["en-IN"][key] ?? fallback ?? key,
  htmlLang: "en-IN",
  translateDynamic: async (text) => text,
};

const LanguageContext = createContext<LanguageContextValue>(DEFAULT_VALUE);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<StarterLang>("en-IN");
  const dynamicCache = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    const initial = getStoredLang();
    setLangState(initial);
    document.documentElement.lang = getLanguageConfig(initial).htmlLang;

    const onChange = (ev: Event) => {
      const next = (ev as CustomEvent<StarterLang>).detail;
      if (next) {
        setLangState(next);
        document.documentElement.lang = getLanguageConfig(next).htmlLang;
      }
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === "smriti_preferred_lang") {
        const next = getStoredLang();
        setLangState(next);
        document.documentElement.lang = getLanguageConfig(next).htmlLang;
      }
    };
    window.addEventListener(LANG_EVENT, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(LANG_EVENT, onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setLang = useCallback((next: StarterLang) => {
    setLangState(next);
    setStoredLang(next);
    if (typeof window !== "undefined") {
      document.documentElement.lang = getLanguageConfig(next).htmlLang;
      window.dispatchEvent(new CustomEvent<StarterLang>(LANG_EVENT, { detail: next }));
    }
  }, []);

  const copy = useMemo(() => getAppCopy(lang), [lang]);

  const t = useCallback(
    (key: AppCopyKey, fallback?: string) => copy[key] ?? appTranslations["en-IN"][key] ?? fallback ?? key,
    [copy]
  );

  const translateDynamic = useCallback(
    async (text: string, sourceLang: StarterLang = "en-IN"): Promise<string> => {
      const clean = text.trim();
      if (!clean || sourceLang === lang) return clean;
      const cacheKey = `${sourceLang}|${lang}|${clean}`;
      const hit = dynamicCache.current.get(cacheKey);
      if (hit) return hit;

      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: clean, source_lang: sourceLang, target_lang: lang }),
        });
        if (!res.ok) return clean;
        const json = (await res.json()) as { translated_text?: string };
        const result = json.translated_text?.trim() || clean;
        dynamicCache.current.set(cacheKey, result);
        return result;
      } catch {
        return clean;
      }
    },
    [lang]
  );

  const htmlLang = useMemo(() => getLanguageConfig(lang).htmlLang, [lang]);

  const value = useMemo(
    () => ({ lang, setLang, copy, t, htmlLang, translateDynamic }),
    [lang, setLang, copy, t, htmlLang, translateDynamic]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
