import "server-only";
import { getSarvamConfig, requireSarvamKey } from "./config";

export const DICTATE_MAX_BYTES = 10_000_000;
export const DICTATE_MAX_DURATION_MS = 30_000;

export interface DictateSegment {
  start_ms: number;
  end_ms: number;
  text: string;
}

export interface DictateResult {
  text: string;
  transcriptRaw: string;
  detectedLang: string;
  degraded: string | null;
  exactSegments: DictateSegment[];
  durationMs: number | null;
}

/**
 * Calls Sarvam Dictate v2 (`POST /v2/dictate`).
 * Important gotchas enforced:
 * - multipart/form-data with NO empty string or unknown fields (Sarvam returns 400).
 * - Hard cap: 30s & 10,000,000 bytes.
 * - Always inspects `degraded` (when non-null, `text` falls back to raw `transcript`).
 */
export async function dictateAudio(params: {
  audioBytes: Uint8Array;
  mimeType: string;
  filename?: string;
  languageCode?: string;
  vocabulary?: string[];
  contextHint?: string;
}): Promise<DictateResult> {
  if (params.audioBytes.byteLength === 0) {
    throw new Error("Audio buffer is empty.");
  }
  if (params.audioBytes.byteLength > DICTATE_MAX_BYTES) {
    throw new Error(
      `Audio exceeds Dictate's 10,000,000-byte ceiling (${params.audioBytes.byteLength} bytes).`
    );
  }

  const { apiKey, baseUrl } = requireSarvamKey();
  const cfg = getSarvamConfig();

  const cleanMime = params.mimeType.split(";")[0]?.trim() || "audio/webm";
  const filename =
    params.filename ||
    (cleanMime.includes("mp4")
      ? "clip.m4a"
      : cleanMime.includes("mpeg")
        ? "clip.mp3"
        : cleanMime.includes("wav")
          ? "clip.wav"
          : cleanMime.includes("ogg")
            ? "clip.ogg"
            : "clip.webm");

  const form = new FormData();
  const blobPart = new Blob([params.audioBytes as unknown as BlobPart], {
    type: cleanMime,
  });
  form.append("file", blobPart, filename);

  // Only append non-empty option parts so Dictate never returns HTTP 400
  if (cfg.dictateModel) {
    form.append("model", cfg.dictateModel);
  }
  const lang = params.languageCode?.trim();
  if (lang && lang !== "auto") {
    form.append("language_code", lang);
  } else {
    form.append("language_code", "auto");
  }

  if (params.vocabulary && params.vocabulary.length > 0) {
    const cleanVocab = params.vocabulary
      .map((v) => v.trim())
      .filter(Boolean)
      .slice(0, 50)
      .map((word) => ({ word }));
    if (cleanVocab.length > 0) {
      form.append("vocabulary", JSON.stringify(cleanVocab));
    }
  }

  if (params.contextHint && params.contextHint.trim().length > 0) {
    form.append(
      "context",
      JSON.stringify({ text: params.contextHint.trim().slice(0, 400) })
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const res = await fetch(`${baseUrl}/v2/dictate`, {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
      },
      body: form,
      signal: controller.signal,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(
        `Sarvam Dictate failed (HTTP ${res.status}): ${detail.slice(0, 240)}`
      );
    }

    const data = (await res.json()) as {
      text?: string;
      transcript?: string;
      language_code?: string;
      degraded?: string | null;
      segments?: Array<{ start?: number; end?: number; text?: string }>;
      usage?: { audio_duration_s?: number };
    };

    const rawTranscript = (data.transcript ?? data.text ?? "").trim();
    const degraded = typeof data.degraded === "string" && data.degraded.length > 0
      ? data.degraded
      : null;

    // When `degraded` is non-null, Sarvam falls back `text` to the raw transcript
    const finishedText = degraded ? rawTranscript : (data.text ?? rawTranscript).trim();
    const exactSegments: DictateSegment[] = Array.isArray(data.segments)
      ? data.segments
          .filter(
            (s) =>
              typeof s.start === "number" &&
              typeof s.end === "number" &&
              typeof s.text === "string" &&
              s.text.trim().length > 0
          )
          .map((s) => ({
            start_ms: Math.max(0, Math.round(s.start! * 1000)),
            end_ms: Math.max(Math.round(s.start! * 1000), Math.round(s.end! * 1000)),
            text: s.text!.trim(),
          }))
      : [];

    return {
      text: finishedText,
      transcriptRaw: rawTranscript,
      detectedLang: data.language_code?.trim() || "en-IN",
      degraded,
      exactSegments,
      durationMs:
        typeof data.usage?.audio_duration_s === "number"
          ? Math.round(data.usage.audio_duration_s * 1000)
          : null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Placeholder helper referencing Sarvam's async batch endpoint (`POST /v2/dictate/jobs`)
 * for recordings longer than 30 seconds in a future release.
 * Never returns fake data — throws explicitly if invoked.
 */
export async function dictateLongJobStub(_jobParams: {
  storageSignedUrl: string;
  languageCode?: string;
}): Promise<never> {
  void _jobParams;
  throw new Error(
    "Recordings over 30 seconds require Sarvam async batch API (POST /v2/dictate/jobs), which is not enabled in this 30s-capped release."
  );
}
