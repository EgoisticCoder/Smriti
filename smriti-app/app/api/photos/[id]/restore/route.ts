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

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const admin = createSupabaseAdminClient();

    const { data: photo } = await admin
      .from("photos")
      .select("id, family_id, trashed_at")
      .eq("id", id)
      .maybeSingle();

    if (!photo) {
      throw new HttpError(404, "PHOTO_NOT_FOUND", "Photo not found.");
    }

    await requireFamilyRole(user.id, photo.family_id, ["admin", "contributor"]);

    const { data: updated, error } = await admin
      .from("photos")
      .update({
        trashed_at: null,
        trash_expires_at: null,
        duplicate_status: "none",
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      throw new HttpError(500, "RESTORE_FAILED", error.message);
    }

    await logAudit(photo.family_id, user.id, "photo_restored_from_trash", "photos", id);
    return NextResponse.json({ photo: updated });
  } catch (err) {
    return jsonError(err);
  }
}
