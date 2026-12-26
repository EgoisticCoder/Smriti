import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;

    if (id.startsWith("computed-")) {
      return NextResponse.json({ dismissed: true, id });
    }

    const admin = createSupabaseAdminClient();
    const { data: nudge } = await admin
      .from("nudges_log")
      .select("id, family_id")
      .eq("id", id)
      .maybeSingle();

    if (!nudge) {
      throw new HttpError(404, "NUDGE_NOT_FOUND", "Nudge not found.");
    }

    await requireFamilyRole(user.id, nudge.family_id, [
      "admin",
      "contributor",
      "listener",
    ]);

    const { error } = await admin
      .from("nudges_log")
      .update({ dismissed_at: new Date().toISOString() })
      .eq("id", id);

    if (error) {
      throw new HttpError(500, "DISMISS_FAILED", error.message);
    }

    return NextResponse.json({ dismissed: true, id });
  } catch (err) {
    return jsonError(err);
  }
}
