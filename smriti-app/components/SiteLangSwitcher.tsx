"use client";

import { Globe } from "lucide-react";
import { getLanguageConfig, STARTER_LANGUAGES } from "@/lib/languages";
import { useLanguage } from "./LanguageProvider";
import { useToast } from "./ToastProvider";
import type { StarterLang } from "@/lib/types";

interface SiteLangSwitcherProps {
  tone?: "hero" | "editorial" | "compact" | "sage" | "sapphire" | "espresso";
  className?: string;
}

/**
 * Compact short-code global language switcher (EN, BN, HI, GU, KN, ML, MR, OR, PA, TA, TE).
 * Trigger shows only the clean 2-letter code so it fits comfortably on every dashboard & mobile bar,
 * while the dropdown lists full native + English names.
 */
export function SiteLangSwitcher({
  tone = "editorial",
  className = "",
}: SiteLangSwitcherProps) {
  const { lang, setLang } = useLanguage();
  const { showToast } = useToast();
  const activeCfg = getLanguageConfig(lang);

  const surfaceClass =
    tone === "hero"
      ? "border-white/25 bg-[#1B1E4B]/90 text-[#FAF7F2]"
      : tone === "sapphire"
        ? "border-sky-300/35 bg-[#132044] text-white"
        : tone === "sage"
          ? "border-[#244237]/30 bg-white text-[#182840]"
          : tone === "espresso"
            ? "border-[#E6BF70]/30 bg-[#25211C] text-[#F5F1E9]"
            : "border-[#151624]/18 bg-white/95 text-[#151624] hover:border-[#C94B1A]";

  const iconClass =
    tone === "hero" || tone === "espresso"
      ? "text-[#E6BF70]"
      : tone === "sapphire"
        ? "text-[#7DD3FC]"
        : tone === "sage"
          ? "text-[#244237]"
          : "text-[#C94B1A]";

  return (
    <label
      className={`relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-xs font-bold tracking-wide transition focus-within:ring-2 focus-within:ring-[#C94B1A] ${surfaceClass} ${className}`}
      title={`${activeCfg.nativeName} · ${activeCfg.englishName}`}
    >
      <Globe className={`pointer-events-none h-3.5 w-3.5 shrink-0 ${iconClass}`} aria-hidden="true" />
      <span className="pointer-events-none select-none font-mono text-[11px] font-bold">
        {activeCfg.shortLabel}
      </span>
      <span className="pointer-events-none text-[9px] opacity-75" aria-hidden="true">
        ▾
      </span>
      <select
        aria-label="Global language and voice"
        value={lang}
        onChange={(e) => {
          const next = e.target.value as StarterLang;
          setLang(next);
          const meta = STARTER_LANGUAGES.find((item) => item.code === next);
          if (meta) {
            showToast(`${meta.shortLabel} · ${meta.nativeName}`, {
              tone: "info",
              body: `${meta.englishName} text and voice active.`,
            });
          }
        }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {STARTER_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} className="bg-white text-[#151624]">
            {l.shortLabel} — {l.nativeName} ({l.englishName})
          </option>
        ))}
      </select>
    </label>
  );
}
