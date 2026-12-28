import { z } from "zod";
import { NextResponse } from "next/server";
import {
  enforceQuota,
  generateReplyToken,
  getVerifiedUser,
  hashToken,
  HttpError,
  jsonError,
  logAudit,
  resolveUserFamilyMember,
} from "@/lib/auth/guards";
import { getPublicSiteUrl } from "@/lib/config/siteUrl";
import { verifyStorageObjectExists } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendFamilyWebPush } from "@/lib/notifications/webPush";

export const runtime = "nodejs";

const CreateQuestionSchema = z.object({
  family_id: z.string().uuid(),
  question_text: z.string().trim().min(2).max(1000).optional(),
  question_audio_path: z.string().trim().min(5).max(500).optional(),
  target_member_id: z.string().uuid().nullable().optional(),
  issue_reply_link: z.boolean().default(true),
  prism_score: z.number().min(0).max(1).nullable().optional(),
});

export async function GET(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const viewer = await resolveUserFamilyMember(user.id, url.searchParams.get("family_id"));
    const admin = createSupabaseAdminClient();

    const { data, error } = await admin
      .from("questions")
      .select("*")
      .eq("family_id", viewer.family_id)
      .order("created_at", { ascending: false });

    if (error) {
      throw new HttpError(500, "QUESTIONS_FETCH_FAILED", error.message);
    }

    return NextResponse.json({ questions: data ?? [] });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const body = await request.json().catch(() => null);
    const parsed = CreateQuestionSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid question payload."
      );
    }

    const d = parsed.data;
    if (!d.question_text && !d.question_audio_path) {
      throw new HttpError(400, "EMPTY_QUESTION", "Provide either question_text or question_audio_path.");
    }

    const viewer = await resolveUserFamilyMember(user.id, d.family_id);
    await enforceQuota(`family:${viewer.family_id}`, "create_question", 50);

    if (d.question_audio_path) {
      if (!d.question_audio_path.startsWith(`${viewer.family_id}/`)) {
        throw new HttpError(403, "INVALID_STORAGE_PATH", "Question audio must belong to this family.");
      }
      const ok = await verifyStorageObjectExists(d.question_audio_path);
      if (!ok) {
        throw new HttpError(400, "UPLOAD_NOT_FOUND", "Question audio not found in storage.");
      }
    }

    const admin = createSupabaseAdminClient();
    const { data: question, error } = await admin
      .from("questions")
      .insert({
        family_id: viewer.family_id,
        asker_member_id: viewer.id,
        target_member_id: d.target_member_id ?? null,
        question_text: d.question_text ?? null,
        question_audio_path: d.question_audio_path ?? null,
        status: "open",
        prism_score: d.prism_score ?? null,
      })
      .select("*")
      .single();

    if (error || !question) {
      throw new HttpError(500, "QUESTION_CREATE_FAILED", error?.message ?? "Create failed.");
    }

    let replyLink: string | null = null;
    let whatsappShareUrl: string | null = null;
    let expiresAt: string | null = null;

    if (d.issue_reply_link) {
      const rawToken = generateReplyToken();
      expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

      const { error: tokErr } = await admin.from("question_reply_tokens").insert({
        token_hash: hashToken(rawToken),
        question_id: question.id,
        family_id: viewer.family_id,
        expires_at: expiresAt,
      });

      if (tokErr) {
        throw new HttpError(500, "REPLY_TOKEN_FAILED", tokErr.message);
      }

      const siteUrl = getPublicSiteUrl(request);
      replyLink = `${siteUrl}/reply/${rawToken}`;
      const shareText = [
        `We have a quick family memory question for you on *Smriti (স্মৃতি)*${
          d.question_text ? `:\n"${d.question_text}"` : "."
        }`,
        "",
        "Tap to reply with a 30-second voice note (no login needed, expires in 48h):",
        `${replyLink}`,
      ].join("\n");
      whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    }

    const { data: famSupport } = await admin
      .from("families")
      .select("admin_support_name, admin_support_phone")
      .eq("id", viewer.family_id)
      .maybeSingle();

    const notifTitle = `New question from ${viewer.display_name}`;
    const notifBody = `${d.question_text ?? "A voice question was raised."}${
      famSupport?.admin_support_phone
        ? ` Need help? Call ${famSupport.admin_support_name || "Admin"} (${famSupport.admin_support_phone}).`
        : ""
    }`;

    await admin.from("notifications").insert({
      family_id: viewer.family_id,
      target_role: "contributor",
      kind: "query_raised",
      title: notifTitle,
      body: notifBody,
      action_url: "/dashboard?tab=queries",
    });

    await sendFamilyWebPush({
      familyId: viewer.family_id,
      targetRole: "contributor",
      title: notifTitle,
      body: notifBody,
      url: "/dashboard?tab=queries",
      tag: `smriti-query-${question.id}`,
    }).catch(() => {});

    await logAudit(viewer.family_id, user.id, "question_created", "questions", question.id);

    return NextResponse.json(
      {
        question,
        reply_link: replyLink,
        whatsapp_share_url: whatsappShareUrl,
        reply_expires_at: expiresAt,
      },
      { status: 201 }
    );
  } catch (err) {
    return jsonError(err);
  }
}
