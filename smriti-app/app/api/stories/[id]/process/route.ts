import { NextResponse } from "next/server";
import {
  enforceQuota,
  getVerifiedUser,
  HttpError,
  jsonError,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { buildEstimatedSegments } from "@/lib/sarvam/chunk";
import { dictateAudio } from "@/lib/sarvam/dictate";
import { extractTagsAndSegments } from "@/lib/sarvam/llm";
import { captionPhotoNeutral } from "@/lib/sarvam/vision";
import { downloadPrivateBytes } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { PhotoRow, PhotoStoryRow } from "@/lib/types";

export const runtime = "nodejs";

const STALE_LOCK_MS = 5 * 60 * 1000;

function audioMimeFromPath(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".m4a") || lower.endsWith(".mp4")) return "audio/mp4";
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".ogg")) return "audio/ogg";
  if (lower.endsWith(".wav")) return "audio/wav";
  return "audio/webm";
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const admin = createSupabaseAdminClient();

    const { data: storyRaw, error: sErr } = await admin
      .from("photo_stories")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (sErr || !storyRaw) {
      throw new HttpError(404, "STORY_NOT_FOUND", "Story not found.");
    }

    const story = storyRaw as PhotoStoryRow;
    await requireFamilyRole(user.id, story.family_id, ["admin", "contributor"]);
    await enforceQuota(`family:${story.family_id}`, "story_process", 100);

    // 5-minute stale lock reclaim so crashed jobs can resume cleanly without double-running live ones
    const now = Date.now();
    if (story.processing_started_at) {
      const started = Date.parse(story.processing_started_at);
      if (!Number.isNaN(started) && now - started < STALE_LOCK_MS) {
        throw new HttpError(
          409,
          "ALREADY_PROCESSING",
          "This story is currently processing. Please wait a moment."
        );
      }
    }

    await admin
      .from("photo_stories")
      .update({ processing_started_at: new Date(now).toISOString() })
      .eq("id", id);

    let transcriptRaw = story.transcript_raw;
    let transcriptClean = story.transcript_clean;
    let sourceLang = story.source_lang;
    let durationMs = story.duration_ms ?? 15_000;
    let transcriptionStatus = story.transcription_status;
    let transcriptionError: string | null = null;
    let exactSegments: Array<{ start_ms: number; end_ms: number; text: string }> = [];

    // Fetch family names for Dictate vocabulary hints
    const { data: famMembers } = await admin
      .from("family_members")
      .select("display_name")
      .eq("family_id", story.family_id);
    const vocabHints = (famMembers ?? []).map((m) => m.display_name).filter(Boolean);

    // Step 1: Dictate v2 transcription (SKIPPED if already done!)
    if (transcriptionStatus !== "done") {
      try {
        const audioBytes = await downloadPrivateBytes(story.audio_path);
        const result = await dictateAudio({
          audioBytes,
          mimeType: audioMimeFromPath(story.audio_path),
          languageCode: "auto",
          vocabulary: vocabHints,
          contextHint: "Short oral family memory recording in an Indian language (English, Bengali, Hindi, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, or Telugu).",
        });

        transcriptRaw = result.transcriptRaw || result.text;
        transcriptClean = result.text || result.transcriptRaw;
        if (result.detectedLang && /^[a-z]{2}-IN$/i.test(result.detectedLang)) {
          sourceLang = `${result.detectedLang.slice(0, 2).toLowerCase()}-IN`;
        }
        if (result.durationMs) {
          durationMs = result.durationMs;
        }
        exactSegments = result.exactSegments;
        transcriptionStatus = "done";
        transcriptionError = result.degraded ? `degraded:${result.degraded}` : null;

        await admin
          .from("photo_stories")
          .update({
            transcript_raw: transcriptRaw,
            transcript_clean: transcriptClean,
            source_lang: sourceLang,
            duration_ms: durationMs,
            transcription_status: "done",
            transcription_error: transcriptionError,
          })
          .eq("id", id);
      } catch (err) {
        transcriptionStatus = "failed";
        transcriptionError = err instanceof Error ? err.message : "Transcription failed.";
        await admin
          .from("photo_stories")
          .update({
            transcription_status: "failed",
            transcription_error: transcriptionError,
          })
          .eq("id", id);
      }
    }

    // Step 2: Gemma 4 neutral scene caption on attached photo (SKIPPED if already done!)
    let photoCaption: string | null = null;
    let photoCaptionStatus: string | null = null;
    if (story.photo_id) {
      const { data: photoRaw } = await admin
        .from("photos")
        .select("*")
        .eq("id", story.photo_id)
        .maybeSingle();

      const photo = photoRaw as PhotoRow | null;
      if (photo) {
        photoCaption = photo.scene_caption;
        photoCaptionStatus = photo.caption_status;
        if (photo.caption_status !== "done") {
          try {
            const imgBytes = await downloadPrivateBytes(photo.storage_path);
            const mime = photo.storage_path.toLowerCase().endsWith(".webp")
              ? "image/webp"
              : "image/jpeg";
            photoCaption = await captionPhotoNeutral({ imageBytes: imgBytes, mimeType: mime });
            photoCaptionStatus = "done";
            await admin
              .from("photos")
              .update({
                scene_caption: photoCaption,
                caption_status: "done",
                caption_error: null,
              })
              .eq("id", photo.id);
          } catch (err) {
            photoCaptionStatus = "failed";
            await admin
              .from("photos")
              .update({
                caption_status: "failed",
                caption_error: err instanceof Error ? err.message : "Caption failed.",
              })
              .eq("id", photo.id);
          }
        }
      }
    }

    // Step 3: Sarvam 105B tags + timestamped audio_segments (SKIPPED if already done!)
    let tagsStatus = story.tags_status;
    let segmentsStatus = story.segments_status;
    let tagsError: string | null = null;
    const textForExtraction = (transcriptClean || transcriptRaw || "").trim();

    if (textForExtraction && (tagsStatus !== "done" || segmentsStatus !== "done")) {
      try {
        const extracted = await extractTagsAndSegments({
          transcript: textForExtraction,
          durationMs,
          photoCaption,
        });

        await admin
          .from("photo_stories")
          .update({
            people: extracted.people,
            occasion: extracted.occasion ?? story.occasion,
            fuzzy_date: extracted.fuzzy_date ?? story.fuzzy_date,
            tags_status: "done",
            tags_error: null,
          })
          .eq("id", id);

        tagsStatus = "done";

        // Build audio_segments: prefer exact STT timestamps if Dictate provided them
        await admin.from("audio_segments").delete().eq("story_id", id);

        const segRows: Array<{
          family_id: string;
          story_id: string;
          start_ms: number;
          end_ms: number;
          text_snippet: string;
          summary_tag: string;
          keywords: string[];
          timestamp_source: "exact" | "estimated";
        }> =
          exactSegments.length > 0
            ? exactSegments.map((seg, idx) => ({
                family_id: story.family_id,
                story_id: id,
                start_ms: seg.start_ms,
                end_ms: seg.end_ms,
                text_snippet: seg.text.slice(0, 1400),
                summary_tag:
                  extracted.segments[idx]?.summary_tag ??
                  seg.text.split(/\s+/).slice(0, 4).join(" "),
                keywords: extracted.segments[idx]?.keywords ?? [],
                timestamp_source: "exact" as const,
              }))
            : extracted.segments.length > 0
              ? extracted.segments.map((s) => ({
                  family_id: story.family_id,
                  story_id: id,
                  ...s,
                }))
              : buildEstimatedSegments(textForExtraction, durationMs).map((s) => ({
                  family_id: story.family_id,
                  story_id: id,
                  ...s,
                }));

        if (segRows.length > 0) {
          await admin.from("audio_segments").insert(segRows);
        }

        await admin
          .from("photo_stories")
          .update({ segments_status: "done" })
          .eq("id", id);
        segmentsStatus = "done";
      } catch (err) {
        tagsStatus = "failed";
        tagsError = err instanceof Error ? err.message : "Tagging failed.";
        await admin
          .from("photo_stories")
          .update({
            tags_status: "failed",
            tags_error: tagsError,
          })
          .eq("id", id);

        // Still save deterministic proportional segments so Jump-In Recall degrades gracefully
        if (segmentsStatus !== "done") {
          const fallback = buildEstimatedSegments(textForExtraction, durationMs);
          if (fallback.length > 0) {
            await admin.from("audio_segments").delete().eq("story_id", id);
            await admin.from("audio_segments").insert(
              fallback.map((s) => ({
                family_id: story.family_id,
                story_id: id,
                ...s,
              }))
            );
            await admin.from("photo_stories").update({ segments_status: "done" }).eq("id", id);
            segmentsStatus = "done";
          }
        }
      }
    }

    // Release processing lock
    const { data: finalStory } = await admin
      .from("photo_stories")
      .update({ processing_started_at: null })
      .eq("id", id)
      .select("*")
      .single();

    const { data: segments } = await admin
      .from("audio_segments")
      .select("*")
      .eq("story_id", id)
      .order("start_ms", { ascending: true });

    return NextResponse.json({
      story: finalStory,
      segments: segments ?? [],
      steps: {
        transcription: transcriptionStatus,
        transcription_error: transcriptionError,
        photo_caption: photoCaptionStatus,
        tags: tagsStatus,
        tags_error: tagsError,
        segments: segmentsStatus,
      },
    });
  } catch (err) {
    // Best-effort unlock if something crashed unexpectedly
    try {
      const { id } = await context.params;
      const admin = createSupabaseAdminClient();
      await admin.from("photo_stories").update({ processing_started_at: null }).eq("id", id);
    } catch {
      // ignore
    }
    return jsonError(err);
  }
}
