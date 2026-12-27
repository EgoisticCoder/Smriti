import { z } from "zod";
import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  logAudit,
  requireFamilyRole,
} from "@/lib/auth/guards";
import {
  classifyDuplicateDistance,
  DUPLICATE_POSSIBLE_THRESHOLD,
  hammingDistanceHex,
  isValidPhashHex,
} from "@/lib/media/phash";
import { verifyStorageObjectExists } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const PhotoInitSchema = z.object({
  family_id: z.string().uuid(),
  storage_path: z.string().trim().min(5).max(500),
  width: z.number().int().positive().max(20000).optional(),
  height: z.number().int().positive().max(20000).optional(),
  file_size_bytes: z.number().int().positive().max(10_485_760).optional(),
  phash: z
    .string()
    .regex(/^[0-9a-f]{16}$/i, "phash must be a 16-character hex string")
    .optional(),
  taken_at: z.string().datetime({ offset: true }).nullable().optional(),
  coarse_location: z.string().trim().max(120).nullable().optional(),
  occasion: z.string().trim().max(120).nullable().optional(),
  fuzzy_date: z.string().trim().max(80).nullable().optional(),
  trip_id: z.string().uuid().nullable().optional(),
  confirm_immediately: z.boolean().default(false),
});

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const body = await request.json().catch(() => null);
    const parsed = PhotoInitSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid photo details."
      );
    }

    const d = parsed.data;
    const member = await requireFamilyRole(user.id, d.family_id, ["admin", "contributor"]);

    if (!d.storage_path.startsWith(`${d.family_id}/`)) {
      throw new HttpError(403, "INVALID_STORAGE_PATH", "Photo path must belong to this family.");
    }

    const exists = await verifyStorageObjectExists(d.storage_path);
    if (!exists) {
      throw new HttpError(
        400,
        "UPLOAD_NOT_FOUND",
        "Uploaded photo was not found in private storage. Please re-upload."
      );
    }

    const admin = createSupabaseAdminClient();
    const normalizedPhash = d.phash ? d.phash.toLowerCase() : null;

    // Scan existing non-trashed family photos via Hamming distance
    let duplicateMatch: {
      photo_id: string;
      distance: number;
      severity: "likely_duplicate" | "possible_duplicate";
    } | null = null;

    if (isValidPhashHex(normalizedPhash)) {
      const { data: candidates } = await admin
        .from("photos")
        .select("id, phash")
        .eq("family_id", d.family_id)
        .is("trashed_at", null)
        .neq("duplicate_status", "merged")
        .not("phash", "is", null)
        .limit(500);

      let bestDist = 65;
      let bestId: string | null = null;

      for (const c of candidates ?? []) {
        if (!isValidPhashHex(c.phash)) continue;
        const dist = hammingDistanceHex(normalizedPhash, c.phash);
        if (dist <= DUPLICATE_POSSIBLE_THRESHOLD && dist < bestDist) {
          bestDist = dist;
          bestId = c.id;
        }
      }

      if (bestId) {
        const cls = classifyDuplicateDistance(bestDist);
        if (cls !== "distinct") {
          duplicateMatch = {
            photo_id: bestId,
            distance: bestDist,
            severity: cls,
          };
        }
      }
    }

    const nowIso = new Date().toISOString();
    const { data: photo, error: insertErr } = await admin
      .from("photos")
      .insert({
        family_id: d.family_id,
        trip_id: d.trip_id ?? null,
        canonical_uploader_id: member.id,
        storage_path: d.storage_path,
        width: d.width ?? null,
        height: d.height ?? null,
        file_size_bytes: d.file_size_bytes ?? null,
        phash: normalizedPhash,
        taken_at: d.taken_at ?? null,
        coarse_location: d.coarse_location ?? null,
        occasion: d.occasion ?? null,
        fuzzy_date: d.fuzzy_date ?? null,
        caption_status: "pending",
        duplicate_of_photo_id: duplicateMatch?.photo_id ?? null,
        duplicate_distance: duplicateMatch?.distance ?? null,
        duplicate_status: duplicateMatch ? "pending_review" : "none",
        confirmed_at: d.confirm_immediately ? nowIso : null,
        confirmed_by: d.confirm_immediately ? user.id : null,
      })
      .select("*")
      .single();

    if (insertErr || !photo) {
      throw new HttpError(500, "PHOTO_INSERT_FAILED", insertErr?.message ?? "Could not save photo.");
    }

    // Track uploader credit
    await admin
      .from("photo_credit_members")
      .upsert({ photo_id: photo.id, member_id: member.id }, { onConflict: "photo_id,member_id" });

    // Alert Co-Admins about possible/likely duplicates
    if (duplicateMatch) {
      const label =
        duplicateMatch.severity === "likely_duplicate"
          ? "Likely duplicate photo detected"
          : "Possible duplicate photo detected";

      await Promise.all([
        admin.from("nudges_log").insert({
          family_id: d.family_id,
          recipient_member_id: null,
          nudge_type: "duplicate_review",
          ref_entity_id: photo.id,
          title: label,
          body: `A newly uploaded photo looks very similar to one already in your album. Review and combine to keep both stories together.`,
        }),
        admin.from("notifications").insert({
          family_id: d.family_id,
          target_role: "admin",
          kind: "duplicate_found",
          title: "Similar photo found — please review",
          body: `A new upload looks like an existing photo. Combine them to keep both voices attached and save space.`,
          action_url: "/add?tab=duplicates",
        }),
      ]);
    }

    await logAudit(d.family_id, user.id, "photo_uploaded", "photos", photo.id, {
      duplicate_detected: Boolean(duplicateMatch),
      duplicate_distance: duplicateMatch?.distance ?? null,
    });

    return NextResponse.json(
      {
        photo,
        duplicate: duplicateMatch,
      },
      { status: 201 }
    );
  } catch (err) {
    return jsonError(err);
  }
}
