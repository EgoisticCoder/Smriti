import { z } from "zod";
import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  logAudit,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { verifyStorageObjectExists } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

import { ALL_LANG_CODES } from "@/lib/types";

export const runtime = "nodejs";

const StoryInitSchema = z.object({
  family_id: z.string().uuid(),
  audio_path: z.string().trim().min(5).max(500),
  photo_id: z.string().uuid().nullable().optional(),
  trip_id: z.string().uuid().nullable().optional(),
  duration_ms: z.number().int().min(100).max(195_000).optional(),
  source_lang: z.enum(ALL_LANG_CODES).default("en-IN"),
  speaker_member_id: z.string().uuid().optional(),
  is_ai_audio: z.boolean().default(false),
});

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const body = await request.json().catch(() => null);
    const parsed = StoryInitSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid story details."
      );
    }

    const d = parsed.data;
    const viewer = await requireFamilyRole(user.id, d.family_id, ["admin", "contributor"]);

    if (!d.audio_path.startsWith(`${d.family_id}/`)) {
      throw new HttpError(403, "INVALID_STORAGE_PATH", "Audio path must belong to this family.");
    }

    const exists = await verifyStorageObjectExists(d.audio_path);
    if (!exists) {
      throw new HttpError(
        400,
        "UPLOAD_NOT_FOUND",
        "Audio recording was not found in private storage. Please re-record."
      );
    }

    const admin = createSupabaseAdminClient();

    // Verify optional photo belongs to same family
    if (d.photo_id) {
      const { data: ph } = await admin
        .from("photos")
        .select("id")
        .eq("id", d.photo_id)
        .eq("family_id", d.family_id)
        .maybeSingle();
      if (!ph) {
        throw new HttpError(404, "PHOTO_NOT_FOUND", "Referenced photo does not belong to this family.");
      }
    }

    // Verify optional speaker_member_id belongs to same family (admin can attribute to elder)
    let speakerId = viewer.id;
    if (d.speaker_member_id && d.speaker_member_id !== viewer.id) {
      const { data: sp } = await admin
        .from("family_members")
        .select("id")
        .eq("id", d.speaker_member_id)
        .eq("family_id", d.family_id)
        .maybeSingle();
      if (!sp) {
        throw new HttpError(404, "SPEAKER_NOT_FOUND", "Speaker member not found in this family.");
      }
      speakerId = sp.id;
    }

    const { data: story, error } = await admin
      .from("photo_stories")
      .insert({
        family_id: d.family_id,
        photo_id: d.photo_id ?? null,
        trip_id: d.trip_id ?? null,
        speaker_member_id: speakerId,
        origin: "contributor",
        audio_path: d.audio_path,
        duration_ms: d.duration_ms ?? null,
        source_lang: d.source_lang,
        transcription_status: "pending",
        tags_status: "pending",
        segments_status: "pending",
        is_ai_audio: d.is_ai_audio,
        confirmed_at: null,
      })
      .select("*")
      .single();

    if (error || !story) {
      throw new HttpError(500, "STORY_INSERT_FAILED", error?.message ?? "Failed to create story.");
    }

    await logAudit(d.family_id, user.id, "story_created_draft", "photo_stories", story.id, {
      photo_id: d.photo_id ?? null,
    });

    return NextResponse.json({ story }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
