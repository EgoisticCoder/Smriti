"use client";

import { useLanguage, getAppCopy, type AppCopyKey, type AppCopy } from "@/components/LanguageProvider";
import { setStoredLang } from "@/lib/client/session";
import { getLanguageConfig } from "@/lib/languages";
import type { StarterLang } from "@/lib/types";

export type LandingCopyKey = AppCopyKey;
export type LandingCopy = AppCopy;

const LANG_EVENT = "smriti:lang-change";

export function getLandingCopy(lang: StarterLang): LandingCopy {
  return getAppCopy(lang);
}

export function broadcastSiteLang(lang: StarterLang) {
  setStoredLang(lang);
  if (typeof window !== "undefined") {
    document.documentElement.lang = getLanguageConfig(lang).htmlLang;
    window.dispatchEvent(new CustomEvent<StarterLang>(LANG_EVENT, { detail: lang }));
  }
}

export function useSiteLang(): {
  lang: StarterLang;
  setLang: (next: StarterLang) => void;
  t: LandingCopy;
} {
  const { lang, setLang, copy } = useLanguage();
  return { lang, setLang, t: copy };
}
