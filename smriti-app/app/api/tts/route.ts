import { z } from "zod";
import { NextResponse } from "next/server";
import { HttpError, jsonError } from "@/lib/auth/guards";
import { getTtsSpeakerForLang, requireSarvamKey } from "@/lib/sarvam/config";
import { ALL_LANG_CODES } from "@/lib/types";

export const runtime = "nodejs";

const TtsReqSchema = z.object({
  text: z.string().trim().min(1).max(320),
  lang: z.enum(ALL_LANG_CODES).default("en-IN"),
});

// Lightweight in-memory LRU cache to protect Sarvam credits for repeated voice prompts
const MEM_CACHE = new Map<string, string>();
const MAX_CACHE_ITEMS = 120;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = TtsReqSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid TTS request.");
    }

    const { model, speaker } = getTtsSpeakerForLang(parsed.data.lang);
    const key = `${parsed.data.lang}|${model}|${speaker}|${parsed.data.text}`;
    const cached = MEM_CACHE.get(key);
    if (cached) {
      return NextResponse.json({ audio_base64: cached, mime: "audio/mpeg", cached: true });
    }

    const { apiKey, baseUrl } = requireSarvamKey();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 16_000);
    try {
      const res = await fetch(`${baseUrl}/text-to-speech`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": apiKey,
        },
        body: JSON.stringify({
          text: parsed.data.text,
          target_language_code: parsed.data.lang,
          model,
          speaker,
          pace: 1,
          speech_sample_rate: 24000,
          output_audio_codec: "mp3",
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        throw new HttpError(502, "TTS_FAILED", `TTS failed: ${detail.slice(0, 120)}`);
      }
      const data = (await res.json()) as { audios?: string[] };
      const b64 = (data.audios ?? []).join("");
      if (!b64) {
        throw new HttpError(502, "TTS_EMPTY", "Empty audio returned.");
      }

      if (MEM_CACHE.size >= MAX_CACHE_ITEMS) {
        const firstKey = MEM_CACHE.keys().next().value;
        if (firstKey) MEM_CACHE.delete(firstKey);
      }
      MEM_CACHE.set(key, b64);

      return NextResponse.json({ audio_base64: b64, mime: "audio/mpeg", cached: false });
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    return jsonError(err);
  }
}
