import type { StarterLang } from "@/lib/types";
import { normalizeLangCode } from "@/lib/languages";

const SCRIPT_RANGES: Array<{ regex: RegExp; lang: StarterLang }> = [
  { regex: /[\u0980-\u09FF]/g, lang: "bn-IN" }, // Bengali
  { regex: /[\u0900-\u097F]/g, lang: "hi-IN" }, // Devanagari (Hindi / Marathi)
  { regex: /[\u0A80-\u0AFF]/g, lang: "gu-IN" }, // Gujarati
  { regex: /[\u0A00-\u0A7F]/g, lang: "pa-IN" }, // Gurmukhi (Punjabi)
  { regex: /[\u0B00-\u0B7F]/g, lang: "od-IN" }, // Odia
  { regex: /[\u0B80-\u0BFF]/g, lang: "ta-IN" }, // Tamil
  { regex: /[\u0C00-\u0C7F]/g, lang: "te-IN" }, // Telugu
  { regex: /[\u0C80-\u0CFF]/g, lang: "kn-IN" }, // Kannada
  { regex: /[\u0D00-\u0D7F]/g, lang: "ml-IN" }, // Malayalam
];

/**
 * Detects an Indic language from Unicode script characters in text.
 * Returns null if the text is predominantly Latin/English/numbers.
 */
export function detectIndicLangFromText(text: string): StarterLang | null {
  let bestLang: StarterLang | null = null;
  let bestCount = 0;

  for (const { regex, lang } of SCRIPT_RANGES) {
    const matches = text.match(regex);
    const count = matches?.length ?? 0;
    if (count > bestCount) {
      bestCount = count;
      bestLang = lang;
    }
  }

  // Require at least 2 Indic characters to avoid triggering on a single symbol
  return bestCount >= 2 ? bestLang : null;
}

/**
 * Resolves the language to reply and synthesize TTS in:
 * - For voice queries: prioritize what Sarvam Dictate detected from the user's speech
 *   (or Indic script in the transcript), so speaking Hindi on an English UI replies in Hindi!
 * - For typed queries: if user typed in an Indic script, reply in that script's language;
 *   otherwise keep the UI language.
 */
export function resolveReplyLanguage(params: {
  uiLang: StarterLang;
  queryText: string;
  isAudio: boolean;
  dictatedLang?: string | null;
}): StarterLang {
  const scriptLang = detectIndicLangFromText(params.queryText);
  if (scriptLang) {
    // Distinguish Marathi vs Hindi when UI is already Marathi and script is Devanagari
    if (scriptLang === "hi-IN" && params.uiLang === "mr-IN") return "mr-IN";
    return scriptLang;
  }

  if (params.isAudio && params.dictatedLang) {
    const clean = params.dictatedLang.trim();
    if (clean && clean.toLowerCase() !== "unknown" && clean.toLowerCase() !== "auto") {
      return normalizeLangCode(clean);
    }
  }

  return params.uiLang;
}
