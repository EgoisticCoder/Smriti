import { randomUUID } from "crypto";
import { z } from "zod";
import { NextResponse } from "next/server";
import { hashToken, HttpError, jsonError } from "@/lib/auth/guards";
import { createSignedUploadUrl } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const UploadUrlSchema = z.object({
  extension: z.enum(["webm", "m4a", "mp4", "mp3", "ogg", "wav"]).default("webm"),
  mime_type: z.string().trim().min(3).max(60).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = UploadUrlSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", "Unsupported audio extension.");
    }

    const tokenHash = hashToken(token);
    const admin = createSupabaseAdminClient();

    const { data: tok } = await admin
      .from("question_reply_tokens")
      .select("token_hash, family_id, expires_at, consumed_at, upload_attempts")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (!tok) {
      throw new HttpError(404, "TOKEN_NOT_FOUND", "Reply link not found.");
    }
    if (tok.consumed_at) {
      throw new HttpError(410, "TOKEN_USED", "This reply link has already been used.");
    }
    if (Date.parse(tok.expires_at) <= Date.now()) {
      throw new HttpError(410, "TOKEN_EXPIRED", "This reply link has expired.");
    }
    if (tok.upload_attempts >= 3) {
      throw new HttpError(
        429,
        "UPLOAD_ATTEMPTS_EXCEEDED",
        "Maximum upload attempts (3) reached for this link."
      );
    }

    const uploadPath = `${tok.family_id}/reply/${randomUUID()}.${parsed.data.extension}`;

    // Increment upload_attempts conditionally to enforce < 3 atomically
    const { data: updated, error: updErr } = await admin
      .from("question_reply_tokens")
      .update({
        upload_attempts: tok.upload_attempts + 1,
        upload_path: uploadPath,
      })
      .eq("token_hash", tokenHash)
      .is("consumed_at", null)
      .lt("upload_attempts", 3)
      .select("upload_attempts")
      .maybeSingle();

    if (updErr || !updated) {
      throw new HttpError(410, "TOKEN_UNAVAILABLE", "Could not allocate upload slot for this link.");
    }

    const signed = await createSignedUploadUrl(uploadPath);
    return NextResponse.json({
      signed_url: signed.signedUrl,
      token: signed.token,
      storage_path: signed.path,
      attempt: updated.upload_attempts,
      max_attempts: 3,
    });
  } catch (err) {
    return jsonError(err);
  }
}
