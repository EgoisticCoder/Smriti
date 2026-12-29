"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Edit3,
  ImagePlus,
  Loader2,
  MapPin,
  Mic,
  Pause,
  Play,
  QrCode,
  Sparkles,
  Users,
} from "lucide-react";
import { formatDurationMs } from "@/lib/client/session";
import type {
  CombinedStorySummaryRow,
  HydratedStory,
  PhotoRow,
  TripRow,
} from "@/lib/types";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";
import { DataLoading } from "./AppLoading";
import { FloatingNav } from "./FloatingNav";
import { useLanguage } from "./LanguageProvider";

interface TripPhoto extends PhotoRow {
  signed_url: string | null;
  stories: HydratedStory[];
  combined_summary: CombinedStorySummaryRow | null;
}

export function TripDetailClient({ tripId }: { tripId: string }) {
  const { t } = useLanguage();
  const [trip, setTrip] = useState<TripRow | null>(null);
  const [photos, setPhotos] = useState<TripPhoto[]>([]);
  const [reel, setReel] = useState<HydratedStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [canEdit, setCanEdit] = useState(false);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);
  const [combiningId, setCombiningId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingStoryId, setPlayingStoryId] = useState<string | null>(null);
  const [reelMode, setReelMode] = useState(false);

  const loadTrip = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load trip.");
      setTrip(data.trip);
      setTitleDraft(data.trip.title);
      setPhotos(data.photos ?? []);
      setReel(data.reel_stories ?? []);
      setCanEdit(data.viewer_role === "admin" || data.viewer_role === "contributor");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load trip.");
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    void loadTrip();
  }, [loadTrip]);

  const handleSaveTitle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip) return;
    setSavingTitle(true);
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(trip.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: titleDraft }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed.");
      setTrip(data.trip);
      setEditingTitle(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not rename trip.");
    } finally {
      setSavingTitle(false);
    }
  };

  const handleCombine = async (photoId: string) => {
    setCombiningId(photoId);
    setError(null);
    try {
      const res = await fetch(`/api/photos/${encodeURIComponent(photoId)}/combine`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not combine stories.");
      await loadTrip();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not combine stories.");
    } finally {
      setCombiningId(null);
    }
  };

  const playStory = (story: HydratedStory, jumpMs = 0, isReel = false) => {
    const audio = audioRef.current;
    if (!audio || !story.audio_url) return;
    if (playingStoryId === story.id && !audio.paused && jumpMs === 0) {
      audio.pause();
      setPlayingStoryId(null);
      setReelMode(false);
      return;
    }
    setReelMode(isReel);
    setPlayingStoryId(story.id);
    audio.src = story.audio_url;
    audio.onloadedmetadata = () => {
      if (jumpMs > 0) {
        audio.currentTime = Math.max(0, jumpMs / 1000 - 0.5);
      }
      audio.play().catch(() => {});
    };
    audio.load();
  };

  const handleAudioEnded = () => {
    if (!reelMode || !playingStoryId) {
      setPlayingStoryId(null);
      return;
    }
    const idx = reel.findIndex((s) => s.id === playingStoryId);
    const next = reel[idx + 1];
    if (next && next.audio_url) {
      playStory(next, 0, true);
    } else {
      setPlayingStoryId(null);
      setReelMode(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-28 text-[#171A3D] xl:pb-20">
      <FloatingNav tone="editorial" />
      <audio ref={audioRef} onEnded={handleAudioEnded} className="hidden" />

      <main className="mx-auto max-w-6xl px-4 pt-28 sm:px-6">
        <Link
          href="/trips"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#525878] hover:text-[#171A3D]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {t("tripBack")}
        </Link>

        {loading ? (
          <DataLoading label={t("loadingTrips")} />
        ) : error && !trip ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
            {error}
          </div>
        ) : trip ? (
          <>
            <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                {editingTitle ? (
                  <form onSubmit={handleSaveTitle} className="flex flex-wrap items-center gap-2">
                    <input
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      required
                      className="font-editorial rounded-2xl border border-[#F26E22] bg-white px-4 py-2 text-3xl font-semibold focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={savingTitle}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#171A3D] px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("saveChanges")}
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="font-editorial text-4xl font-semibold sm:text-5xl">
                      {trip.title}
                    </h1>
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => setEditingTitle(true)}
                        aria-label="Rename trip"
                        className="cursor-pointer rounded-full border border-[#171A3D]/15 bg-white p-2 text-[#525878] hover:text-[#171A3D]"
                      >
                        <Edit3 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[#525878]">
                  {trip.coarse_location ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#F26E22]" aria-hidden="true" />
                      {trip.coarse_location}
                    </span>
                  ) : null}
                  {trip.start_date ? (
                    <span>
                      {trip.start_date}
                      {trip.end_date && trip.end_date !== trip.start_date
                        ? ` → ${trip.end_date}`
                        : ""}
                    </span>
                  ) : null}
                  <span>
                    {reel.length} {reel.length === 1 ? t("tripsVoice") : t("tripsVoices")}
                  </span>
                </div>
                {trip.summary ? (
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#525878]">
                    {trip.summary}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2">
                {canEdit ? (
                  <Link
                    href={`/add?trip_id=${encodeURIComponent(trip.id)}`}
                    className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-full border border-[#171A3D]/20 bg-white px-5 py-2.5 text-sm font-semibold text-[#171A3D] transition hover:border-[#F26E22]"
                  >
                    <ImagePlus className="h-4 w-4 text-[#F26E22]" aria-hidden="true" />
                    <span>{t("tripAddPhotoToTrip")}</span>
                  </Link>
                ) : null}
                {reel.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (reelMode && playingStoryId) {
                        audioRef.current?.pause();
                        setReelMode(false);
                        setPlayingStoryId(null);
                      } else if (reel[0]) {
                        playStory(reel[0], 0, true);
                      }
                    }}
                    className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center gap-2 rounded-full bg-[#F26E22] px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-[#FF8238]"
                  >
                    {reelMode && playingStoryId ? (
                      <>
                        <Pause className="h-4 w-4" aria-hidden="true" />
                        <span>{t("tripPauseReel")}</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        <span>{t("tripPlayReel")}</span>
                      </>
                    )}
                  </button>
                ) : null}
              </div>
            </div>

            {error ? (
              <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
                {error}
              </div>
            ) : null}

            <div className="mt-10 grid gap-8 lg:grid-cols-2">
              {photos.map((photo) => (
                <article
                  key={photo.id}
                  className="archival-card overflow-hidden rounded-[28px]"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    {photo.signed_url ? (
                      <img
                        src={photo.signed_url}
                        alt={photo.scene_caption ?? photo.occasion ?? "Family photo"}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ArchivalPlaceholder
                        hint={photo.occasion ?? photo.coarse_location ?? trip.title}
                        label={photo.occasion ?? "Archival Photo"}
                      />
                    )}
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#121436]/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                      <Users className="h-3 w-3 text-[#F5C451]" aria-hidden="true" />
                      {photo.stories.length}{" "}
                      {photo.stories.length === 1 ? t("tripsVoice") : t("tripsVoices")}
                    </span>
                  </div>

                  <div className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-editorial text-xl font-semibold">
                        {photo.occasion ?? photo.fuzzy_date ?? "Memory"}
                      </h2>
                      {canEdit && photo.stories.length >= 2 ? (
                        <button
                          type="button"
                          onClick={() => handleCombine(photo.id)}
                          disabled={combiningId === photo.id}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#F26E22]/35 bg-[#FFF5ED] px-3 py-1 text-xs font-semibold text-[#B94A0F] hover:bg-[#F26E22] hover:text-white disabled:opacity-60"
                        >
                          {combiningId === photo.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                          ) : (
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>
                            {photo.combined_summary
                              ? t("tripRefreshCombined")
                              : t("tripCombineBtn")}
                          </span>
                        </button>
                      ) : null}
                    </div>

                    {photo.scene_caption ? (
                      <p className="mt-1.5 text-xs italic text-[#525878]">
                        {photo.scene_caption}
                      </p>
                    ) : null}

                    {photo.combined_summary ? (
                      <div className="mt-4 rounded-2xl border border-[#F5C451]/60 bg-[#FFFBF0] p-4">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8A6200]">
                          {t("tripCombinedLabel")}
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#171A3D]">
                          {photo.combined_summary.combined_text}
                        </p>
                      </div>
                    ) : null}

                    <div className="mt-4 space-y-3">
                      {photo.stories.map((story) => {
                        const isPlaying = playingStoryId === story.id;
                        return (
                          <div
                            key={story.id}
                            className="rounded-2xl border border-[#171A3D]/10 bg-[#FAF7F2] p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#171A3D] text-white">
                                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                                </span>
                                <div>
                                  <div className="text-xs font-semibold text-[#171A3D]">
                                    {story.speaker_name}
                                  </div>
                                  <div className="text-[10px] text-[#525878]">
                                    {story.source_lang} · {formatDurationMs(story.duration_ms)} ·{" "}
                                    <span
                                      className={
                                        story.is_sample || story.is_ai_audio
                                          ? "font-semibold text-[#C94B1A]"
                                          : "font-semibold text-emerald-700"
                                      }
                                    >
                                      {story.is_sample || story.is_ai_audio
                                        ? t("tripSampleVoice")
                                        : t("tripOriginalVoice")}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <Link
                                  href={`/memory/${story.id}/card`}
                                  title={t("addPrintPostcard")}
                                  className="inline-flex items-center gap-1 rounded-full border border-[#171A3D]/15 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#171A3D] hover:border-[#F26E22]"
                                >
                                  <QrCode className="h-3 w-3" aria-hidden="true" />
                                  {t("tripCard")}
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => playStory(story, 0, false)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#171A3D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#F26E22]"
                                >
                                  {isPlaying ? (
                                    <>
                                      <Pause className="h-3 w-3" aria-hidden="true" />
                                      {t("tripPause")}
                                    </>
                                  ) : (
                                    <>
                                      <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                                      {t("tripPlay")}
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            {story.transcript_clean || story.transcript_raw ? (
                              <p className="mt-2.5 text-xs leading-relaxed text-[#171A3D]">
                                {story.transcript_clean || story.transcript_raw}
                              </p>
                            ) : null}

                            {story.segments.length > 0 ? (
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {story.segments.map((seg) => (
                                  <button
                                    key={seg.id}
                                    type="button"
                                    onClick={() => playStory(story, seg.start_ms, false)}
                                    className="cursor-pointer rounded-full border border-[#F26E22]/30 bg-white px-2.5 py-1 text-[10px] font-medium text-[#B94A0F] hover:bg-[#F26E22] hover:text-white"
                                  >
                                    {formatDurationMs(seg.start_ms)} · {seg.summary_tag}
                                    {seg.timestamp_source === "estimated"
                                      ? ` (${t("tripEstimatedLabel")})`
                                      : ""}
                                  </button>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
