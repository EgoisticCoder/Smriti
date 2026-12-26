import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  logAudit,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const admin = createSupabaseAdminClient();

    const { data: existing, error: fetchErr } = await admin
      .from("family_invites")
      .select("id, family_id")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !existing) {
      throw new HttpError(404, "INVITE_NOT_FOUND", "Invite not found.");
    }

    await requireFamilyRole(user.id, existing.family_id, ["admin"]);

    const { error } = await admin
      .from("family_invites")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", id);

    if (error) {
      throw new HttpError(500, "REVOKE_FAILED", error.message);
    }

    await logAudit(existing.family_id, user.id, "invite_revoked", "family_invites", id);
    return NextResponse.json({ revoked: true, id });
  } catch (err) {
    return jsonError(err);
  }
}
