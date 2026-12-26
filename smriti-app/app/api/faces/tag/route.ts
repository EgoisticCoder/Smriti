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

const FaceTagSchema = z.object({
  family_id: z.string().uuid(),
  photo_id: z.string().uuid(),
  member_id: z.string().uuid(),
  cluster_id: z.string().uuid().nullable().optional(),
  bbox_json: z
    .object({
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
      w: z.number().min(0).max(1),
      h: z.number().min(0).max(1),
    })
    .nullable()
    .optional(),
});

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const body = await request.json().catch(() => null);
    const parsed = FaceTagSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid face tag payload.");
    }

    const d = parsed.data;
    await requireFamilyRole(user.id, d.family_id, ["admin", "contributor"]);
    const admin = createSupabaseAdminClient();

    const [photoRes, memberRes] = await Promise.all([
      admin
        .from("photos")
        .select("id, people_member_ids")
        .eq("id", d.photo_id)
        .eq("family_id", d.family_id)
        .maybeSingle(),
      admin
        .from("family_members")
        .select("id")
        .eq("id", d.member_id)
        .eq("family_id", d.family_id)
        .maybeSingle(),
    ]);

    if (!photoRes.data || !memberRes.data) {
      throw new HttpError(404, "NOT_FOUND", "Photo or family member not found in this family.");
    }

    const { data: tag, error } = await admin
      .from("photo_face_tags")
      .insert({
        family_id: d.family_id,
        photo_id: d.photo_id,
        cluster_id: d.cluster_id ?? null,
        member_id: d.member_id,
        bbox_json: d.bbox_json ?? null,
        confirmed_by: user.id,
        confirmed_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error) {
      throw new HttpError(500, "FACE_TAG_FAILED", error.message);
    }

    const updatedPeople = Array.from(
      new Set([...(photoRes.data.people_member_ids ?? []), d.member_id])
    );
    await admin
      .from("photos")
      .update({ people_member_ids: updatedPeople })
      .eq("id", d.photo_id);

    if (d.cluster_id) {
      await admin
        .from("face_clusters")
        .update({ member_id: d.member_id, label_status: "confirmed" })
        .eq("id", d.cluster_id)
        .eq("family_id", d.family_id);
    }

    await logAudit(d.family_id, user.id, "photo_person_tagged", "photo_face_tags", tag.id, {
      photo_id: d.photo_id,
      member_id: d.member_id,
    });

    return NextResponse.json({ tag }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
