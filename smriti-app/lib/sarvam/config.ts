import "server-only";

let warnedMissingKey = false;
let warnedSpeakerMismatch = false;

export function getSarvamConfig() {
  const apiKey = process.env.SARVAM_API_KEY?.trim() ?? "";
  const baseUrl = (process.env.SARVAM_BASE_URL?.trim() || "https://api.sarvam.ai").replace(
    /\/$/,
    ""
  );

  if (!apiKey && !warnedMissingKey) {
    warnedMissingKey = true;
    console.warn(
      "[smriti:sarvam] SARVAM_API_KEY is missing. Voice transcription, captioning, Q&A, translation, and TTS calls will return clear configuration errors until set."
    );
  }

  const ttsModel = process.env.SARVAM_TTS_MODEL?.trim() || "bulbul:v4-flash";

  return {
    apiKey,
    baseUrl,
    dictateModel: process.env.SARVAM_DICTATE_MODEL?.trim() || "dictate-v1-2026-11-05",
    llmModel: process.env.SARVAM_LLM_MODEL?.trim() || "sarvam-105b",
    visionModel: process.env.SARVAM_VISION_MODEL?.trim() || "gemma4",
    translateModel: process.env.SARVAM_TRANSLATE_MODEL?.trim() || "mayura:v1",
    ttsModel,
    prismModel: process.env.SARVAM_PRISM_MODEL?.trim() || "sarvam-prism",
    enablePrismGate: process.env.ENABLE_PRISM_GATE === "true",
    prismThreshold: Number.parseFloat(process.env.PRISM_THRESHOLD || "0.65") || 0.65,
  };
}

export function requireSarvamKey(): { apiKey: string; baseUrl: string } {
  const cfg = getSarvamConfig();
  if (!cfg.apiKey) {
    throw new Error(
      "SARVAM_API_KEY is not configured. Add it to your environment to enable Sarvam AI processing."
    );
  }
  return { apiKey: cfg.apiKey, baseUrl: cfg.baseUrl };
}

const DEFAULT_V4_SPEAKERS: Record<string, string> = {
  "en-IN": "aditi_en_stories",
  "bn-IN": "roopa_bn_conversational",
  "hi-IN": "roopa_hi_companion",
  "gu-IN": "pooja_gu_conversational",
  "kn-IN": "chaitra_kn_narration",
  "ml-IN": "anagha_ml_companion",
  "mr-IN": "mrunal_mr_narration",
  "od-IN": "soumya_or_stories",
  "pa-IN": "harpreet_pa_narration",
  "ta-IN": "meenakshi_ta_narration",
  "te-IN": "sravani_te_companion",
};

export function getTtsSpeakerForLang(lang: string): { model: string; speaker: string } {
  const cfg = getSarvamConfig();
  const normalized = lang.trim();
  const lower = normalized.toLowerCase();

  let envSpeaker: string | undefined;
  if (lower.startsWith("bn")) envSpeaker = process.env.SARVAM_TTS_SPEAKER_BN;
  else if (lower.startsWith("hi")) envSpeaker = process.env.SARVAM_TTS_SPEAKER_HI;
  else if (lower.startsWith("en")) envSpeaker = process.env.SARVAM_TTS_SPEAKER_EN;

  const isV4 = cfg.ttsModel.includes("v4");
  const langKey =
    Object.keys(DEFAULT_V4_SPEAKERS).find((k) => lower.startsWith(k.slice(0, 2))) ?? "en-IN";
  const speaker = (
    envSpeaker?.trim() ||
    (isV4 ? DEFAULT_V4_SPEAKERS[langKey] ?? "aditi_en_stories" : "priya")
  ).trim();

  // Guard against mixing v3 short names (e.g. "priya") with v4-flash persona IDs ("name_lang_style")
  const looksLikePersonaId = speaker.includes("_");
  if (!warnedSpeakerMismatch) {
    if (isV4 && !looksLikePersonaId) {
      warnedSpeakerMismatch = true;
      console.warn(
        `[smriti:sarvam] Speaker "${speaker}" looks like a bulbul:v3 short name while SARVAM_TTS_MODEL="${cfg.ttsModel}". Sarvam returns HTTP 400 if v3/v4 speaker IDs are mixed.`
      );
    } else if (!isV4 && looksLikePersonaId) {
      warnedSpeakerMismatch = true;
      console.warn(
        `[smriti:sarvam] Speaker "${speaker}" looks like a bulbul:v4-flash persona ID while SARVAM_TTS_MODEL="${cfg.ttsModel}". Sarvam returns HTTP 400 if v3/v4 speaker IDs are mixed.`
      );
    }
  }

  return { model: cfg.ttsModel, speaker };
}

export function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Model output did not contain a valid JSON object.");
  }
  return candidate.slice(start, end + 1);
}
