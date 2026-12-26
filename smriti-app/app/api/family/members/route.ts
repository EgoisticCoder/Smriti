import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  maskMemberContact,
  resolveUserFamilyMember,
} from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { FamilyMemberRow } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const viewer = await resolveUserFamilyMember(
      user.id,
      url.searchParams.get("family_id")
    );

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("family_members")
      .select("*")
      .eq("family_id", viewer.family_id)
      .order("created_at", { ascending: true });

    if (error) {
      throw new HttpError(500, "MEMBERS_FETCH_FAILED", error.message);
    }

    const masked = ((data ?? []) as FamilyMemberRow[]).map((m) =>
      maskMemberContact(m, viewer.role, user.id)
    );

    return NextResponse.json({
      family_id: viewer.family_id,
      viewer_role: viewer.role,
      viewer_member_id: viewer.id,
      members: masked,
    });
  } catch (err) {
    return jsonError(err);
  }
}
