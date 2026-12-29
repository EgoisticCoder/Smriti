import { NextResponse } from "next/server";
import {
  enforceQuota,
  generateReplyToken,
  getVerifiedUser,
  hashToken,
  HttpError,
  jsonError,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { getPublicSiteUrl } from "@/lib/config/siteUrl";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Mints (or rotates) a fresh 48-hour single-use /reply/[token] link for any open family question.
 * Lets judges and families tap "Answer as Ma" straight from the Questions Inbox on the same phone
 * or share the link via WhatsApp without needing Ma to log in!
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const admin = createSupabaseAdminClient();

    const { data: question, error } = await admin
      .from("questions")
      .select("id, family_id, question_text, target_member_id, status")
      .eq("id", id)
      .maybeSingle();

    if (error || !question) {
      throw new HttpError(404, "QUESTION_NOT_FOUND", "Question not found.");
    }

    await requireFamilyRole(user.id, question.family_id, ["admin", "contributor", "listener"]);
    await enforceQuota(`family:${question.family_id}`, "create_reply_link", 60);

    const { data: fam } = await admin
      .from("families")
      .select("is_sandbox")
      .eq("id", question.family_id)
      .maybeSingle();
    const isSandbox = Boolean(fam?.is_sandbox);

    if (question.status !== "open") {
      throw new HttpError(410, "QUESTION_ALREADY_ANSWERED", "This question has already been answered.");
    }

    let targetName: string | null = null;
    if (question.target_member_id) {
      const { data: target } = await admin
        .from("family_members")
        .select("display_name")
        .eq("id", question.target_member_id)
        .maybeSingle();
      targetName = target?.display_name ?? null;
    }

    // Rotate any prior token for this question (unique constraint on question_id)
    await admin.from("question_reply_tokens").delete().eq("question_id", question.id);

    const rawToken = generateReplyToken();
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

    const { error: tokErr } = await admin.from("question_reply_tokens").insert({
      token_hash: hashToken(rawToken),
      question_id: question.id,
      family_id: question.family_id,
      expires_at: expiresAt,
    });

    if (tokErr) {
      throw new HttpError(500, "REPLY_TOKEN_FAILED", tokErr.message);
    }

    const siteUrl = getPublicSiteUrl(request);
    const replyLink = `${siteUrl}/reply/${rawToken}`;
    const shareText = [
      `We have a quick family memory question${targetName ? ` for ${targetName}` : ""} on *Smriti (স্মৃতি)*${
        question.question_text ? `:\n"${question.question_text}"` : "."
      }`,
      "",
      "Tap to reply with a voice note (no login needed, expires in 48h):",
      `${replyLink}`,
    ].join("\n");

    return NextResponse.json({
      question_id: question.id,
      target_name: targetName,
      is_sandbox: isSandbox,
      reply_link: replyLink,
      reply_path: isSandbox ? `/reply/${rawToken}?from=demo` : `/reply/${rawToken}`,
      whatsapp_share_url: `https://wa.me/?text=${encodeURIComponent(shareText)}`,
      expires_at: expiresAt,
    });
  } catch (err) {
    return jsonError(err);
  }
}
