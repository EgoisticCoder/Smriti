import { NextResponse } from "next/server";
import {
  enforceQuota,
  getVerifiedUser,
  HttpError,
  jsonError,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { dictateAudio } from "@/lib/sarvam/dictate";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const CHUNK_MAX_BYTES = 4_000_000;

/**
 * Transcribes a single <= 30s audio chunk (part of a longer story split into 28s clips).
 * Called in parallel by the Add Studio client so recordings up to 3+ minutes transcribe
 * fast via Sarvam Dictate without hitting Vercel's 4.5 MB body ceiling or Dictate's 30s cap.
 */
export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const form = await request.formData();

    const familyId = form.get("family_id");
    const chunkIndexRaw = form.get("chunk_index");
    const offsetMsRaw = form.get("offset_ms");
    const audioFile = form.get("audio");

    if (typeof familyId !== "string" || !familyId) {
      throw new HttpError(400, "MISSING_FAMILY_ID", "family_id is required.");
    }
    if (!(audioFile instanceof File)) {
      throw new HttpError(400, "MISSING_AUDIO", "Audio chunk is required.");
    }
    if (audioFile.size > CHUNK_MAX_BYTES) {
      throw new HttpError(413, "CHUNK_TOO_LARGE", "Each audio chunk must be under 4 MB.");
    }

    await requireFamilyRole(user.id, familyId, ["admin", "contributor"]);
    await enforceQuota(`family:${familyId}`, "transcribe_chunk", 200);

    const chunkIndex = Math.max(0, Number.parseInt(String(chunkIndexRaw ?? "0"), 10) || 0);
    const offsetMs = Math.max(0, Number.parseInt(String(offsetMsRaw ?? "0"), 10) || 0);

    const admin = createSupabaseAdminClient();
    const { data: famMembers } = await admin
      .from("family_members")
      .select("display_name")
      .eq("family_id", familyId);
    const vocabHints = (famMembers ?? []).map((m) => m.display_name).filter(Boolean);

    const audioBytes = new Uint8Array(await audioFile.arrayBuffer());
    const result = await dictateAudio({
      audioBytes,
      mimeType: audioFile.type || "audio/wav",
      filename: `chunk-${chunkIndex}.wav`,
      languageCode: "auto",
      vocabulary: vocabHints,
      contextHint:
        "Segment of an oral family memory recording in an Indian language.",
    });

    const offsetSegments = result.exactSegments.map((seg) => ({
      start_ms: offsetMs + seg.start_ms,
      end_ms: offsetMs + seg.end_ms,
      text: seg.text,
    }));

    return NextResponse.json({
      chunk_index: chunkIndex,
      offset_ms: offsetMs,
      text: (result.text || result.transcriptRaw).trim(),
      transcript_raw: result.transcriptRaw.trim(),
      detected_lang: result.detectedLang,
      degraded: result.degraded,
      duration_ms: result.durationMs,
      segments: offsetSegments,
    });
  } catch (err) {
    return jsonError(err);
  }
}
