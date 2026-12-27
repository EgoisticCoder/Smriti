import { NextResponse } from "next/server";
import {
  enforceQuota,
  getVerifiedUser,
  HttpError,
  jsonError,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { generateFollowUpQuestion } from "@/lib/sarvam/llm";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Generates (and caches on photo_stories.follow_up_question) EXACTLY ONE warm,
 * grounded follow-up question in the story's language so relatives never stare
 * at a blank microphone.
 */
export async function POST(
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
        "id, family_id, photo_id, speaker_member_id, source_lang, transcript_clean, transcript_raw, follow_up_question"
      )
      .eq("id", id)
      .maybeSingle();

    if (!story) {
      throw new HttpError(404, "STORY_NOT_FOUND", "Story not found.");
    }

    await requireFamilyRole(user.id, story.family_id, ["admin", "contributor"]);

    // Return cached question without burning Sarvam credits on reload
    if (story.follow_up_question) {
      return NextResponse.json({
        story_id: story.id,
        photo_id: story.photo_id,
        question: story.follow_up_question,
        cached: true,
      });
    }

    const transcript = (story.transcript_clean || story.transcript_raw || "").trim();
    if (!transcript) {
      throw new HttpError(
        422,
        "EMPTY_TRANSCRIPT",
        "Add or transcribe a short story before asking for a follow-up question."
      );
    }

    await enforceQuota(`family:${story.family_id}`, "follow_up_question", 60);

    let photoCaption: string | null = null;
    if (story.photo_id) {
      const { data: ph } = await admin
        .from("photos")
        .select("scene_caption")
        .eq("id", story.photo_id)
        .eq("family_id", story.family_id)
        .maybeSingle();
      photoCaption = ph?.scene_caption ?? null;
    }

    let speakerName: string | null = null;
    if (story.speaker_member_id) {
      const { data: mem } = await admin
        .from("family_members")
        .select("display_name")
        .eq("id", story.speaker_member_id)
        .maybeSingle();
      speakerName = mem?.display_name ?? null;
    }

    const question = await generateFollowUpQuestion({
      transcript,
      photoCaption,
      lang: story.source_lang || "en-IN",
      speakerName,
    });

    await admin
      .from("photo_stories")
      .update({ follow_up_question: question.slice(0, 320) })
      .eq("id", story.id);

    return NextResponse.json({
      story_id: story.id,
      photo_id: story.photo_id,
      question,
      cached: false,
    });
  } catch (err) {
    return jsonError(err);
  }
}
