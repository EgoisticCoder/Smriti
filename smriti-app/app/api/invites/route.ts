import { z } from "zod";
import { NextResponse } from "next/server";
import {
  generateInviteCode,
  getVerifiedUser,
  hashToken,
  HttpError,
  jsonError,
  logAudit,
  resolveUserFamilyMember,
  sanitizeInviteMessage,
} from "@/lib/auth/guards";
import { getPublicSiteUrl } from "@/lib/config/siteUrl";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const CreateInviteSchema = z.object({
  family_id: z.string().uuid(),
  role: z.enum(["admin", "contributor", "listener"]),
  requires_approval: z.boolean().default(false),
  max_uses: z.number().int().min(1).max(200).default(15),
  expires_in_days: z.number().int().min(1).max(90).default(30),
});

export async function GET(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const familyId = url.searchParams.get("family_id");
    const member = await resolveUserFamilyMember(user.id, familyId, ["admin"]);

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("family_invites")
      .select("id, family_id, role, requires_approval, max_uses, uses_count, expires_at, revoked_at, created_at")
      .eq("family_id", member.family_id)
      .order("created_at", { ascending: false });

    if (error) {
      throw new HttpError(500, "INVITES_FETCH_FAILED", error.message);
    }

    return NextResponse.json({ invites: data ?? [] });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const body = await request.json().catch(() => null);
    const parsed = CreateInviteSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid invite payload."
      );
    }

    await resolveUserFamilyMember(user.id, parsed.data.family_id, ["admin"]);
    const admin = createSupabaseAdminClient();

    const { data: family } = await admin
      .from("families")
      .select("display_name")
      .eq("id", parsed.data.family_id)
      .single();

    const code = generateInviteCode();
    const expiresAt = new Date(
      Date.now() + parsed.data.expires_in_days * 24 * 60 * 60 * 1000
    ).toISOString();

    const { data: invite, error } = await admin
      .from("family_invites")
      .insert({
        family_id: parsed.data.family_id,
        role: parsed.data.role,
        code_hash: hashToken(code),
        requires_approval: parsed.data.requires_approval,
        max_uses: parsed.data.max_uses,
        expires_at: expiresAt,
        created_by: user.id,
      })
      .select("id, family_id, role, requires_approval, max_uses, uses_count, expires_at, created_at")
      .single();

    if (error || !invite) {
      throw new HttpError(500, "INVITE_CREATE_FAILED", error?.message ?? "Failed to create invite.");
    }

    await logAudit(parsed.data.family_id, user.id, "invite_created", "family_invites", invite.id, {
      role: parsed.data.role,
      requires_approval: parsed.data.requires_approval,
    });

    const siteUrl = getPublicSiteUrl(request);
    const familyName = family?.display_name || "Our Family";

    return NextResponse.json(
      {
        invite,
        code,
        share_message: sanitizeInviteMessage(familyName, code, parsed.data.role, siteUrl),
      },
      { status: 201 }
    );
  } catch (err) {
    return jsonError(err);
  }
}
