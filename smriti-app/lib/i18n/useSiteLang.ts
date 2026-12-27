"use client";

import { useEffect, useState } from "react";
import { getStoredLang, setStoredLang } from "@/lib/client/session";
import type { StarterLang } from "@/lib/types";
import landingTranslations from "./landingTranslations.json";

export type LandingCopyKey = keyof (typeof landingTranslations)["en-IN"];
export type LandingCopy = Record<LandingCopyKey, string>;

const LANG_EVENT = "smriti:lang-change";

export function getLandingCopy(lang: StarterLang): LandingCopy {
  const dict = landingTranslations as Record<string, Partial<LandingCopy>>;
  return {
    ...landingTranslations["en-IN"],
    ...(dict[lang] ?? {}),
  };
}

export function broadcastSiteLang(lang: StarterLang) {
  setStoredLang(lang);
  if (typeof window !== "undefined") {
    document.documentElement.lang = lang.slice(0, 2);
    window.dispatchEvent(new CustomEvent<StarterLang>(LANG_EVENT, { detail: lang }));
  }
}

export function useSiteLang(): {
  lang: StarterLang;
  setLang: (next: StarterLang) => void;
  t: LandingCopy;
} {
  const [lang, setLangState] = useState<StarterLang>("en-IN");

  useEffect(() => {
    const initial = getStoredLang();
    setLangState(initial);
    document.documentElement.lang = initial.slice(0, 2);

    const onChange = (ev: Event) => {
      const next = (ev as CustomEvent<StarterLang>).detail;
      if (next) setLangState(next);
    };
    window.addEventListener(LANG_EVENT, onChange);
    return () => window.removeEventListener(LANG_EVENT, onChange);
  }, []);

  const setLang = (next: StarterLang) => {
    setLangState(next);
    broadcastSiteLang(next);
  };

  return { lang, setLang, t: getLandingCopy(lang) };
}
