import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  resolveUserFamilyMember,
} from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const member = await resolveUserFamilyMember(
      user.id,
      url.searchParams.get("family_id"),
      ["admin"]
    );

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("audit_logs")
      .select("*")
      .eq("family_id", member.family_id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      throw new HttpError(500, "AUDIT_FETCH_FAILED", error.message);
    }

    return NextResponse.json({ logs: data ?? [] });
  } catch (err) {
    return jsonError(err);
  }
}
