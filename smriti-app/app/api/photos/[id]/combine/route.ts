import { NextResponse } from "next/server";
import {
  enforceQuota,
  getVerifiedUser,
  HttpError,
  jsonError,
  logAudit,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { synthesizeCombinedStory } from "@/lib/sarvam/llm";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id: photoId } = await context.params;
    const admin = createSupabaseAdminClient();

    const { data: photo } = await admin
      .from("photos")
      .select("id, family_id, occasion, scene_caption")
      .eq("id", photoId)
      .is("trashed_at", null)
      .maybeSingle();

    if (!photo) {
      throw new HttpError(404, "PHOTO_NOT_FOUND", "Photo not found.");
    }

    await requireFamilyRole(user.id, photo.family_id, ["admin", "contributor"]);
    await enforceQuota(`family:${photo.family_id}`, "combine_stories", 30);

    const { data: stories, error: sErr } = await admin
      .from("photo_stories")
      .select("id, speaker_member_id, transcript_clean, transcript_raw")
      .eq("photo_id", photoId)
      .eq("family_id", photo.family_id)
      .not("confirmed_at", "is", null)
      .is("trashed_at", null)
      .order("created_at", { ascending: true });

    if (sErr) {
      throw new HttpError(500, "STORIES_FETCH_FAILED", sErr.message);
    }

    const withTranscript = (stories ?? []).filter((s) =>
      Boolean((s.transcript_clean || s.transcript_raw || "").trim())
    );

    if (withTranscript.length < 2) {
      throw new HttpError(
        400,
        "NEED_MULTIPLE_STORIES",
        "Attach and confirm at least 2 voice stories with transcripts before weaving a combined story."
      );
    }

    const memberIds = Array.from(
      new Set(withTranscript.map((s) => s.speaker_member_id).filter(Boolean) as string[])
    );
    const nameMap = new Map<string, string>();
    if (memberIds.length > 0) {
      const { data: members } = await admin
        .from("family_members")
        .select("id, display_name")
        .in("id", memberIds);
      for (const m of members ?? []) {
        nameMap.set(m.id, m.display_name);
      }
    }

    const entries = withTranscript.map((s) => ({
      speaker_name: (s.speaker_member_id && nameMap.get(s.speaker_member_id)) || "A family member",
      transcript: (s.transcript_clean || s.transcript_raw || "").trim(),
    }));

    const combinedText = await synthesizeCombinedStory({
      contextTitle: photo.occasion || photo.scene_caption || "Family photo",
      entries,
    });

    const sourceIds = withTranscript.map((s) => s.id);
    const { data: existing } = await admin
      .from("combined_story_summaries")
      .select("id")
      .eq("photo_id", photoId)
      .maybeSingle();

    const payload = {
      family_id: photo.family_id,
      photo_id: photoId,
      combined_text: combinedText,
      source_story_ids: sourceIds,
      updated_at: new Date().toISOString(),
    };

    const query = existing
      ? admin.from("combined_story_summaries").update(payload).eq("id", existing.id)
      : admin.from("combined_story_summaries").insert(payload);

    const { data: saved, error: saveErr } = await query.select("*").single();
    if (saveErr || !saved) {
      throw new HttpError(500, "COMBINED_SAVE_FAILED", saveErr?.message ?? "Save failed.");
    }

    await logAudit(photo.family_id, user.id, "combined_story_generated", "photos", photoId, {
      story_count: sourceIds.length,
    });

    return NextResponse.json({ summary: saved });
  } catch (err) {
    return jsonError(err);
  }
}
