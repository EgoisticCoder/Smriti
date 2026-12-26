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

const ResolveSchema = z.object({
  action: z.enum(["merge", "keep_separate"]),
  canonical_photo_id: z.string().uuid().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = ResolveSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", "Provide action: merge or keep_separate.");
    }

    const admin = createSupabaseAdminClient();
    const { data: photo, error: fetchErr } = await admin
      .from("photos")
      .select("id, family_id, duplicate_of_photo_id, width, height")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !photo) {
      throw new HttpError(404, "PHOTO_NOT_FOUND", "Photo not found.");
    }

    await requireFamilyRole(user.id, photo.family_id, ["admin"]);

    if (parsed.data.action === "keep_separate") {
      const { data: updated, error } = await admin
        .from("photos")
        .update({
          duplicate_status: "kept_separate",
          duplicate_of_photo_id: null,
          duplicate_distance: null,
        })
        .eq("id", id)
        .select("*")
        .single();

      if (error) {
        throw new HttpError(500, "UPDATE_FAILED", error.message);
      }

      await admin
        .from("nudges_log")
        .update({ dismissed_at: new Date().toISOString() })
        .eq("family_id", photo.family_id)
        .eq("nudge_type", "duplicate_review")
        .eq("ref_entity_id", id);

      await logAudit(photo.family_id, user.id, "duplicate_kept_separate", "photos", id);
      return NextResponse.json({ action: "keep_separate", photo: updated });
    }

    // Merge action — prefer higher-resolution canonical photo unless admin chose explicitly
    const otherId = parsed.data.canonical_photo_id ?? photo.duplicate_of_photo_id;
    if (!otherId) {
      throw new HttpError(400, "MISSING_CANONICAL", "No counterpart photo specified for merge.");
    }

    let canonicalId = otherId;
    let duplicateId = id;

    if (!parsed.data.canonical_photo_id) {
      const { data: other } = await admin
        .from("photos")
        .select("id, width, height")
        .eq("id", otherId)
        .eq("family_id", photo.family_id)
        .maybeSingle();

      if (other) {
        const resNew = (photo.width ?? 0) * (photo.height ?? 0);
        const resOther = (other.width ?? 0) * (other.height ?? 0);
        if (resNew > resOther) {
          canonicalId = photo.id;
          duplicateId = other.id;
        }
      }
    } else if (parsed.data.canonical_photo_id === id && photo.duplicate_of_photo_id) {
      canonicalId = id;
      duplicateId = photo.duplicate_of_photo_id;
    }

    const { data: merged, error: rpcErr } = await admin.rpc("merge_duplicate_photo", {
      p_family_id: photo.family_id,
      p_canonical_id: canonicalId,
      p_duplicate_id: duplicateId,
      p_actor_user_id: user.id,
    });

    if (rpcErr) {
      throw new HttpError(500, "MERGE_FAILED", rpcErr.message);
    }

    return NextResponse.json({ action: "merge", result: merged });
  } catch (err) {
    return jsonError(err);
  }
}
