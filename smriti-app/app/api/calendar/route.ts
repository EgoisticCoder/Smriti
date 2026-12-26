import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  jsonError,
  maskMemberContact,
  resolveUserFamilyMember,
} from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { FamilyMemberRow, PhotoRow, TripRow } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const viewer = await resolveUserFamilyMember(user.id, url.searchParams.get("family_id"));

    const now = new Date();
    const year = Number.parseInt(url.searchParams.get("year") ?? String(now.getUTCFullYear()), 10);
    const month = Number.parseInt(
      url.searchParams.get("month") ?? String(now.getUTCMonth() + 1),
      10
    );

    const safeYear = Number.isFinite(year) && year >= 1900 && year <= 2100 ? year : now.getUTCFullYear();
    const safeMonth = Number.isFinite(month) && month >= 1 && month <= 12 ? month : now.getUTCMonth() + 1;

    const admin = createSupabaseAdminClient();
    const [membersRes, tripsRes, photosRes, nudgesRes] = await Promise.all([
      admin.from("family_members").select("*").eq("family_id", viewer.family_id),
      admin.from("trips").select("*").eq("family_id", viewer.family_id),
      admin
        .from("photos")
        .select("id, taken_at, created_at, occasion, coarse_location, trip_id, duplicate_status")
        .eq("family_id", viewer.family_id)
        .is("trashed_at", null)
        .not("confirmed_at", "is", null),
      admin
        .from("nudges_log")
        .select("*")
        .eq("family_id", viewer.family_id)
        .is("dismissed_at", null)
        .order("created_at", { ascending: false })
        .limit(12),
    ]);

    const members = ((membersRes.data ?? []) as FamilyMemberRow[]).map((m) =>
      maskMemberContact(m, viewer.role, user.id)
    );
    const trips = (tripsRes.data ?? []) as TripRow[];
    const photos = (photosRes.data ?? []) as Array<
      Pick<PhotoRow, "id" | "taken_at" | "created_at" | "occasion" | "coarse_location" | "trip_id" | "duplicate_status">
    >;

    const events: Array<{
      id: string;
      day: number;
      type: "birthday" | "remembrance" | "trip" | "memory";
      title: string;
      subtitle: string | null;
      member_id?: string;
      trip_id?: string;
      can_call?: boolean;
      phone_number?: string | null;
      count?: number;
    }> = [];

    // Birthdays vs In Loving Memory remembrance stars
    for (const m of members) {
      if (!m.dob) continue;
      const parts = m.dob.split("-");
      const bMonth = Number.parseInt(parts[1] ?? "0", 10);
      const bDay = Number.parseInt(parts[2] ?? "0", 10);
      if (bMonth === safeMonth && bDay >= 1 && bDay <= 31) {
        events.push({
          id: `dob-${m.id}`,
          day: bDay,
          type: m.is_deceased ? "remembrance" : "birthday",
          title: m.is_deceased
            ? `In loving memory: ${m.display_name}`
            : `${m.display_name}'s Birthday`,
          subtitle: m.favorite_notes
            ? m.is_deceased
              ? `Remember: ${m.favorite_notes}`
              : `Loved: ${m.favorite_notes}`
            : m.is_deceased
              ? "Listen to a saved voice memory today."
              : null,
          member_id: m.id,
          can_call: m.can_call,
          phone_number: m.can_call ? m.phone_number : null,
        });
      }
    }

    // Trips falling inside this month
    for (const t of trips) {
      if (!t.start_date) continue;
      const [ty, tm, td] = t.start_date.split("-").map((n) => Number.parseInt(n, 10));
      if (tm === safeMonth && td) {
        events.push({
          id: `trip-${t.id}`,
          day: td,
          type: "trip",
          title: t.title,
          subtitle: t.coarse_location ?? `${ty ?? safeYear}`,
          trip_id: t.id,
        });
      }
    }

    // Photo memories grouped by day of month (matching month/year)
    const memoryCounts = new Map<number, number>();
    for (const p of photos) {
      const dt = new Date(p.taken_at ?? p.created_at);
      if (dt.getUTCMonth() + 1 === safeMonth && dt.getUTCFullYear() === safeYear) {
        const d = dt.getUTCDate();
        memoryCounts.set(d, (memoryCounts.get(d) ?? 0) + 1);
      }
    }
    for (const [day, count] of memoryCounts.entries()) {
      events.push({
        id: `mem-${safeYear}-${safeMonth}-${day}`,
        day,
        type: "memory",
        title: `${count} ${count === 1 ? "memory" : "memories"}`,
        subtitle: "Confirmed archive photos",
        count,
      });
    }

    const pendingDuplicates =
      viewer.role === "admin"
        ? photos.filter((p) => p.duplicate_status === "pending_review").length
        : 0;

    return NextResponse.json({
      year: safeYear,
      month: safeMonth,
      viewer_role: viewer.role,
      events,
      pending_duplicates: pendingDuplicates,
      nudges: (nudgesRes.data ?? []).filter(
        (n) => viewer.role === "admin" || n.nudge_type !== "duplicate_review"
      ),
    });
  } catch (err) {
    return jsonError(err);
  }
}
