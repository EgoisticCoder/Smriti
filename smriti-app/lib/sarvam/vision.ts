import "server-only";
import { getSarvamConfig, requireSarvamKey } from "./config";

/**
 * Generates a neutral archival scene caption using Token Factory Gemma 4 (`gemma-4-31b`).
 * Sends image bytes as a base64 data URI (remote private URLs cannot be fetched by Token Factory).
 * Strictly forbids guessing human identities, names, or relationships.
 */
export async function captionPhotoNeutral(params: {
  imageBytes: Uint8Array;
  mimeType: "image/jpeg" | "image/webp" | "image/png";
}): Promise<string> {
  const { apiKey, baseUrl } = requireSarvamKey();
  const cfg = getSarvamConfig();

  const b64 = Buffer.from(params.imageBytes).toString("base64");
  const dataUri = `data:${params.mimeType};base64,${b64}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const res = await fetch(`${baseUrl}/v2/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify({
        model: cfg.visionModel,
        max_tokens: 180,
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              "You write concise, warm, objective archival captions describing only the setting, visible objects, lighting, and general mood of a photograph. NEVER guess people's names, ages, exact identities, blood relationships, or private locations. Keep it to 1-2 short plain sentences.",
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Describe this family photograph neutrally for search and accessibility alt text.",
              },
              {
                type: "image_url",
                image_url: { url: dataUri },
              },
            ],
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Sarvam Vision failed (HTTP ${res.status}): ${detail.slice(0, 240)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const caption = data.choices?.[0]?.message?.content?.trim() ?? "";
    if (!caption) {
      throw new Error("Vision model returned an empty caption.");
    }
    return caption.slice(0, 1200);
  } finally {
    clearTimeout(timeout);
  }
}
