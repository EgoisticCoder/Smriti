"use client";

import { Globe } from "lucide-react";
import { STARTER_LANGUAGES } from "@/lib/languages";
import { useLanguage } from "./LanguageProvider";
import { useToast } from "./ToastProvider";
import type { StarterLang } from "@/lib/types";

interface SiteLangSwitcherProps {
  tone?: "hero" | "editorial" | "compact";
  className?: string;
}

export function SiteLangSwitcher({
  tone = "editorial",
  className = "",
}: SiteLangSwitcherProps) {
  const { lang, setLang } = useLanguage();
  const { showToast } = useToast();
  const isHero = tone === "hero";
  const isCompact = tone === "compact";

  return (
    <label
      className={`relative inline-flex shrink-0 items-center ${className}`}
      title="Change language across the entire site and voice"
    >
      <Globe
        className={`pointer-events-none absolute left-2.5 h-3.5 w-3.5 ${
          isHero ? "text-[#E6BF70]" : "text-[#C94B1A]"
        }`}
        aria-hidden="true"
      />
      <select
        aria-label="Global language and voice"
        value={lang}
        onChange={(e) => {
          const next = e.target.value as StarterLang;
          setLang(next);
          const meta = STARTER_LANGUAGES.find((item) => item.code === next);
          if (meta) {
            showToast(`${meta.nativeName} · ${meta.englishName}`, {
              tone: "info",
              body: "Text and voice switched across Smriti.",
            });
          }
        }}
        className={`cursor-pointer appearance-none rounded-full border py-1.5 pl-8 pr-6 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#C94B1A] ${
          isHero
            ? "border-white/25 bg-[#1B1E4B]/90 text-[#FAF7F2]"
            : "border-[#151624]/15 bg-white/90 text-[#151624] hover:border-[#C94B1A]"
        } ${isCompact ? "max-w-[92px]" : "max-w-[136px]"}`}
      >
        {STARTER_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} className="bg-white text-[#151624]">
            {l.nativeName}
          </option>
        ))}
      </select>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-2.5 text-[9px] ${
          isHero ? "text-[#FAF7F2]/75" : "text-[#4E4B5C]"
        }`}
      >
        ▾
      </span>
    </label>
  );
}
