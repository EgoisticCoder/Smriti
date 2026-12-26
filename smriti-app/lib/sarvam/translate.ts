import "server-only";
import { chunkForMayura } from "./chunk";
import { getSarvamConfig, requireSarvamKey } from "./config";

/**
 * Translates text using `mayura:v1` (preserving warm colloquial family tone).
 * Enforces `chunkForMayura(text, 900)` to respect Mayura's 1,000-character request ceiling.
 */
export async function translateWithMayura(params: {
  text: string;
  sourceLang: string;
  targetLang: string;
}): Promise<string> {
  const clean = params.text.trim();
  if (!clean) return "";
  if (params.sourceLang.toLowerCase() === params.targetLang.toLowerCase()) {
    return clean;
  }

  const { apiKey, baseUrl } = requireSarvamKey();
  const cfg = getSarvamConfig();

  const chunks = chunkForMayura(clean, 900);
  const translatedParts: string[] = [];

  for (const chunk of chunks) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch(`${baseUrl}/translate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": apiKey,
        },
        body: JSON.stringify({
          input: chunk,
          source_language_code: params.sourceLang,
          target_language_code: params.targetLang,
          model: cfg.translateModel,
          mode: "modern-colloquial",
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        throw new Error(
          `Sarvam Mayura translate failed (HTTP ${res.status}): ${detail.slice(0, 240)}`
        );
      }

      const data = (await res.json()) as { translated_text?: string };
      translatedParts.push((data.translated_text ?? chunk).trim());
    } finally {
      clearTimeout(timeout);
    }
  }

  return translatedParts.join(" ").trim();
}
