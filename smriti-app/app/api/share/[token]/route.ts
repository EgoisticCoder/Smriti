import { NextResponse } from "next/server";
import {
  createRateLimiter,
  getClientIp,
  hashToken,
  HttpError,
  jsonError,
} from "@/lib/auth/guards";
import { createSignedReadUrlsBatch, resolvePhotoUrl } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ShareCardPayload } from "@/lib/types";

export const runtime = "nodejs";

const burstLimit = createRateLimiter(30, 60_000);

/**
 * Public zero-login single-memory QR postcard listener endpoint.
 * Strictly returns ONLY that single confirmed, non-trashed story and its photo.
 * Returns 410 Gone if the token is missing, revoked, expired, or the story was removed.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const ip = getClientIp(request);
    burstLimit(`share_card:${ip}`);

    const { token } = await context.params;
    if (!token || token.length < 16) {
      throw new HttpError(410, "SHARE_GONE", "This memory postcard link is no longer active.");
    }

    const admin = createSupabaseAdminClient();
    const tokenHash = hashToken(token);

    const { data: tokRow } = await admin
      .from("memory_share_tokens")
      .select("token_hash, family_id, story_id, expires_at, revoked_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (
      !tokRow ||
      tokRow.revoked_at !== null ||
      new Date(tokRow.expires_at).getTime() <= Date.now()
    ) {
      throw new HttpError(410, "SHARE_GONE", "This memory postcard link has expired or been revoked.");
    }

    const { data: story } = await admin
      .from("photo_stories")
      .select(
        "id, family_id, photo_id, speaker_member_id, audio_path, duration_ms, source_lang, transcript_clean, transcript_raw, occasion, fuzzy_date, confirmed_at, trashed_at, is_ai_audio, is_sample"
      )
      .eq("id", tokRow.story_id)
      .eq("family_id", tokRow.family_id)
      .maybeSingle();

    if (!story || !story.confirmed_at || story.trashed_at) {
      throw new HttpError(410, "SHARE_GONE", "This shared memory is no longer available.");
    }

    const [photoRes, speakerRes] = await Promise.all([
      story.photo_id
        ? admin
            .from("photos")
            .select("storage_path, occasion, fuzzy_date, trashed_at")
            .eq("id", story.photo_id)
            .eq("family_id", tokRow.family_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      story.speaker_member_id
        ? admin
            .from("family_members")
            .select("display_name")
            .eq("id", story.speaker_member_id)
            .eq("family_id", tokRow.family_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const photo = photoRes.data && !photoRes.data.trashed_at ? photoRes.data : null;
    const signedMap = await createSignedReadUrlsBatch(
      [story.audio_path, photo?.storage_path ?? null],
      1800
    );

    const isSample = Boolean(story.is_sample || story.is_ai_audio);
    const fullText = (story.transcript_clean || story.transcript_raw || "").trim();
    const quote = fullText.length > 260 ? `${fullText.slice(0, 257).trim()}…` : fullText;

    const payload: ShareCardPayload = {
      story_id: story.id,
      photo_url: photo?.storage_path ? resolvePhotoUrl(photo.storage_path, signedMap.get(photo.storage_path) ?? null) : null,
      audio_url: signedMap.get(story.audio_path) ?? null,
      quote,
      speaker_name: speakerRes.data?.display_name ?? "Family Member",
      fuzzy_date: story.fuzzy_date ?? photo?.fuzzy_date ?? null,
      occasion: story.occasion ?? photo?.occasion ?? null,
      is_sample: isSample,
      voice_label: isSample ? "Sample voice" : "Original voice",
      source_lang: story.source_lang,
      duration_ms: story.duration_ms,
      expires_at: tokRow.expires_at,
    };

    return NextResponse.json(payload);
  } catch (err) {
    return jsonError(err);
  }
}
