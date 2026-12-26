import { z } from "zod";
import { NextResponse } from "next/server";
import {
  enforceQuota,
  getVerifiedUser,
  HttpError,
  jsonError,
  logAudit,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { suggestTripTitle } from "@/lib/sarvam/llm";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { PhotoRow } from "@/lib/types";

export const runtime = "nodejs";

const AutoGroupSchema = z.object({
  family_id: z.string().uuid(),
  gap_days: z.number().int().min(1).max(14).default(3),
});

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const body = await request.json().catch(() => null);
    const parsed = AutoGroupSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", "Valid family_id required.");
    }

    await requireFamilyRole(user.id, parsed.data.family_id, ["admin", "contributor"]);
    await enforceQuota(`family:${parsed.data.family_id}`, "trip_auto_group", 20);

    const admin = createSupabaseAdminClient();
    const { data: photosRaw, error } = await admin
      .from("photos")
      .select("*")
      .eq("family_id", parsed.data.family_id)
      .is("trashed_at", null)
      .is("trip_id", null)
      .not("confirmed_at", "is", null)
      .order("taken_at", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true });

    if (error) {
      throw new HttpError(500, "PHOTOS_FETCH_FAILED", error.message);
    }

    const photos = (photosRaw ?? []) as PhotoRow[];
    if (photos.length === 0) {
      return NextResponse.json({ created_trips: [], message: "No ungrouped confirmed photos found." });
    }

    const gapMs = parsed.data.gap_days * 24 * 60 * 60 * 1000;
    const clusters: PhotoRow[][] = [];

    for (const p of photos) {
      const pTime = Date.parse(p.taken_at ?? p.created_at);
      const lastCluster = clusters[clusters.length - 1];
      if (!lastCluster) {
        clusters.push([p]);
        continue;
      }
      const prev = lastCluster[lastCluster.length - 1]!;
      const prevTime = Date.parse(prev.taken_at ?? prev.created_at);

      const sameOrEmptyLoc =
        !p.coarse_location ||
        !prev.coarse_location ||
        p.coarse_location.trim().toLowerCase() === prev.coarse_location.trim().toLowerCase();

      if (Math.abs(pTime - prevTime) <= gapMs && sameOrEmptyLoc) {
        lastCluster.push(p);
      } else {
        clusters.push([p]);
      }
    }

    const createdTrips = [];

    for (const cluster of clusters) {
      const timestamps = cluster
        .map((c) => Date.parse(c.taken_at ?? c.created_at))
        .filter((n) => !Number.isNaN(n))
        .sort((a, b) => a - b);

      const startDate =
        timestamps[0] !== undefined ? new Date(timestamps[0]).toISOString().slice(0, 10) : null;
      const endDate =
        timestamps[timestamps.length - 1] !== undefined
          ? new Date(timestamps[timestamps.length - 1]!).toISOString().slice(0, 10)
          : startDate;

      const loc = cluster.find((c) => c.coarse_location)?.coarse_location ?? null;
      const occasions = Array.from(
        new Set(cluster.map((c) => c.occasion).filter(Boolean) as string[])
      );
      const captions = cluster
        .map((c) => c.scene_caption)
        .filter(Boolean)
        .slice(0, 6) as string[];

      let title = loc
        ? `${loc} Trip`
        : occasions[0]
          ? occasions[0]
          : startDate
            ? `Memories · ${startDate}`
            : "Family Album";
      let summary: string | null = null;

      try {
        const ai = await suggestTripTitle({
          coarseLocation: loc,
          startDate,
          endDate,
          captions,
          occasions,
        });
        title = ai.title;
        summary = ai.summary;
      } catch (err) {
        console.warn("[smriti:trip-title-fallback]", err);
      }

      const { data: trip, error: tErr } = await admin
        .from("trips")
        .insert({
          family_id: parsed.data.family_id,
          title,
          title_source: "ai_suggested",
          start_date: startDate,
          end_date: endDate,
          coarse_location: loc,
          cover_photo_id: cluster[0]?.id ?? null,
          summary,
        })
        .select("*")
        .single();

      if (tErr || !trip) {
        continue;
      }

      const photoIds = cluster.map((c) => c.id);
      await admin.from("photos").update({ trip_id: trip.id }).in("id", photoIds);
      await admin.from("photo_stories").update({ trip_id: trip.id }).in("photo_id", photoIds);

      createdTrips.push({ ...trip, photo_count: photoIds.length });
    }

    await logAudit(parsed.data.family_id, user.id, "trips_auto_grouped", "trips", null, {
      created_count: createdTrips.length,
    });

    return NextResponse.json({ created_trips: createdTrips });
  } catch (err) {
    return jsonError(err);
  }
}
