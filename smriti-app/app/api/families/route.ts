import { z } from "zod";
import { NextResponse } from "next/server";
import {
  createRateLimiter,
  enforceQuota,
  generateInviteCode,
  getClientIp,
  getVerifiedUser,
  hashToken,
  HttpError,
  jsonError,
  sanitizeInviteMessage,
  slugifyFamilyName,
} from "@/lib/auth/guards";
import { getPublicSiteUrl } from "@/lib/config/siteUrl";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

import { ALL_LANG_CODES } from "@/lib/types";

export const runtime = "nodejs";

const burstLimit = createRateLimiter(10, 60_000);

const CreateFamilySchema = z.object({
  display_name: z.string().trim().min(2).max(80),
  member_name: z.string().trim().min(1).max(80),
  preferred_lang: z.enum(ALL_LANG_CODES).default("en-IN"),
  requires_approval: z.boolean().default(false),
  admin_support_phone: z.string().trim().max(32).optional(),
});

export async function GET(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const admin = createSupabaseAdminClient();

    const { data: memberships, error } = await admin
      .from("family_members")
      .select(
        "id, family_id, display_name, role, preferred_lang, created_at, families!inner(id, display_name, slug, is_sandbox, expires_at, created_at)"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      throw new HttpError(500, "MEMBERSHIPS_FETCH_FAILED", error.message);
    }

    const list = (memberships ?? []).map((row) => {
      const fam = row.families as unknown as {
        id: string;
        display_name: string;
        slug: string;
        is_sandbox: boolean;
        expires_at: string | null;
        created_at: string;
      };
      return {
        family_id: fam.id,
        family_name: fam.display_name,
        family_slug: fam.slug,
        is_sandbox: fam.is_sandbox,
        expires_at: fam.expires_at,
        role: row.role,
        member_id: row.id,
        display_name: row.display_name,
        preferred_lang: row.preferred_lang,
      };
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email ?? null,
        is_anonymous: Boolean(user.is_anonymous),
      },
      memberships: list,
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    burstLimit(`create_family:${ip}`);

    const user = await getVerifiedUser(request);
    await enforceQuota(`user:${user.id}`, "create_family", 5);
    await enforceQuota(`ip:${ip}`, "create_family", 15);

    const body = await request.json().catch(() => null);
    const parsed = CreateFamilySchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid family details."
      );
    }

    const admin = createSupabaseAdminClient();
    const slug = slugifyFamilyName(parsed.data.display_name);

    const { data: created, error } = await admin.rpc("create_family_with_admin", {
      p_display_name: parsed.data.display_name,
      p_slug: slug,
      p_owner_user_id: user.id,
      p_member_name: parsed.data.member_name,
      p_preferred_lang: parsed.data.preferred_lang,
      p_is_sandbox: false,
      p_expires_at: null,
    });

    if (error || !created) {
      throw new HttpError(500, "CREATE_FAMILY_FAILED", error?.message ?? "Failed to create family.");
    }

    const familyId = (created as { family_id: string }).family_id;
    const memberId = (created as { member_id: string }).member_id;

    if (parsed.data.admin_support_phone?.trim()) {
      await Promise.all([
        admin
          .from("families")
          .update({
            admin_support_name: parsed.data.member_name,
            admin_support_phone: parsed.data.admin_support_phone.trim(),
          })
          .eq("id", familyId),
        admin
          .from("family_members")
          .update({ phone_number: parsed.data.admin_support_phone.trim() })
          .eq("id", memberId),
        admin.from("notifications").insert({
          family_id: familyId,
          target_role: null,
          kind: "support_info",
          title: `Need help? Call ${parsed.data.member_name}`,
          body: `Family admin helpline: ${parsed.data.admin_support_phone.trim()}`,
          action_url: `tel:${parsed.data.admin_support_phone.trim()}`,
        }),
      ]);
    }
    const contributorCode = generateInviteCode();
    const listenerCode = generateInviteCode();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    const { error: inviteErr } = await admin.from("family_invites").insert([
      {
        family_id: familyId,
        role: "contributor",
        code_hash: hashToken(contributorCode),
        requires_approval: parsed.data.requires_approval,
        max_uses: 25,
        expires_at: expiresAt,
        created_by: user.id,
      },
      {
        family_id: familyId,
        role: "listener",
        code_hash: hashToken(listenerCode),
        requires_approval: parsed.data.requires_approval,
        max_uses: 50,
        expires_at: expiresAt,
        created_by: user.id,
      },
    ]);

    if (inviteErr) {
      console.error("[smriti:init-invites-error]", inviteErr.message);
      throw new HttpError(500, "INVITE_CREATION_FAILED", "Family created, but invite codes failed.");
    }

    const siteUrl = getPublicSiteUrl(request);

    return NextResponse.json(
      {
        ...created,
        invites: {
          contributor: {
            code: contributorCode,
            role: "contributor",
            expires_at: expiresAt,
            share_message: sanitizeInviteMessage(
              parsed.data.display_name,
              contributorCode,
              "contributor",
              siteUrl
            ),
          },
          listener: {
            code: listenerCode,
            role: "listener",
            expires_at: expiresAt,
            share_message: sanitizeInviteMessage(
              parsed.data.display_name,
              listenerCode,
              "listener",
              siteUrl
            ),
          },
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return jsonError(err);
  }
}
