"use client";

import { Globe } from "lucide-react";
import { STARTER_LANGUAGES } from "@/lib/languages";
import { useSiteLang } from "@/lib/i18n/useSiteLang";
import type { StarterLang } from "@/lib/types";

interface SiteLangSwitcherProps {
  tone?: "hero" | "editorial" | "compact";
  className?: string;
}

export function SiteLangSwitcher({
  tone = "editorial",
  className = "",
}: SiteLangSwitcherProps) {
  const { lang, setLang } = useSiteLang();
  const isHero = tone === "hero";
  const isCompact = tone === "compact";

  return (
    <label
      className={`relative inline-flex shrink-0 items-center ${className}`}
      title="Change website language"
    >
      <Globe
        className={`pointer-events-none absolute left-2.5 h-3.5 w-3.5 ${
          isHero ? "text-[#E6BF70]" : "text-[#C94B1A]"
        }`}
        aria-hidden="true"
      />
      <select
        aria-label="Website language"
        value={lang}
        onChange={(e) => setLang(e.target.value as StarterLang)}
        className={`cursor-pointer appearance-none rounded-full border py-1.5 pl-8 pr-6 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#C94B1A] ${
          isHero
            ? "border-white/25 bg-[#1B1E4B] text-[#FAF7F2]"
            : "border-[#151624]/18 bg-white text-[#151624] hover:border-[#C94B1A]"
        } ${isCompact ? "max-w-[104px]" : "max-w-[132px]"}`}
      >
        {STARTER_LANGUAGES.map((l) => (
          <option
            key={l.code}
            value={l.code}
            className="bg-white text-[#151624]"
          >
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
