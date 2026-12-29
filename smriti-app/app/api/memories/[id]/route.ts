import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { createSignedReadUrlsBatch, resolvePhotoUrl } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Authenticated single-story fetch for the printable QR Memory Postcard (`/memory/[id]/card`).
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const admin = createSupabaseAdminClient();

    const { data: story } = await admin
      .from("photo_stories")
      .select(
        "id, family_id, photo_id, speaker_member_id, audio_path, duration_ms, source_lang, transcript_clean, transcript_raw, occasion, fuzzy_date, confirmed_at, trashed_at, is_ai_audio, is_sample"
      )
      .eq("id", id)
      .maybeSingle();

    if (!story) {
      throw new HttpError(404, "STORY_NOT_FOUND", "Story not found.");
    }

    const viewer = await requireFamilyRole(user.id, story.family_id, [
      "admin",
      "contributor",
      "listener",
    ]);

    if (story.trashed_at || (!story.confirmed_at && viewer.role === "listener")) {
      throw new HttpError(404, "STORY_NOT_AVAILABLE", "This memory is not available.");
    }

    const [photoRes, speakerRes, famRes] = await Promise.all([
      story.photo_id
        ? admin
            .from("photos")
            .select("storage_path, occasion, fuzzy_date, trashed_at")
            .eq("id", story.photo_id)
            .eq("family_id", story.family_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      story.speaker_member_id
        ? admin
            .from("family_members")
            .select("display_name")
            .eq("id", story.speaker_member_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      admin
        .from("families")
        .select("display_name")
        .eq("id", story.family_id)
        .maybeSingle(),
    ]);

    const photo = photoRes.data && !photoRes.data.trashed_at ? photoRes.data : null;
    const signedMap = await createSignedReadUrlsBatch(
      [story.audio_path, photo?.storage_path ?? null],
      1800
    );

    const isSample = Boolean(story.is_sample || story.is_ai_audio);
    const fullText = (story.transcript_clean || story.transcript_raw || "").trim();
    const quote = fullText.length > 260 ? `${fullText.slice(0, 257).trim()}…` : fullText;

    return NextResponse.json({
      story_id: story.id,
      family_id: story.family_id,
      family_name: famRes.data?.display_name ?? "Family Archive",
      photo_url: photo?.storage_path ? resolvePhotoUrl(photo.storage_path, signedMap.get(photo.storage_path) ?? null) : null,
      audio_url: signedMap.get(story.audio_path) ?? null,
      quote,
      speaker_name: speakerRes.data?.display_name ?? "Family Member",
      fuzzy_date: story.fuzzy_date ?? photo?.fuzzy_date ?? null,
      occasion: story.occasion ?? photo?.occasion ?? null,
      is_sample: isSample,
      voice_label: isSample ? "Sample voice" : "Original voice",
      confirmed: Boolean(story.confirmed_at),
      can_manage_share: viewer.role === "admin" || viewer.role === "contributor",
    });
  } catch (err) {
    return jsonError(err);
  }
}
