import { z } from "zod";
import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  logAudit,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { removeStoragePaths } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

import { ALL_LANG_CODES } from "@/lib/types";

export const runtime = "nodejs";

const PatchStorySchema = z.object({
  confirm: z.boolean().optional(),
  transcript_clean: z.string().trim().max(5000).nullable().optional(),
  people: z.array(z.string().trim().min(1).max(60)).max(25).optional(),
  occasion: z.string().trim().max(120).nullable().optional(),
  fuzzy_date: z.string().trim().max(80).nullable().optional(),
  photo_id: z.string().uuid().nullable().optional(),
  trip_id: z.string().uuid().nullable().optional(),
  source_lang: z.enum(ALL_LANG_CODES).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = PatchStorySchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid story update."
      );
    }

    const admin = createSupabaseAdminClient();
    const { data: story } = await admin
      .from("photo_stories")
      .select("id, family_id, photo_id, speaker_member_id")
      .eq("id", id)
      .maybeSingle();

    if (!story) {
      throw new HttpError(404, "STORY_NOT_FOUND", "Story not found.");
    }

    const viewer = await requireFamilyRole(user.id, story.family_id, ["admin", "contributor"]);
    if (viewer.role !== "admin" && story.speaker_member_id !== viewer.id) {
      throw new HttpError(
        403,
        "NOT_STORY_OWNER",
        "You can only edit or confirm your own voice recordings."
      );
    }

    const d = parsed.data;
    const update: Record<string, unknown> = {};
    if (d.transcript_clean !== undefined) update.transcript_clean = d.transcript_clean;
    if (d.people !== undefined) update.people = d.people;
    if (d.occasion !== undefined) update.occasion = d.occasion;
    if (d.fuzzy_date !== undefined) update.fuzzy_date = d.fuzzy_date;
    if (d.trip_id !== undefined) update.trip_id = d.trip_id;
    if (d.source_lang !== undefined) update.source_lang = d.source_lang;

    if (d.photo_id !== undefined) {
      if (d.photo_id !== null) {
        const { data: ph } = await admin
          .from("photos")
          .select("id")
          .eq("id", d.photo_id)
          .eq("family_id", story.family_id)
          .maybeSingle();
        if (!ph) {
          throw new HttpError(404, "PHOTO_NOT_FOUND", "Target photo not found in this family.");
        }
      }
      update.photo_id = d.photo_id;
    }

    if (d.confirm === true) {
      update.confirmed_at = new Date().toISOString();
      update.confirmed_by = user.id;

      // Also confirm the attached photo if still draft
      const targetPhotoId = d.photo_id !== undefined ? d.photo_id : story.photo_id;
      if (targetPhotoId) {
        await admin
          .from("photos")
          .update({ confirmed_at: new Date().toISOString(), confirmed_by: user.id })
          .eq("id", targetPhotoId)
          .is("confirmed_at", null);
      }
    }

    const { data: updated, error } = await admin
      .from("photo_stories")
      .update(update)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      throw new HttpError(500, "STORY_UPDATE_FAILED", error.message);
    }

    await logAudit(
      story.family_id,
      user.id,
      d.confirm ? "story_confirmed" : "story_updated",
      "photo_stories",
      id
    );

    return NextResponse.json({ story: updated });
  } catch (err) {
    return jsonError(err);
  }
}

/**
 * Hard-deletes a story and ALWAYS purges every linked `audio_cache` row & cached MP3
 * referenced through `audio_cache_stories` before removing the source audio object.
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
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
    // Contributors can delete ONLY their own voice recordings; Co-Admins can moderate any story.
    if (viewer.role !== "admin" && story.speaker_member_id !== viewer.id) {
      throw new HttpError(
        403,
        "NOT_STORY_OWNER",
        "You can only delete voice recordings that you added."
      );
    }

    // 1. Find ALL cached TTS entries referencing this story via audio_cache_stories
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

      // Delete cache rows (cascades audio_cache_stories)
      await admin.from("audio_cache").delete().in("id", cacheIds);
    }

    // 2. Remove cached MP3s from private storage
    const failedCacheRemoves = await removeStoragePaths(cachedPaths);

    // 3. Delete any combined summary that relied on this story
    if (story.photo_id) {
      await admin
        .from("combined_story_summaries")
        .delete()
        .eq("photo_id", story.photo_id)
        .contains("source_story_ids", [id]);
    }

    // 4. Delete the story row itself (cascades audio_segments)
    const { error: delErr } = await admin.from("photo_stories").delete().eq("id", id);
    if (delErr) {
      throw new HttpError(500, "STORY_DELETE_FAILED", delErr.message);
    }

    // 5. Remove raw story audio file
    const failedSourceRemoves = await removeStoragePaths(
      story.audio_path ? [story.audio_path] : []
    );

    const allFailedRemoves = [...failedCacheRemoves, ...failedSourceRemoves];
    if (allFailedRemoves.length > 0) {
      console.error("[smriti:delete-story-storage-partial]", id, allFailedRemoves);
    }

    await logAudit(story.family_id, user.id, "story_deleted", "photo_stories", id, {
      purged_cache_rows: cacheIds.length,
      purged_cache_files: cachedPaths.length,
      failed_storage_removals: allFailedRemoves,
    });

    return NextResponse.json({
      deleted: true,
      id,
      purged_cache_count: cacheIds.length,
      failed_storage_removals: allFailedRemoves,
    });
  } catch (err) {
    return jsonError(err);
  }
}
