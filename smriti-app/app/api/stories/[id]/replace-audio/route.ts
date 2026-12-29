import { z } from "zod";
import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  logAudit,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { removeStoragePaths, verifyStorageObjectExists } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ALL_LANG_CODES } from "@/lib/types";

export const runtime = "nodejs";

const ReplaceAudioSchema = z.object({
  audio_path: z.string().trim().min(5).max(500),
  duration_ms: z.number().int().min(100).max(195_000).optional(),
  source_lang: z.enum(ALL_LANG_CODES).default("en-IN"),
});

/**
 * Replaces the audio clip of an existing voice story.
 * STRICT OWNERSHIP RULE ("Nobody gets overwritten"):
 * ONLY the member who originally spoke/added that story (`story.speaker_member_id === viewer.id`)
 * may replace its audio recording — not even another contributor or admin can overwrite someone else's voice!
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = ReplaceAudioSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid replacement audio payload."
      );
    }

    const admin = createSupabaseAdminClient();
    const { data: story } = await admin
      .from("photo_stories")
      .select("id, family_id, audio_path, photo_id, speaker_member_id")
      .eq("id", id)
      .maybeSingle();

    if (!story) {
      throw new HttpError(404, "STORY_NOT_FOUND", "Story not found.");
    }

    const viewer = await requireFamilyRole(user.id, story.family_id, ["admin", "contributor"]);
    if (story.speaker_member_id !== viewer.id) {
      throw new HttpError(
        403,
        "NOT_STORY_OWNER",
        "Only the member who recorded this voice story can replace it."
      );
    }

    const d = parsed.data;
    if (!d.audio_path.startsWith(`${story.family_id}/`)) {
      throw new HttpError(403, "INVALID_STORAGE_PATH", "Audio path must belong to this family.");
    }

    const exists = await verifyStorageObjectExists(d.audio_path);
    if (!exists) {
      throw new HttpError(400, "UPLOAD_NOT_FOUND", "Replacement recording was not found in storage.");
    }

    // Purge any stale cached TTS translations derived from the previous clip
    const { data: cacheLinks } = await admin
      .from("audio_cache_stories")
      .select("cache_id")
      .eq("story_id", id);
    const cacheIds = Array.from(new Set((cacheLinks ?? []).map((l) => l.cache_id)));
    const cachedPaths: string[] = [];
    if (cacheIds.length > 0) {
      const { data: cacheRows } = await admin
        .from("audio_cache")
        .select("id, storage_path")
        .in("id", cacheIds)
        .eq("family_id", story.family_id);
      for (const row of cacheRows ?? []) {
        if (row.storage_path) cachedPaths.push(row.storage_path);
      }
      await admin.from("audio_cache").delete().in("id", cacheIds);
    }

    // Remove stale combined summary so it reflects the new voice once re-combined
    if (story.photo_id) {
      await admin
        .from("combined_story_summaries")
        .delete()
        .eq("photo_id", story.photo_id)
        .contains("source_story_ids", [id]);
    }

    const oldPath = story.audio_path;
    const { data: updated, error } = await admin
      .from("photo_stories")
      .update({
        audio_path: d.audio_path,
        duration_ms: d.duration_ms ?? null,
        source_lang: d.source_lang,
        transcript_raw: null,
        transcript_clean: null,
        transcription_status: "pending",
        transcription_error: null,
        tags_status: "pending",
        tags_error: null,
        segments_status: "pending",
        processing_started_at: null,
        is_ai_audio: false,
        is_sample: false,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error || !updated) {
      throw new HttpError(500, "REPLACE_AUDIO_FAILED", error?.message ?? "Failed to replace voice.");
    }

    // Remove old audio and stale TTS cache files cleanly
    await removeStoragePaths([...cachedPaths, ...(oldPath && oldPath !== d.audio_path ? [oldPath] : [])]);

    await logAudit(story.family_id, user.id, "story_audio_replaced", "photo_stories", id, {
      purged_cache_count: cacheIds.length,
    });

    return NextResponse.json({ story: updated, purged_cache_count: cacheIds.length });
  } catch (err) {
    return jsonError(err);
  }
}
