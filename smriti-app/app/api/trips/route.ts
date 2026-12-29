import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  resolveUserFamilyMember,
} from "@/lib/auth/guards";
import { createSignedReadUrlsBatch, resolvePhotoUrl } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { PhotoRow, TripRow } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const viewer = await resolveUserFamilyMember(user.id, url.searchParams.get("family_id"));
    const admin = createSupabaseAdminClient();

    const [tripsRes, photosRes, storiesRes] = await Promise.all([
      admin
        .from("trips")
        .select("*")
        .eq("family_id", viewer.family_id)
        .order("start_date", { ascending: false, nullsFirst: false }),
      admin
        .from("photos")
        .select("id, trip_id, storage_path, confirmed_at")
        .eq("family_id", viewer.family_id)
        .is("trashed_at", null)
        .not("confirmed_at", "is", null),
      admin
        .from("photo_stories")
        .select("id, photo_id, trip_id")
        .eq("family_id", viewer.family_id)
        .is("trashed_at", null)
        .not("confirmed_at", "is", null),
    ]);

    if (tripsRes.error) {
      throw new HttpError(500, "TRIPS_FETCH_FAILED", tripsRes.error.message);
    }

    const trips = (tripsRes.data ?? []) as TripRow[];
    const photos = (photosRes.data ?? []) as Array<
      Pick<PhotoRow, "id" | "trip_id" | "storage_path" | "confirmed_at">
    >;
    const stories = storiesRes.data ?? [];

    const coverPaths = trips.map((t) => {
      const explicit = t.cover_photo_id
        ? photos.find((p) => p.id === t.cover_photo_id)
        : undefined;
      return (explicit ?? photos.find((p) => p.trip_id === t.id))?.storage_path ?? null;
    });

    const signedMap = await createSignedReadUrlsBatch(coverPaths, 3600);

    const hydrated = trips.map((t, idx) => {
      const tripPhotos = photos.filter((p) => p.trip_id === t.id);
      const tripPhotoIds = new Set(tripPhotos.map((p) => p.id));
      const storyCount = stories.filter(
        (s) => s.trip_id === t.id || (s.photo_id && tripPhotoIds.has(s.photo_id))
      ).length;
      const coverPath = coverPaths[idx];
      return {
        ...t,
        cover_url: coverPath ? resolvePhotoUrl(coverPath, signedMap.get(coverPath) ?? null) : null,
        photo_count: tripPhotos.length,
        story_count: storyCount,
      };
    });

    return NextResponse.json({ trips: hydrated });
  } catch (err) {
    return jsonError(err);
  }
}
