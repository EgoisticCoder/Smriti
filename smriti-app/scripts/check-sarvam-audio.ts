/**
 * Lightweight pronunciation smoke test for Sarvam Bulbul v4 Flash on Indian proper nouns.
 * Writes test MP3 files to `scripts/audio-check/` (gitignored — never committed).
 *
 * Usage:
 *   node --env-file=.env.local --import tsx scripts/check-sarvam-audio.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const API_KEY = process.env.SARVAM_API_KEY?.trim() ?? "";
const BASE_URL = (process.env.SARVAM_BASE_URL?.trim() || "https://api.sarvam.ai").replace(/\/$/, "");
const MODEL = process.env.SARVAM_TTS_MODEL?.trim() || "bulbul:v4-flash";

if (!API_KEY) {
  console.error("SARVAM_API_KEY is missing. Load .env.local first.");
  process.exit(1);
}

const TESTS = [
  {
    name: "en-howrah",
    lang: "en-IN",
    speaker: process.env.SARVAM_TTS_SPEAKER_EN?.trim() || "aditi_en_stories",
    text: "We boarded the Howrah Express after sunset on our Puri Trip, right after Durga Puja.",
  },
  {
    name: "bn-howrah",
    lang: "bn-IN",
    speaker: process.env.SARVAM_TTS_SPEAKER_BN?.trim() || "roopa_bn_conversational",
    text: "দুর্গাপুজোর পরে পুরী ট্রিপে আমরা হাওড়া এক্সপ্রেসে উঠেছিলাম।",
  },
  {
    name: "hi-howrah",
    lang: "hi-IN",
    speaker: process.env.SARVAM_TTS_SPEAKER_HI?.trim() || "roopa_hi_companion",
    text: "दुर्गा पूजा के बाद पुरी ट्रिप के लिए हम हावड़ा एक्सप्रेस में बैठे थे।",
  },
];

async function main() {
  const outDir = resolve("scripts/audio-check");
  mkdirSync(outDir, { recursive: true });

  for (const t of TESTS) {
    const res = await fetch(`${BASE_URL}/text-to-speech`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": API_KEY,
      },
      body: JSON.stringify({
        text: t.text,
        target_language_code: t.lang,
        model: MODEL,
        speaker: t.speaker,
        pace: 1,
        speech_sample_rate: 24000,
        output_audio_codec: "mp3",
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`${t.name} failed HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = (await res.json()) as { audios?: string[] };
    const b64 = (data.audios ?? []).join("");
    if (!b64) throw new Error(`${t.name} returned empty audio`);
    const bytes = Buffer.from(b64, "base64");
    const outPath = resolve(outDir, `${t.name}.mp3`);
    writeFileSync(outPath, bytes);
    console.log(`SAVED: ${outPath} (${bytes.byteLength} bytes, speaker=${t.speaker})`);
  }

  console.log("\nDone! Listen to scripts/audio-check/*.mp3 by ear to verify 'Howrah Express', 'Durga Puja', and 'Puri Trip'.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
