"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Compass, Loader2, MapPin, Mic, Sparkles, Wand2 } from "lucide-react";
import { fetchJsonWithCache, invalidateCachePrefix } from "@/lib/client/cache";
import { fetchSessionInfo } from "@/lib/client/session";
import type { HydratedTrip } from "@/lib/types";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";
import { EmptyFamilyState } from "./EmptyFamilyState";
import { FloatingNav } from "./FloatingNav";

export function TripsClient() {
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [trips, setTrips] = useState<HydratedTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [noFamily, setNoFamily] = useState(false);
  const [grouping, setGrouping] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadTrips = useCallback(async (fid: string) => {
    try {
      const data = await fetchJsonWithCache<{ trips?: HydratedTrip[] }>(
        `trips:${fid}`,
        `/api/trips?family_id=${fid}`,
        (fresh) => setTrips(fresh.trips ?? [])
      );
      setTrips(data.trips ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessionInfo()
      .then((info) => {
        if (!info?.activeFamilyId) {
          setNoFamily(true);
          setLoading(false);
          return;
        }
        setFamilyId(info.activeFamilyId);
        loadTrips(info.activeFamilyId);
      })
      .catch(() => {
        setNoFamily(true);
        setLoading(false);
      });
  }, [loadTrips]);

  const handleAutoGroup = async () => {
    if (!familyId) return;
    setGrouping(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/trips/auto-group", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ family_id: familyId, gap_days: 3 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not auto-group trips.");
      const count = (data.created_trips ?? []).length;
      setFeedback(
        count > 0
          ? `Created ${count} new trip ${count === 1 ? "album" : "albums"} from ungrouped photos.`
          : data.message || "All confirmed photos are already grouped."
      );
      invalidateCachePrefix(`trips:${familyId}`);
      await loadTrips(familyId);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Auto-group failed.");
    } finally {
      setGrouping(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-28 text-[#171A3D] lg:pb-20">
      <FloatingNav tone="editorial" />
      <main className="mx-auto max-w-6xl px-4 pt-28 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#F26E22]">
              Living Albums
            </span>
            <h1 className="font-editorial mt-1.5 text-4xl font-semibold sm:text-5xl">
              Trips &amp; Gatherings
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[#525878]">
              Confirmed photos group by date and city into easy albums where multiple relatives can share stories on the same picture.
            </p>
          </div>
          {familyId ? (
            <button
              type="button"
              onClick={handleAutoGroup}
              disabled={grouping}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#171A3D] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#23275E] disabled:opacity-60"
            >
              {grouping ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Wand2 className="h-4 w-4 text-[#F5C451]" aria-hidden="true" />
              )}
              <span>Auto-Group Photos</span>
            </button>
          ) : null}
        </div>

        {feedback ? (
          <div className="mt-6 rounded-2xl border border-[#171A3D]/12 bg-white px-4 py-3 text-sm text-[#171A3D]">
            {feedback}
          </div>
        ) : null}

        {noFamily ? (
          <EmptyFamilyState />
        ) : loading ? (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton-shimmer h-72 rounded-3xl" />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <div className="archival-card mt-10 rounded-3xl p-10 text-center">
            <Compass className="mx-auto h-8 w-8 text-[#F26E22]" aria-hidden="true" />
            <h2 className="font-editorial mt-3 text-2xl font-semibold">No trips yet</h2>
            <p className="mt-1 text-sm text-[#525878]">
              Upload confirmed photos in Add Story, then click Auto-Group Photos to create albums.
            </p>
            <Link
              href="/add"
              className="mt-5 inline-flex rounded-full bg-[#F26E22] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Add a Story
            </Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {trips.map((t) => (
              <Link
                key={t.id}
                href={`/trips/${t.id}`}
                className="archival-card group overflow-hidden rounded-[28px]"
              >
                <div className="relative aspect-[16/11] w-full overflow-hidden">
                  {t.cover_url ? (
                    <img
                      src={t.cover_url}
                      alt={t.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <ArchivalPlaceholder
                      hint={t.title}
                      label={t.coarse_location ?? "Trip Album"}
                      className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  )}
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#121436]/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                    <Mic className="h-3 w-3 text-[#F5C451]" aria-hidden="true" />
                    {t.story_count} {t.story_count === 1 ? "voice" : "voices"}
                  </span>
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-editorial text-2xl font-semibold text-[#171A3D]">
                      {t.title}
                    </h2>
                    {t.title_source === "ai_suggested" ? (
                      <span
                        title="AI-suggested title (editable by Co-Admins)"
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F2ECE3] px-2 py-0.5 text-[10px] font-medium text-[#525878]"
                      >
                        <Sparkles className="h-2.5 w-2.5 text-[#F26E22]" aria-hidden="true" />
                        Suggested
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[#525878]">
                    {t.coarse_location ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-[#F26E22]" aria-hidden="true" />
                        {t.coarse_location}
                      </span>
                    ) : null}
                    {t.start_date ? <span>{t.start_date}</span> : null}
                    <span>{t.photo_count} photos</span>
                  </div>
                  {t.summary ? (
                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#525878]">
                      {t.summary}
                    </p>
                  ) : null}
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
