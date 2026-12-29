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
      .select("id, family_id, trashed_at, canonical_uploader_id")
      .eq("id", id)
      .maybeSingle();

    if (!photo) {
      throw new HttpError(404, "PHOTO_NOT_FOUND", "Photo not found.");
    }

    const viewer = await requireFamilyRole(user.id, photo.family_id, ["admin", "contributor"]);
    // Contributors can remove ONLY photos they uploaded; Co-Admins can moderate any photo.
    if (viewer.role !== "admin" && photo.canonical_uploader_id !== viewer.id) {
      throw new HttpError(
        403,
        "NOT_PHOTO_OWNER",
        "You can only remove photos that you uploaded."
      );
    }

    const now = new Date();
    const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const { data: updated, error } = await admin
      .from("photos")
      .update({
        trashed_at: now.toISOString(),
        trash_expires_at: expires.toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      throw new HttpError(500, "TRASH_FAILED", error.message);
    }

    await logAudit(photo.family_id, user.id, "photo_trashed_30d", "photos", id, {
      trash_expires_at: expires.toISOString(),
    });

    return NextResponse.json({ photo: updated });
  } catch (err) {
    return jsonError(err);
  }
}
