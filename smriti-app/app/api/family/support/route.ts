import { z } from "zod";
import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  logAudit,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendFamilyWebPush } from "@/lib/notifications/webPush";

export const runtime = "nodejs";

const SupportSchema = z.object({
  family_id: z.string().uuid(),
  admin_support_name: z.string().trim().min(1).max(80),
  admin_support_phone: z.string().trim().min(6).max(32),
});

export async function PATCH(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const body = await request.json().catch(() => null);
    const parsed = SupportSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Enter a valid name and phone number."
      );
    }

    await requireFamilyRole(user.id, parsed.data.family_id, ["admin"]);
    const admin = createSupabaseAdminClient();

    const { data: updated, error } = await admin
      .from("families")
      .update({
        admin_support_name: parsed.data.admin_support_name,
        admin_support_phone: parsed.data.admin_support_phone,
      })
      .eq("id", parsed.data.family_id)
      .select("id, admin_support_name, admin_support_phone")
      .single();

    if (error || !updated) {
      throw new HttpError(500, "SUPPORT_UPDATE_FAILED", error?.message ?? "Update failed.");
    }

    const notifTitle = `Need help? Call ${parsed.data.admin_support_name}`;
    const notifBody = `If you have any trouble using Smriti or want to ask a question, call ${parsed.data.admin_support_phone}.`;

    await admin.from("notifications").insert({
      family_id: parsed.data.family_id,
      target_role: null,
      kind: "support_info",
      title: notifTitle,
      body: notifBody,
      action_url: `tel:${parsed.data.admin_support_phone}`,
    });

    await sendFamilyWebPush({
      familyId: parsed.data.family_id,
      targetRole: null,
      title: notifTitle,
      body: notifBody,
      url: `tel:${parsed.data.admin_support_phone}`,
      tag: `smriti-support-${parsed.data.family_id}`,
    }).catch(() => {});

    await logAudit(parsed.data.family_id, user.id, "support_contact_updated", "families", parsed.data.family_id);
    return NextResponse.json({ support: updated });
  } catch (err) {
    return jsonError(err);
  }
}
