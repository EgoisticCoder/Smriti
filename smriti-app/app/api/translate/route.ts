import { z } from "zod";
import { NextResponse } from "next/server";
import { HttpError, jsonError } from "@/lib/auth/guards";
import { translateWithMayura } from "@/lib/sarvam/translate";
import { ALL_LANG_CODES } from "@/lib/types";

export const runtime = "nodejs";

const TranslateSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  source_lang: z.enum(ALL_LANG_CODES).default("en-IN"),
  target_lang: z.enum(ALL_LANG_CODES),
});

const MEM_CACHE = new Map<string, string>();
const MAX_ITEMS = 400;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = TranslateSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid translation request.");
    }

    const { text, source_lang, target_lang } = parsed.data;
    if (source_lang === target_lang) {
      return NextResponse.json({ translated_text: text, cached: true });
    }

    const key = `${source_lang}|${target_lang}|${text}`;
    const hit = MEM_CACHE.get(key);
    if (hit) {
      return NextResponse.json({ translated_text: hit, cached: true });
    }

    const translated = await translateWithMayura({
      text,
      sourceLang: source_lang,
      targetLang: target_lang,
    });

    if (MEM_CACHE.size >= MAX_ITEMS) {
      const oldest = MEM_CACHE.keys().next().value;
      if (oldest) MEM_CACHE.delete(oldest);
    }
    MEM_CACHE.set(key, translated);

    return NextResponse.json({ translated_text: translated, cached: false });
  } catch (err) {
    return jsonError(err);
  }
}
