import translationsJson from "./i18n/translations.json";
import { ALL_LANG_CODES, type StarterLang } from "./types";

export interface LanguageUiStrings {
  askButton: string;
  listening: string;
  stopListening: string;
  thinking: string;
  todaysMemory: string;
  callLabel: string;
  askFamily: string;
  originalVoice: string;
  translatedVoice: string;
  aiSummaryVoice: string;
  aiDemoVoice: string;
  noMatch: string;
  holdHint: string;
  tapHint: string;
  playStory: string;
  stopAudio: string;
  jumpCue: string;
  dashboard: string;
  calendar: string;
  trips: string;
  people: string;
  addStory: string;
  settings: string;
  listenMode: string;
  notifications: string;
  helpCallAdmin: string;
}

export interface LanguageConfig {
  code: StarterLang;
  shortLabel: string;
  nativeName: string;
  englishName: string;
  enabled: boolean;
  isStarter: boolean;
  ttsSpeakerEnvKey?: string;
  defaultV4SpeakerHint: string;
  defaultV3SpeakerHint: string;
  htmlLang: string;
  ui: LanguageUiStrings;
}

type TranslationBundle = Record<
  string,
  {
    askButton?: string;
    listening?: string;
    stopListening?: string;
    thinking?: string;
    todaysMemory?: string;
    callLabel?: string;
    askFamily?: string;
    realFamilyVoice?: string;
    aiTranslatedVoice?: string;
    aiSummaryVoice?: string;
    aiDemoVoice?: string;
    noMatch?: string;
    holdHint?: string;
    tapHint?: string;
    playStory?: string;
    stopAudio?: string;
    jumpCue?: string;
    dashboard?: string;
    calendar?: string;
    trips?: string;
    people?: string;
    addStory?: string;
    settings?: string;
    listenMode?: string;
    notifications?: string;
    helpCallAdmin?: string;
  }
>;

const BUNDLE = translationsJson as TranslationBundle;

const EN_FALLBACK = BUNDLE["en-IN"] ?? {};

function buildUi(code: StarterLang): LanguageUiStrings {
  const t = BUNDLE[code] ?? {};
  return {
    askButton: t.askButton || EN_FALLBACK.askButton || "ASK",
    listening: t.listening || EN_FALLBACK.listening || "Listening… speak naturally",
    stopListening: t.stopListening || EN_FALLBACK.stopListening || "Tap to stop",
    thinking: t.thinking || EN_FALLBACK.thinking || "Looking through family memories…",
    todaysMemory: t.todaysMemory || EN_FALLBACK.todaysMemory || "Today's Memory",
    callLabel: t.callLabel || EN_FALLBACK.callLabel || "Call",
    askFamily: t.askFamily || EN_FALLBACK.askFamily || "Not sure? Ask the Family",
    originalVoice: t.realFamilyVoice || EN_FALLBACK.realFamilyVoice || "Real family voice",
    translatedVoice:
      t.aiTranslatedVoice || EN_FALLBACK.aiTranslatedVoice || "AI voice (translated)",
    aiSummaryVoice: t.aiSummaryVoice || EN_FALLBACK.aiSummaryVoice || "AI voice summary",
    aiDemoVoice: t.aiDemoVoice || EN_FALLBACK.aiDemoVoice || "AI sample voice",
    noMatch:
      t.noMatch ||
      EN_FALLBACK.noMatch ||
      "I couldn't find a confirmed memory about that yet. Would you like to ask your family?",
    holdHint: t.holdHint || EN_FALLBACK.holdHint || "Hold button or Spacebar to speak",
    tapHint:
      t.tapHint || EN_FALLBACK.tapHint || "Tap to start speaking, tap again to finish",
    playStory: t.playStory || EN_FALLBACK.playStory || "Play memory",
    stopAudio: t.stopAudio || EN_FALLBACK.stopAudio || "Stop",
    jumpCue: t.jumpCue || EN_FALLBACK.jumpCue || "Jumped right to that moment",
    dashboard: t.dashboard || "Dashboard",
    calendar: t.calendar || "Calendar",
    trips: t.trips || "Trips",
    people: t.people || "People",
    addStory: t.addStory || "Add Story",
    settings: t.settings || "Settings",
    listenMode: t.listenMode || "Listen Mode",
    notifications: t.notifications || "Notifications",
    helpCallAdmin: t.helpCallAdmin || "Need help? Call",
  };
}

/**
 * ALL 11 Sarvam AI languages enabled out of the box with Mayura-translated UI strings
 * and verified native Bulbul v4-flash storytelling/companion voices!
 */
export const SUPPORTED_LANGUAGES: readonly LanguageConfig[] = [
  {
    code: "en-IN",
    shortLabel: "EN",
    nativeName: "English",
    englishName: "English (India)",
    enabled: true,
    isStarter: true,
    ttsSpeakerEnvKey: "SARVAM_TTS_SPEAKER_EN",
    defaultV4SpeakerHint: "aditi_en_stories",
    defaultV3SpeakerHint: "priya",
    htmlLang: "en-IN",
    ui: buildUi("en-IN"),
  },
  {
    code: "bn-IN",
    shortLabel: "BN",
    nativeName: "বাংলা",
    englishName: "Bengali",
    enabled: true,
    isStarter: true,
    ttsSpeakerEnvKey: "SARVAM_TTS_SPEAKER_BN",
    defaultV4SpeakerHint: "roopa_bn_conversational",
    defaultV3SpeakerHint: "priya",
    htmlLang: "bn-IN",
    ui: buildUi("bn-IN"),
  },
  {
    code: "hi-IN",
    shortLabel: "HI",
    nativeName: "हिन्दी",
    englishName: "Hindi",
    enabled: true,
    isStarter: true,
    ttsSpeakerEnvKey: "SARVAM_TTS_SPEAKER_HI",
    defaultV4SpeakerHint: "roopa_hi_companion",
    defaultV3SpeakerHint: "priya",
    htmlLang: "hi-IN",
    ui: buildUi("hi-IN"),
  },
  {
    code: "gu-IN",
    shortLabel: "GU",
    nativeName: "ગુજરાતી",
    englishName: "Gujarati",
    enabled: true,
    isStarter: false,
    defaultV4SpeakerHint: "pooja_gu_conversational",
    defaultV3SpeakerHint: "priya",
    htmlLang: "gu-IN",
    ui: buildUi("gu-IN"),
  },
  {
    code: "kn-IN",
    shortLabel: "KN",
    nativeName: "ಕನ್ನಡ",
    englishName: "Kannada",
    enabled: true,
    isStarter: false,
    defaultV4SpeakerHint: "chaitra_kn_narration",
    defaultV3SpeakerHint: "priya",
    htmlLang: "kn-IN",
    ui: buildUi("kn-IN"),
  },
  {
    code: "ml-IN",
    shortLabel: "ML",
    nativeName: "മലയാളം",
    englishName: "Malayalam",
    enabled: true,
    isStarter: false,
    defaultV4SpeakerHint: "anagha_ml_companion",
    defaultV3SpeakerHint: "priya",
    htmlLang: "ml-IN",
    ui: buildUi("ml-IN"),
  },
  {
    code: "mr-IN",
    shortLabel: "MR",
    nativeName: "मराठी",
    englishName: "Marathi",
    enabled: true,
    isStarter: false,
    defaultV4SpeakerHint: "mrunal_mr_narration",
    defaultV3SpeakerHint: "priya",
    htmlLang: "mr-IN",
    ui: buildUi("mr-IN"),
  },
  {
    code: "od-IN",
    shortLabel: "OR",
    nativeName: "ଓଡ଼ିଆ",
    englishName: "Odia",
    enabled: true,
    isStarter: false,
    defaultV4SpeakerHint: "soumya_or_stories",
    defaultV3SpeakerHint: "priya",
    htmlLang: "or-IN",
    ui: buildUi("od-IN"),
  },
  {
    code: "pa-IN",
    shortLabel: "PA",
    nativeName: "ਪੰਜਾਬੀ",
    englishName: "Punjabi",
    enabled: true,
    isStarter: false,
    defaultV4SpeakerHint: "harpreet_pa_narration",
    defaultV3SpeakerHint: "priya",
    htmlLang: "pa-IN",
    ui: buildUi("pa-IN"),
  },
  {
    code: "ta-IN",
    shortLabel: "TA",
    nativeName: "தமிழ்",
    englishName: "Tamil",
    enabled: true,
    isStarter: false,
    defaultV4SpeakerHint: "meenakshi_ta_narration",
    defaultV3SpeakerHint: "priya",
    htmlLang: "ta-IN",
    ui: buildUi("ta-IN"),
  },
  {
    code: "te-IN",
    shortLabel: "TE",
    nativeName: "తెలుగు",
    englishName: "Telugu",
    enabled: true,
    isStarter: false,
    defaultV4SpeakerHint: "sravani_te_companion",
    defaultV3SpeakerHint: "priya",
    htmlLang: "te-IN",
    ui: buildUi("te-IN"),
  },
];

export const STARTER_LANGUAGES = SUPPORTED_LANGUAGES.filter((l) => l.enabled);

export function getLanguageConfig(code: string | null | undefined): LanguageConfig {
  const normalized = normalizeLangCode(code);
  return (
    SUPPORTED_LANGUAGES.find((l) => l.code === normalized) ?? SUPPORTED_LANGUAGES[0]!
  );
}

export function normalizeLangCode(code: string | null | undefined): StarterLang {
  if (!code) return "en-IN";
  const lower = code.trim().toLowerCase();
  if (lower.startsWith("or")) return "od-IN";
  for (const valid of ALL_LANG_CODES) {
    if (lower.startsWith(valid.slice(0, 2))) return valid;
  }
  return "en-IN";
}

export function isSameLanguage(a: string | null | undefined, b: string | null | undefined): boolean {
  return normalizeLangCode(a) === normalizeLangCode(b);
}
