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

export const runtime = "nodejs";

const RenameFamilySchema = z.object({
  family_id: z.string().uuid(),
  display_name: z.string().trim().min(2, "Family name must be at least 2 characters.").max(80),
});

export async function PATCH(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const body = await request.json().catch(() => null);
    const parsed = RenameFamilySchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid family rename payload."
      );
    }

    await requireFamilyRole(user.id, parsed.data.family_id, ["admin"]);

    const admin = createSupabaseAdminClient();
    const { data: updated, error } = await admin
      .from("families")
      .update({ display_name: parsed.data.display_name })
      .eq("id", parsed.data.family_id)
      .select("id, display_name, slug, is_sandbox, admin_support_name, admin_support_phone")
      .single();

    if (error || !updated) {
      throw new HttpError(500, "UPDATE_FAILED", error?.message ?? "Could not rename family.");
    }

    await logAudit(parsed.data.family_id, user.id, "family_renamed", "families", updated.id, {
      display_name: updated.display_name,
    });

    return NextResponse.json({ family: updated });
  } catch (err) {
    return jsonError(err);
  }
}
