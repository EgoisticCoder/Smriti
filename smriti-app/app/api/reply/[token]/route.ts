import { z } from "zod";
import { NextResponse } from "next/server";
import { hashToken, HttpError, jsonError } from "@/lib/auth/guards";
import { buildEstimatedSegments } from "@/lib/sarvam/chunk";
import { dictateAudio } from "@/lib/sarvam/dictate";
import { extractTagsAndSegments } from "@/lib/sarvam/llm";
import {
  createSignedReadUrl,
  downloadPrivateBytes,
  verifyStorageObjectExists,
} from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

import { ALL_LANG_CODES } from "@/lib/types";

export const runtime = "nodejs";

const SubmitReplySchema = z.object({
  audio_path: z.string().trim().min(5).max(500),
  source_lang: z.enum(ALL_LANG_CODES).default("en-IN"),
  duration_ms: z.number().int().min(100).max(30_500).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    if (!token || token.length < 16) {
      throw new HttpError(404, "TOKEN_INVALID", "This reply link is invalid.");
    }

    const tokenHash = hashToken(token);
    const admin = createSupabaseAdminClient();

    const { data: tok } = await admin
      .from("question_reply_tokens")
      .select("token_hash, question_id, family_id, expires_at, consumed_at, upload_attempts")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (!tok) {
      throw new HttpError(404, "TOKEN_NOT_FOUND", "This reply link could not be found.");
    }

    if (tok.consumed_at) {
      throw new HttpError(410, "TOKEN_USED", "This reply link has already been answered. Thank you!");
    }

    if (Date.parse(tok.expires_at) <= Date.now()) {
      throw new HttpError(410, "TOKEN_EXPIRED", "This 48-hour reply link has expired.");
    }

    const { data: question } = await admin
      .from("questions")
      .select("id, question_text, question_audio_path, status, asker_member_id, target_member_id")
      .eq("id", tok.question_id)
      .maybeSingle();

    if (!question || question.status !== "open") {
      throw new HttpError(410, "QUESTION_CLOSED", "This family question has already been answered.");
    }

    const [famRes, askerRes, targetRes, signedAudio] = await Promise.all([
      admin.from("families").select("display_name").eq("id", tok.family_id).single(),
      question.asker_member_id
        ? admin
            .from("family_members")
            .select("display_name")
            .eq("id", question.asker_member_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      question.target_member_id
        ? admin
            .from("family_members")
            .select("display_name")
            .eq("id", question.target_member_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      createSignedReadUrl(question.question_audio_path, 900),
    ]);

    return NextResponse.json({
      question_id: question.id,
      family_name: famRes.data?.display_name ?? "Your Family",
      asker_name: askerRes.data?.display_name ?? "A family member",
      target_name: targetRes.data?.display_name ?? null,
      question_text: question.question_text,
      question_audio_url: signedAudio,
      expires_at: tok.expires_at,
      remaining_upload_attempts: Math.max(0, 3 - tok.upload_attempts),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = SubmitReplySchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid voice reply payload.");
    }

    const tokenHash = hashToken(token);
    const admin = createSupabaseAdminClient();

    // Check upload path matches the token record (prevent arbitrary path injection!)
    const { data: tok } = await admin
      .from("question_reply_tokens")
      .select("family_id, question_id, upload_path, consumed_at, expires_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (!tok) {
      throw new HttpError(404, "TOKEN_NOT_FOUND", "Reply link not found.");
    }
    if (tok.consumed_at || Date.parse(tok.expires_at) <= Date.now()) {
      throw new HttpError(410, "TOKEN_GONE", "This reply link has already been used or expired.");
    }
    if (!tok.upload_path || parsed.data.audio_path !== tok.upload_path) {
      throw new HttpError(
        403,
        "UPLOAD_PATH_MISMATCH",
        "Audio path does not match the authorized upload slot for this reply."
      );
    }

    const exists = await verifyStorageObjectExists(parsed.data.audio_path);
    if (!exists) {
      throw new HttpError(400, "UPLOAD_NOT_FOUND", "Voice recording was not found. Please try again.");
    }

    // Atomic single-use token consumption & story confirmation RPC
    const { data: consumed, error: rpcErr } = await admin.rpc("consume_reply_token", {
      p_token_hash: tokenHash,
      p_audio_path: parsed.data.audio_path,
      p_source_lang: parsed.data.source_lang,
    });

    if (rpcErr) {
      if (
        rpcErr.message.includes("TOKEN_GONE_OR_CONSUMED") ||
        rpcErr.message.includes("QUESTION_ALREADY_ANSWERED")
      ) {
        throw new HttpError(410, "TOKEN_GONE", "This reply link was already used or expired.");
      }
      throw new HttpError(500, "CONSUME_FAILED", rpcErr.message);
    }

    const { story_id: storyId, family_id: familyId } = consumed as {
      story_id: string;
      family_id: string;
    };

    if (parsed.data.duration_ms) {
      await admin
        .from("photo_stories")
        .update({ duration_ms: parsed.data.duration_ms })
        .eq("id", storyId);
    }

    // Credit the answer directly to the intended speaker (e.g. Ma) when set on the question
    if (tok.question_id) {
      const { data: qTarget } = await admin
        .from("questions")
        .select("target_member_id")
        .eq("id", tok.question_id)
        .maybeSingle();
      if (qTarget?.target_member_id) {
        await admin
          .from("photo_stories")
          .update({ speaker_member_id: qTarget.target_member_id })
          .eq("id", storyId);
      }
    }

    await admin.from("notifications").insert({
      family_id: familyId,
      target_role: null,
      kind: "reply_received",
      title: "A family member answered your question!",
      body: "Tap to listen to their newly recorded voice memory.",
      action_url: "/listen",
    });

    // Best-effort post-reply transcription & segmenting (never fails the guest's confirmation!)
    try {
      const audioBytes = await downloadPrivateBytes(parsed.data.audio_path);
      const mime = parsed.data.audio_path.endsWith(".m4a")
        ? "audio/mp4"
        : parsed.data.audio_path.endsWith(".ogg")
          ? "audio/ogg"
          : "audio/webm";
      const dictated = await dictateAudio({
        audioBytes,
        mimeType: mime,
        languageCode: "auto",
      });
      const text = (dictated.text || dictated.transcriptRaw).trim();
      const dur = dictated.durationMs ?? parsed.data.duration_ms ?? 15_000;

      await admin
        .from("photo_stories")
        .update({
          transcript_raw: dictated.transcriptRaw || text,
          transcript_clean: text,
          duration_ms: dur,
          transcription_status: "done",
          transcription_error: dictated.degraded ? `degraded:${dictated.degraded}` : null,
        })
        .eq("id", storyId);

      if (text) {
        try {
          const extracted = await extractTagsAndSegments({ transcript: text, durationMs: dur });
          await admin
            .from("photo_stories")
            .update({
              people: extracted.people,
              occasion: extracted.occasion,
              fuzzy_date: extracted.fuzzy_date,
              tags_status: "done",
              segments_status: "done",
            })
            .eq("id", storyId);

          if (extracted.segments.length > 0) {
            await admin.from("audio_segments").insert(
              extracted.segments.map((s) => ({
                family_id: familyId,
                story_id: storyId,
                ...s,
              }))
            );
          }
        } catch {
          const fallback = buildEstimatedSegments(text, dur);
          if (fallback.length > 0) {
            await admin.from("audio_segments").insert(
              fallback.map((s) => ({
                family_id: familyId,
                story_id: storyId,
                ...s,
              }))
            );
            await admin.from("photo_stories").update({ segments_status: "done" }).eq("id", storyId);
          }
        }
      }
    } catch (err) {
      console.warn("[smriti:guest-reply-transcribe-later]", storyId, err);
    }

    return NextResponse.json({
      saved: true,
      story_id: storyId,
      message: "Thank you! Your voice memory has been safely added for the family.",
    });
  } catch (err) {
    return jsonError(err);
  }
}
