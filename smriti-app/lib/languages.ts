import type { StarterLang } from "./types";

export interface LanguageConfig {
  code: string;
  shortLabel: string;
  nativeName: string;
  englishName: string;
  enabled: boolean;
  isStarter: boolean;
  ttsSpeakerEnvKey?: string;
  defaultV4SpeakerHint: string;
  defaultV3SpeakerHint: string;
  htmlLang: string;
  ui: {
    askButton: string;
    listening: string;
    stopListening: string;
    thinking: string;
    todaysMemory: string;
    callLabel: string;
    askFamily: string;
    originalVoice: string;
    translatedVoice: string;
    noMatch: string;
    holdHint: string;
    tapHint: string;
    playStory: string;
    stopAudio: string;
    jumpCue: string;
  };
}

/**
 * Centralized language configuration for Sarvam AI pipelines.
 * Starter languages (en-IN, bn-IN, hi-IN) are enabled out of the box.
 * Additional Sarvam-supported Indian languages are declared disabled so each
 * can be turned on individually after end-to-end QA.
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
    ui: {
      askButton: "ASK",
      listening: "Listening… speak naturally",
      stopListening: "Tap to stop",
      thinking: "Looking through family memories…",
      todaysMemory: "Today's Memory",
      callLabel: "Call",
      askFamily: "Not sure? Ask the Family",
      originalVoice: "Original voice",
      translatedVoice: "Translated summary",
      noMatch:
        "I couldn't find a confirmed memory about that yet. Would you like to ask the family?",
      holdHint: "Hold button or Spacebar to speak",
      tapHint: "Tap to start speaking, tap again to finish",
      playStory: "Play memory",
      stopAudio: "Stop",
      jumpCue: "Jumped to moment",
    },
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
    ui: {
      askButton: "জিজ্ঞেস করুন",
      listening: "শুনছি… মন খুলে বলুন",
      stopListening: "থামাতে ট্যাপ করুন",
      thinking: "পরিবারের স্মৃতি খুঁজছি…",
      todaysMemory: "আজকের স্মৃতি",
      callLabel: "কল করুন",
      askFamily: "নিশ্চিত না? পরিবারকে জিজ্ঞেস করুন",
      originalVoice: "আসল কণ্ঠস্বর",
      translatedVoice: "অনূদিত সারসংক্ষেপ",
      noMatch:
        "এই বিষয়ে নিশ্চিত কোনো স্মৃতি এখনো পাওয়া যায়নি। পরিবারকে জিজ্ঞেস করবেন?",
      holdHint: "কথা বলতে বোতাম বা Spacebar চেপে ধরুন",
      tapHint: "শুরু করতে ট্যাপ করুন, শেষ হলে আবার ট্যাপ করুন",
      playStory: "স্মৃতি শুনুন",
      stopAudio: "থামান",
      jumpCue: "ঠিক সেই মুহূর্তে নিয়ে যাওয়া হলো",
    },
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
    ui: {
      askButton: "पूछिए",
      listening: "सुन रहे हैं… आराम से बोलिए",
      stopListening: "रोकने के लिए टैप करें",
      thinking: "परिवार की यादें ढूँढ रहे हैं…",
      todaysMemory: "आज की याद",
      callLabel: "कॉल करें",
      askFamily: "पक्का नहीं? परिवार से पूछें",
      originalVoice: "असली आवाज़",
      translatedVoice: "अनुवादित सारांश",
      noMatch:
        "इस बारे में अभी कोई पक्की याद नहीं मिली। क्या आप परिवार से पूछना चाहेंगे?",
      holdHint: "बोलने के लिए बटन या Spacebar दबाए रखें",
      tapHint: "शुरू करने के लिए टैप करें, फिर रोकने के लिए टैप करें",
      playStory: "याद सुनें",
      stopAudio: "रोकें",
      jumpCue: "सीधे उस पल पर पहुँचे",
    },
  },
  // Additional Sarvam-supported languages (enable individually after QA)
  {
    code: "gu-IN",
    shortLabel: "GU",
    nativeName: "ગુજરાતી",
    englishName: "Gujarati",
    enabled: false,
    isStarter: false,
    defaultV4SpeakerHint: "aparna_hi_customer",
    defaultV3SpeakerHint: "priya",
    htmlLang: "gu-IN",
    ui: {
      askButton: "ASK",
      listening: "Listening…",
      stopListening: "Stop",
      thinking: "Searching…",
      todaysMemory: "Today's Memory",
      callLabel: "Call",
      askFamily: "Ask the Family",
      originalVoice: "Original voice",
      translatedVoice: "Translated summary",
      noMatch: "No confirmed memory found yet.",
      holdHint: "Hold to speak",
      tapHint: "Tap to toggle",
      playStory: "Play",
      stopAudio: "Stop",
      jumpCue: "Jumped to moment",
    },
  },
  {
    code: "kn-IN",
    shortLabel: "KN",
    nativeName: "ಕನ್ನಡ",
    englishName: "Kannada",
    enabled: false,
    isStarter: false,
    defaultV4SpeakerHint: "aparna_hi_customer",
    defaultV3SpeakerHint: "priya",
    htmlLang: "kn-IN",
    ui: {
      askButton: "ASK",
      listening: "Listening…",
      stopListening: "Stop",
      thinking: "Searching…",
      todaysMemory: "Today's Memory",
      callLabel: "Call",
      askFamily: "Ask the Family",
      originalVoice: "Original voice",
      translatedVoice: "Translated summary",
      noMatch: "No confirmed memory found yet.",
      holdHint: "Hold to speak",
      tapHint: "Tap to toggle",
      playStory: "Play",
      stopAudio: "Stop",
      jumpCue: "Jumped to moment",
    },
  },
  {
    code: "ml-IN",
    shortLabel: "ML",
    nativeName: "മലയാളം",
    englishName: "Malayalam",
    enabled: false,
    isStarter: false,
    defaultV4SpeakerHint: "aparna_hi_customer",
    defaultV3SpeakerHint: "priya",
    htmlLang: "ml-IN",
    ui: {
      askButton: "ASK",
      listening: "Listening…",
      stopListening: "Stop",
      thinking: "Searching…",
      todaysMemory: "Today's Memory",
      callLabel: "Call",
      askFamily: "Ask the Family",
      originalVoice: "Original voice",
      translatedVoice: "Translated summary",
      noMatch: "No confirmed memory found yet.",
      holdHint: "Hold to speak",
      tapHint: "Tap to toggle",
      playStory: "Play",
      stopAudio: "Stop",
      jumpCue: "Jumped to moment",
    },
  },
  {
    code: "mr-IN",
    shortLabel: "MR",
    nativeName: "मराठी",
    englishName: "Marathi",
    enabled: false,
    isStarter: false,
    defaultV4SpeakerHint: "aparna_hi_customer",
    defaultV3SpeakerHint: "priya",
    htmlLang: "mr-IN",
    ui: {
      askButton: "ASK",
      listening: "Listening…",
      stopListening: "Stop",
      thinking: "Searching…",
      todaysMemory: "Today's Memory",
      callLabel: "Call",
      askFamily: "Ask the Family",
      originalVoice: "Original voice",
      translatedVoice: "Translated summary",
      noMatch: "No confirmed memory found yet.",
      holdHint: "Hold to speak",
      tapHint: "Tap to toggle",
      playStory: "Play",
      stopAudio: "Stop",
      jumpCue: "Jumped to moment",
    },
  },
  {
    code: "od-IN",
    shortLabel: "OD",
    nativeName: "ଓଡ଼ିଆ",
    englishName: "Odia",
    enabled: false,
    isStarter: false,
    defaultV4SpeakerHint: "aparna_hi_customer",
    defaultV3SpeakerHint: "priya",
    htmlLang: "or-IN",
    ui: {
      askButton: "ASK",
      listening: "Listening…",
      stopListening: "Stop",
      thinking: "Searching…",
      todaysMemory: "Today's Memory",
      callLabel: "Call",
      askFamily: "Ask the Family",
      originalVoice: "Original voice",
      translatedVoice: "Translated summary",
      noMatch: "No confirmed memory found yet.",
      holdHint: "Hold to speak",
      tapHint: "Tap to toggle",
      playStory: "Play",
      stopAudio: "Stop",
      jumpCue: "Jumped to moment",
    },
  },
  {
    code: "pa-IN",
    shortLabel: "PA",
    nativeName: "ਪੰਜਾਬੀ",
    englishName: "Punjabi",
    enabled: false,
    isStarter: false,
    defaultV4SpeakerHint: "aparna_hi_customer",
    defaultV3SpeakerHint: "priya",
    htmlLang: "pa-IN",
    ui: {
      askButton: "ASK",
      listening: "Listening…",
      stopListening: "Stop",
      thinking: "Searching…",
      todaysMemory: "Today's Memory",
      callLabel: "Call",
      askFamily: "Ask the Family",
      originalVoice: "Original voice",
      translatedVoice: "Translated summary",
      noMatch: "No confirmed memory found yet.",
      holdHint: "Hold to speak",
      tapHint: "Tap to toggle",
      playStory: "Play",
      stopAudio: "Stop",
      jumpCue: "Jumped to moment",
    },
  },
  {
    code: "ta-IN",
    shortLabel: "TA",
    nativeName: "தமிழ்",
    englishName: "Tamil",
    enabled: false,
    isStarter: false,
    defaultV4SpeakerHint: "aparna_hi_customer",
    defaultV3SpeakerHint: "priya",
    htmlLang: "ta-IN",
    ui: {
      askButton: "ASK",
      listening: "Listening…",
      stopListening: "Stop",
      thinking: "Searching…",
      todaysMemory: "Today's Memory",
      callLabel: "Call",
      askFamily: "Ask the Family",
      originalVoice: "Original voice",
      translatedVoice: "Translated summary",
      noMatch: "No confirmed memory found yet.",
      holdHint: "Hold to speak",
      tapHint: "Tap to toggle",
      playStory: "Play",
      stopAudio: "Stop",
      jumpCue: "Jumped to moment",
    },
  },
  {
    code: "te-IN",
    shortLabel: "TE",
    nativeName: "తెలుగు",
    englishName: "Telugu",
    enabled: false,
    isStarter: false,
    defaultV4SpeakerHint: "aparna_hi_customer",
    defaultV3SpeakerHint: "priya",
    htmlLang: "te-IN",
    ui: {
      askButton: "ASK",
      listening: "Listening…",
      stopListening: "Stop",
      thinking: "Searching…",
      todaysMemory: "Today's Memory",
      callLabel: "Call",
      askFamily: "Ask the Family",
      originalVoice: "Original voice",
      translatedVoice: "Translated summary",
      noMatch: "No confirmed memory found yet.",
      holdHint: "Hold to speak",
      tapHint: "Tap to toggle",
      playStory: "Play",
      stopAudio: "Stop",
      jumpCue: "Jumped to moment",
    },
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
  if (lower.startsWith("bn")) return "bn-IN";
  if (lower.startsWith("hi")) return "hi-IN";
  return "en-IN";
}

export function isSameLanguage(a: string | null | undefined, b: string | null | undefined): boolean {
  return normalizeLangCode(a) === normalizeLangCode(b);
}
