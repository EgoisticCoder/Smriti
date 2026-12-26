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

const DecideSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  role_override: z.enum(["admin", "contributor", "listener"]).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = DecideSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", "Provide decision: approve or reject.");
    }

    const admin = createSupabaseAdminClient();
    const { data: reqRow, error: fetchErr } = await admin
      .from("join_requests")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !reqRow) {
      throw new HttpError(404, "REQUEST_NOT_FOUND", "Join request not found.");
    }

    await requireFamilyRole(user.id, reqRow.family_id, ["admin"]);

    if (reqRow.status !== "pending") {
      throw new HttpError(409, "ALREADY_DECIDED", "This request was already reviewed.");
    }

    const newStatus = parsed.data.decision === "approve" ? "approved" : "rejected";
    const assignedRole = parsed.data.role_override ?? reqRow.requested_role;

    const { error: updErr } = await admin
      .from("join_requests")
      .update({ status: newStatus, reviewed_by: user.id })
      .eq("id", id);

    if (updErr) {
      throw new HttpError(500, "REQUEST_UPDATE_FAILED", updErr.message);
    }

    let memberId: string | null = null;
    if (newStatus === "approved") {
      const { data: inserted, error: mErr } = await admin
        .from("family_members")
        .upsert(
          {
            family_id: reqRow.family_id,
            user_id: reqRow.user_id,
            display_name: reqRow.requested_name,
            role: assignedRole,
            preferred_lang: "en-IN",
          },
          { onConflict: "family_id,user_id" }
        )
        .select("id")
        .single();

      if (mErr) {
        throw new HttpError(500, "MEMBER_INSERT_FAILED", mErr.message);
      }
      memberId = inserted.id;
    }

    await logAudit(
      reqRow.family_id,
      user.id,
      `join_request_${newStatus}`,
      "join_requests",
      id,
      { assigned_role: assignedRole }
    );

    return NextResponse.json({ id, status: newStatus, member_id: memberId });
  } catch (err) {
    return jsonError(err);
  }
}
