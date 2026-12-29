import { z } from "zod";
import { NextResponse } from "next/server";
import {
  createRateLimiter,
  enforceQuota,
  getClientIp,
  getVerifiedUser,
  hashToken,
  HttpError,
  jsonError,
} from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendFamilyWebPush } from "@/lib/notifications/webPush";

export const runtime = "nodejs";

const joinBurst = createRateLimiter(12, 60_000);

const JoinSchema = z.object({
  code: z.string().trim().min(6).max(40),
  display_name: z.string().trim().min(1).max(80),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    joinBurst(`join:${ip}`);

    const user = await getVerifiedUser(request);
    await enforceQuota(`ip:${ip}`, "join_attempt", 30);
    await enforceQuota(`user:${user.id}`, "join_attempt", 20);

    const body = await request.json().catch(() => null);
    const parsed = JoinSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Please provide an invite code and your name."
      );
    }

    const normalizedCode = parsed.data.code.toUpperCase().replace(/\s+/g, "");
    const codeHash = hashToken(normalizedCode);
    const admin = createSupabaseAdminClient();

    const { data, error } = await admin.rpc("redeem_invite", {
      p_code_hash: codeHash,
      p_user_id: user.id,
      p_name: parsed.data.display_name,
    });

    if (error) {
      // Postgres 23505 rolls back uses_count atomically inside the RPC!
      if (error.code === "23505") {
        const { data: inv } = await admin
          .from("family_invites")
          .select("family_id, role")
          .eq("code_hash", codeHash)
          .maybeSingle();

        let actualRole: string | null = null;
        if (inv?.family_id) {
          const { data: mem } = await admin
            .from("family_members")
            .select("role")
            .eq("family_id", inv.family_id)
            .eq("user_id", user.id)
            .maybeSingle();
          actualRole = mem?.role ?? null;
        }

        if (error.message.includes("REQUEST_ALREADY_PENDING")) {
          return NextResponse.json({
            status: "pending_approval",
            family_id: inv?.family_id ?? null,
            invited_role: inv?.role ?? null,
            actual_role: actualRole,
            message: "Your join request is already waiting for a Co-Admin to approve.",
          });
        }

        return NextResponse.json({
          status: "already_member",
          family_id: inv?.family_id ?? null,
          invited_role: inv?.role ?? null,
          actual_role: actualRole ?? inv?.role ?? null,
          can_return_to_admin: actualRole === "admin" && inv?.role !== "admin",
          message:
            actualRole === "admin" && inv?.role !== "admin"
              ? `Opening ${inv?.role} view on this device — your admin role stays safe.`
              : "You are already a member of this family archive.",
        });
      }

      if (error.message.includes("INVITE_NOT_FOUND")) {
        throw new HttpError(404, "INVITE_NOT_FOUND", "That invite code was not found.");
      }
      if (error.message.includes("INVITE_REVOKED")) {
        throw new HttpError(410, "INVITE_REVOKED", "This invite code has been revoked.");
      }
      if (error.message.includes("INVITE_EXPIRED")) {
        throw new HttpError(410, "INVITE_EXPIRED", "This invite code has expired.");
      }
      if (error.message.includes("INVITE_EXHAUSTED")) {
        throw new HttpError(410, "INVITE_EXHAUSTED", "This invite code has reached its max uses.");
      }

      throw new HttpError(500, "JOIN_FAILED", error.message);
    }

    const joinResult = data as { status?: string; family_id?: string; role?: string };
    if (joinResult.family_id) {
      const notifTitle =
        joinResult.status === "pending_approval"
          ? `${parsed.data.display_name} asked to join`
          : `${parsed.data.display_name} joined your family`;
      const notifBody =
        joinResult.status === "pending_approval"
          ? `Review and approve or decline ${parsed.data.display_name} from your dashboard.`
          : `Joined as ${joinResult.role ?? "member"}.`;

      await admin.from("notifications").insert({
        family_id: joinResult.family_id,
        target_role: "admin",
        kind: "join_request",
        title: notifTitle,
        body: notifBody,
        action_url: "/dashboard?tab=joins",
      });

      await sendFamilyWebPush({
        familyId: joinResult.family_id,
        targetRole: "admin",
        title: notifTitle,
        body: notifBody,
        url: "/dashboard?tab=joins",
        tag: `smriti-join-${joinResult.family_id}`,
      }).catch(() => {});
    }

    return NextResponse.json(data);
  } catch (err) {
    return jsonError(err);
  }
}
