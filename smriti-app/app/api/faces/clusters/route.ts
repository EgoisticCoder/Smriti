import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  logAudit,
  resolveUserFamilyMember,
} from "@/lib/auth/guards";
import {
  isFaceClusteringEnabled,
  purgeFamilyBiometricIndex,
} from "@/lib/faces/adapter";
import { createSignedReadUrlsBatch } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { PhotoRow } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const viewer = await resolveUserFamilyMember(user.id, url.searchParams.get("family_id"));
    const admin = createSupabaseAdminClient();

    const [membersRes, photosRes, tagsRes, clustersRes] = await Promise.all([
      admin
        .from("family_members")
        .select("id, display_name, is_deceased")
        .eq("family_id", viewer.family_id),
      admin
        .from("photos")
        .select("id, storage_path, occasion, taken_at, people_member_ids")
        .eq("family_id", viewer.family_id)
        .is("trashed_at", null)
        .not("confirmed_at", "is", null),
      admin
        .from("photo_face_tags")
        .select("*")
        .eq("family_id", viewer.family_id),
      admin
        .from("face_clusters")
        .select("*")
        .eq("family_id", viewer.family_id),
    ]);

    const photos = (photosRes.data ?? []) as Array<
      Pick<PhotoRow, "id" | "storage_path" | "occasion" | "taken_at" | "people_member_ids">
    >;
    const signedMap = await createSignedReadUrlsBatch(
      photos.map((p) => p.storage_path),
      3600
    );

    const directory = (membersRes.data ?? []).map((m) => {
      const taggedIds = new Set(
        (tagsRes.data ?? [])
          .filter((t) => t.member_id === m.id)
          .map((t) => t.photo_id)
      );
      const memberPhotos = photos
        .filter((p) => taggedIds.has(p.id) || (p.people_member_ids ?? []).includes(m.id))
        .map((p) => ({
          id: p.id,
          occasion: p.occasion,
          taken_at: p.taken_at,
          signed_url: signedMap.get(p.storage_path) ?? null,
        }));

      return {
        member_id: m.id,
        display_name: m.display_name,
        is_deceased: m.is_deceased,
        photo_count: memberPhotos.length,
        photos: memberPhotos,
      };
    });

    return NextResponse.json({
      clustering_enabled: isFaceClusteringEnabled(),
      directory,
      clusters: clustersRes.data ?? [],
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const viewer = await resolveUserFamilyMember(
      user.id,
      url.searchParams.get("family_id"),
      ["admin"]
    );

    const workerOk = await purgeFamilyBiometricIndex(viewer.family_id);
    const admin = createSupabaseAdminClient();

    const { error: tagErr } = await admin
      .from("photo_face_tags")
      .update({ cluster_id: null })
      .eq("family_id", viewer.family_id);

    const { error: clErr } = await admin
      .from("face_clusters")
      .delete()
      .eq("family_id", viewer.family_id);

    if (tagErr || clErr) {
      throw new HttpError(500, "BIOMETRIC_PURGE_FAILED", (tagErr || clErr)?.message ?? "Purge failed.");
    }

    await logAudit(
      viewer.family_id,
      user.id,
      "biometric_clusters_purged",
      "face_clusters",
      viewer.family_id,
      { external_worker_purged: workerOk }
    );

    return NextResponse.json({
      purged: true,
      external_worker_purged: workerOk,
    });
  } catch (err) {
    return jsonError(err);
  }
}
