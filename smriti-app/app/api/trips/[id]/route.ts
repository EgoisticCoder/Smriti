import { z } from "zod";
import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  logAudit,
  maskMemberContact,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { createSignedReadUrlsBatch, resolvePhotoUrl } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  AudioSegmentRow,
  CombinedStorySummaryRow,
  FamilyMemberRow,
  PhotoRow,
  PhotoStoryRow,
} from "@/lib/types";

export const runtime = "nodejs";

const PatchTripSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  summary: z.string().trim().max(2000).nullable().optional(),
  coarse_location: z.string().trim().max(120).nullable().optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  merge_into_trip_id: z.string().uuid().optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const admin = createSupabaseAdminClient();

    const { data: trip } = await admin.from("trips").select("*").eq("id", id).maybeSingle();
    if (!trip) {
      throw new HttpError(404, "TRIP_NOT_FOUND", "Trip album not found.");
    }

    const viewer = await requireFamilyRole(user.id, trip.family_id, [
      "admin",
      "contributor",
      "listener",
    ]);

    const [photosRes, storiesRes, segmentsRes, combinedRes, membersRes] = await Promise.all([
      admin
        .from("photos")
        .select("*")
        .eq("trip_id", id)
        .is("trashed_at", null)
        .not("confirmed_at", "is", null)
        .order("taken_at", { ascending: true, nullsFirst: false }),
      admin
        .from("photo_stories")
        .select("*")
        .eq("family_id", trip.family_id)
        .is("trashed_at", null)
        .not("confirmed_at", "is", null)
        .order("created_at", { ascending: true }),
      admin.from("audio_segments").select("*").eq("family_id", trip.family_id),
      admin.from("combined_story_summaries").select("*").eq("family_id", trip.family_id),
      admin.from("family_members").select("*").eq("family_id", trip.family_id),
    ]);

    const photos = (photosRes.data ?? []) as PhotoRow[];
    const photoIds = new Set(photos.map((p) => p.id));
    const stories = ((storiesRes.data ?? []) as PhotoStoryRow[]).filter(
      (s) => s.trip_id === id || (s.photo_id && photoIds.has(s.photo_id))
    );
    const segments = (segmentsRes.data ?? []) as AudioSegmentRow[];
    const combined = (combinedRes.data ?? []) as CombinedStorySummaryRow[];
    const members = ((membersRes.data ?? []) as FamilyMemberRow[]).map((m) =>
      maskMemberContact(m, viewer.role, user.id)
    );
    const memberMap = new Map(members.map((m) => [m.id, m]));

    const signedMap = await createSignedReadUrlsBatch(
      [...photos.map((p) => p.storage_path), ...stories.map((s) => s.audio_path)],
      3600
    );

    const segsByStory = new Map<string, AudioSegmentRow[]>();
    for (const seg of segments) {
      const list = segsByStory.get(seg.story_id) ?? [];
      list.push(seg);
      segsByStory.set(seg.story_id, list);
    }

    const hydratedStories = stories.map((s) => {
      const m = s.speaker_member_id ? memberMap.get(s.speaker_member_id) : undefined;
      return {
        ...s,
        audio_url: signedMap.get(s.audio_path) ?? null,
        speaker_name: m?.display_name ?? "Family Member",
        speaker_is_deceased: m?.is_deceased ?? false,
        speaker_can_call: m?.can_call ?? false,
        speaker_phone: m?.can_call ? m.phone_number : null,
        segments: segsByStory.get(s.id) ?? [],
      };
    });

    const hydratedPhotos = photos.map((p) => ({
      ...p,
      signed_url: resolvePhotoUrl(p.storage_path, signedMap.get(p.storage_path) ?? null),
      stories: hydratedStories.filter((s) => s.photo_id === p.id),
      combined_summary: combined.find((c) => c.photo_id === p.id) ?? null,
    }));

    return NextResponse.json({
      trip,
      photos: hydratedPhotos,
      reel_stories: hydratedStories,
      viewer_role: viewer.role,
      viewer_member_id: viewer.id,
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = PatchTripSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid trip update.");
    }

    const admin = createSupabaseAdminClient();
    const { data: trip } = await admin.from("trips").select("*").eq("id", id).maybeSingle();
    if (!trip) {
      throw new HttpError(404, "TRIP_NOT_FOUND", "Trip not found.");
    }

    await requireFamilyRole(user.id, trip.family_id, ["admin", "contributor"]);

    if (parsed.data.merge_into_trip_id) {
      const targetId = parsed.data.merge_into_trip_id;
      if (targetId === id) {
        throw new HttpError(400, "CANNOT_MERGE_SELF", "Choose a different trip to merge into.");
      }
      const { data: target } = await admin
        .from("trips")
        .select("id")
        .eq("id", targetId)
        .eq("family_id", trip.family_id)
        .maybeSingle();
      if (!target) {
        throw new HttpError(404, "TARGET_TRIP_NOT_FOUND", "Target trip not found in this family.");
      }

      await admin.from("photos").update({ trip_id: targetId }).eq("trip_id", id);
      await admin.from("photo_stories").update({ trip_id: targetId }).eq("trip_id", id);
      await admin.from("trips").delete().eq("id", id);

      await logAudit(trip.family_id, user.id, "trip_merged", "trips", targetId, {
        merged_from: id,
      });

      return NextResponse.json({ merged_into: targetId });
    }

    const update: Record<string, unknown> = {};
    if (parsed.data.title !== undefined) {
      update.title = parsed.data.title;
      update.title_source = "admin_edited";
    }
    if (parsed.data.summary !== undefined) update.summary = parsed.data.summary;
    if (parsed.data.coarse_location !== undefined) {
      update.coarse_location = parsed.data.coarse_location;
    }
    if (parsed.data.start_date !== undefined) update.start_date = parsed.data.start_date;
    if (parsed.data.end_date !== undefined) update.end_date = parsed.data.end_date;

    const { data: updated, error } = await admin
      .from("trips")
      .update(update)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      throw new HttpError(500, "TRIP_UPDATE_FAILED", error.message);
    }

    await logAudit(trip.family_id, user.id, "trip_updated", "trips", id);
    return NextResponse.json({ trip: updated });
  } catch (err) {
    return jsonError(err);
  }
}
