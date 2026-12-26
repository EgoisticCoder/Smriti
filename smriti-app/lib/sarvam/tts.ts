import "server-only";
import { createHash } from "crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSignedReadUrl, uploadPrivateBytes } from "@/lib/storage/media";
import { getTtsSpeakerForLang, requireSarvamKey } from "./config";

const TTS_MAX_CHARS = 2400; // Safe margin beneath Bulbul's 2,500-char REST limit

export interface SynthesizedCacheResult {
  cacheId: string;
  storagePath: string;
  signedUrl: string | null;
  modelId: string;
  speakerId: string;
  cacheHit: boolean;
}

/**
 * Generates or reuses a privately cached Bulbul MP3 tied to one or more `storyIds`.
 * Cache key hashes `(content, lang, model_id, speaker_id)` scoped per `family_id`.
 * Linking in `audio_cache_stories` guarantees deleting a story purges every dependent MP3.
 */
export async function synthesizeAndCacheTts(params: {
  familyId: string;
  text: string;
  lang: string;
  storyIds: string[];
}): Promise<SynthesizedCacheResult> {
  const cleanText = params.text.trim().slice(0, TTS_MAX_CHARS);
  if (!cleanText) {
    throw new Error("Cannot synthesize empty TTS text.");
  }

  const { model, speaker } = getTtsSpeakerForLang(params.lang);
  const contentHash = createHash("sha256")
    .update(`${params.familyId}|${params.lang}|${model}|${speaker}|${cleanText}`)
    .digest("hex");

  const admin = createSupabaseAdminClient();

  // Check existing cache row
  const { data: existing } = await admin
    .from("audio_cache")
    .select("id, storage_path, model_id, speaker_id")
    .eq("family_id", params.familyId)
    .eq("cache_key", contentHash)
    .maybeSingle();

  if (existing) {
    if (params.storyIds.length > 0) {
      await admin
        .from("audio_cache_stories")
        .upsert(
          params.storyIds.map((storyId) => ({
            cache_id: existing.id,
            story_id: storyId,
          })),
          { onConflict: "cache_id,story_id" }
        );
    }

    const signedUrl = await createSignedReadUrl(existing.storage_path, 3600);
    return {
      cacheId: existing.id,
      storagePath: existing.storage_path,
      signedUrl,
      modelId: existing.model_id,
      speakerId: existing.speaker_id,
      cacheHit: true,
    };
  }

  const { apiKey, baseUrl } = requireSarvamKey();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  let mp3Bytes: Uint8Array;
  try {
    const res = await fetch(`${baseUrl}/text-to-speech`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify({
        text: cleanText,
        target_language_code: params.lang,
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
      throw new Error(
        `Sarvam Bulbul TTS failed (HTTP ${res.status}): ${detail.slice(0, 240)}`
      );
    }

    const data = (await res.json()) as { audios?: string[] };
    const b64Combined = (data.audios ?? []).join("");
    if (!b64Combined) {
      throw new Error("Sarvam Bulbul TTS returned no audio segments.");
    }
    mp3Bytes = new Uint8Array(Buffer.from(b64Combined, "base64"));
  } finally {
    clearTimeout(timeout);
  }

  const storagePath = `${params.familyId}/cache/${contentHash}.mp3`;
  await uploadPrivateBytes(storagePath, mp3Bytes, "audio/mpeg");

  const { data: inserted, error: insertError } = await admin
    .from("audio_cache")
    .upsert(
      {
        family_id: params.familyId,
        cache_key: contentHash,
        storage_path: storagePath,
        lang: params.lang,
        model_id: model,
        speaker_id: speaker,
      },
      { onConflict: "family_id,cache_key" }
    )
    .select("id, storage_path, model_id, speaker_id")
    .single();

  if (insertError || !inserted) {
    throw new Error(`Failed to persist audio cache metadata: ${insertError?.message}`);
  }

  if (params.storyIds.length > 0) {
    await admin
      .from("audio_cache_stories")
      .upsert(
        params.storyIds.map((storyId) => ({
          cache_id: inserted.id,
          story_id: storyId,
        })),
        { onConflict: "cache_id,story_id" }
      );
  }

  const signedUrl = await createSignedReadUrl(inserted.storage_path, 3600);
  return {
    cacheId: inserted.id,
    storagePath: inserted.storage_path,
    signedUrl,
    modelId: inserted.model_id,
    speakerId: inserted.speaker_id,
    cacheHit: false,
  };
}
