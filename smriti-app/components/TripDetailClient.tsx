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
  RefreshCw,
  Sparkles,
  Square,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { invalidateCachePrefix } from "@/lib/client/cache";
import { formatDurationMs } from "@/lib/client/session";
import type {
  CombinedStorySummaryRow,
  FamilyRole,
  HydratedStory,
  PhotoRow,
  TripRow,
} from "@/lib/types";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";
import { DataLoading } from "./AppLoading";
import { FloatingNav } from "./FloatingNav";
import { useLanguage } from "./LanguageProvider";
import { useToast } from "./ToastProvider";

interface TripPhoto extends PhotoRow {
  signed_url: string | null;
  stories: HydratedStory[];
  combined_summary: CombinedStorySummaryRow | null;
}

export function TripDetailClient({ tripId }: { tripId: string }) {
  const { t, lang } = useLanguage();
  const { showToast } = useToast();
  const [trip, setTrip] = useState<TripRow | null>(null);
  const [photos, setPhotos] = useState<TripPhoto[]>([]);
  const [reel, setReel] = useState<HydratedStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewerRole, setViewerRole] = useState<FamilyRole>("listener");
  const [viewerMemberId, setViewerMemberId] = useState<string | null>(null);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);
  const [combiningId, setCombiningId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Strict own-voice Replace Recording modal (ONLY speaker_member_id === viewerMemberId!)
  const [replacingStory, setReplacingStory] = useState<HydratedStory | null>(null);
  const [replacingBusy, setReplacingBusy] = useState(false);
  const replaceRecorder = useAudioRecorder({ initialMode: "tap", maxSeconds: 180 });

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
      setViewerRole(data.viewer_role ?? "listener");
      setViewerMemberId(data.viewer_member_id ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load trip.");
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    void loadTrip();
  }, [loadTrip]);

  const canEdit = viewerRole === "admin" || viewerRole === "contributor";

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

  const handleDeletePhoto = async (photo: TripPhoto) => {
    if (!window.confirm("Move this photo to 30-day recoverable Trash?")) return;
    setDeletingId(photo.id);
    setError(null);
    try {
      const res = await fetch(`/api/photos/${encodeURIComponent(photo.id)}/trash`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not remove photo.");
      invalidateCachePrefix("memories:");
      invalidateCachePrefix("trips:");
      invalidateCachePrefix("dashboard:");
      showToast("Moved to 30-day Trash", { tone: "info" });
      await loadTrip();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not remove photo.", { tone: "error" });
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteStory = async (story: HydratedStory) => {
    if (!window.confirm("Delete this voice recording permanently? Cached translations will also be purged.")) return;
    setDeletingId(story.id);
    setError(null);
    try {
      const res = await fetch(`/api/stories/${encodeURIComponent(story.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not delete voice recording.");
      if (playingStoryId === story.id) {
        audioRef.current?.pause();
        setPlayingStoryId(null);
      }
      invalidateCachePrefix("memories:");
      invalidateCachePrefix("trips:");
      invalidateCachePrefix("dashboard:");
      showToast("Voice recording deleted", { tone: "success" });
      await loadTrip();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not delete voice.", { tone: "error" });
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmitReplacementVoice = async () => {
    if (!replacingStory || !replaceRecorder.clip || !trip) return;
    setReplacingBusy(true);
    try {
      const signRes = await fetch("/api/uploads/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          family_id: trip.family_id,
          kind: "story",
          mime_type: replaceRecorder.clip.mimeType,
          extension: replaceRecorder.clip.extension,
          file_size_bytes: replaceRecorder.clip.blob.size,
        }),
      });
      const signData = await signRes.json();
      if (!signRes.ok || !signData.signed_url) {
        throw new Error(signData.error || "Could not prepare upload URL.");
      }

      const putRes = await fetch(signData.signed_url, {
        method: "PUT",
        headers: { "Content-Type": replaceRecorder.clip.mimeType },
        body: replaceRecorder.clip.blob,
      });
      if (!putRes.ok) throw new Error("Upload failed. Please retry.");

      const repRes = await fetch(`/api/stories/${encodeURIComponent(replacingStory.id)}/replace-audio`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audio_path: signData.storage_path,
          duration_ms: replaceRecorder.clip.durationMs,
          source_lang: lang,
        }),
      });
      const repData = await repRes.json();
      if (!repRes.ok) throw new Error(repData.error || "Could not replace voice recording.");

      // Re-run Sarvam processing on the fresh clip
      await fetch(`/api/stories/${encodeURIComponent(replacingStory.id)}/process`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }).catch(() => {});

      replaceRecorder.clearClip();
      setReplacingStory(null);
      invalidateCachePrefix("memories:");
      invalidateCachePrefix("dashboard:");
      showToast("Your voice recording was updated!", { tone: "success" });
      await loadTrip();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not replace voice.", { tone: "error" });
    } finally {
      setReplacingBusy(false);
    }
  };

  const playStory = (story: HydratedStory, jumpMs = 0, isReel = false) => {
    const audio = audioRef.current;
    if (!audio || !story.audio_url) return;
    if (playingStoryId === story.id && !audio.paused && jumpMs === 0) {
      audio.onloadedmetadata = null;
      audio.pause();
      setPlayingStoryId(null);
      setReelMode(false);
      return;
    }
    // Always reset previous playback & stale metadata handler before switching sources
    audio.onloadedmetadata = null;
    audio.pause();
    audio.currentTime = 0;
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

      {/* Replace Own Voice Modal */}
      {replacingStory ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="replace-voice-title"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#121324]/70 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] border border-[#171A3D]/15 bg-[#FCF9F3] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F26E22]">
                  Replace Your Voice Only
                </p>
                <h2 id="replace-voice-title" className="font-editorial mt-1 text-2xl font-semibold">
                  Re-record your story
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  replaceRecorder.clearClip();
                  setReplacingStory(null);
                }}
                className="cursor-pointer rounded-full border border-[#171A3D]/15 p-1.5"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-[#525878]">
              Only you can replace your own voice recording. Old cached translations are cleared automatically.
            </p>
            <div className="mt-5 flex flex-col items-center rounded-2xl bg-[#121436] p-5 text-white">
              <button
                type="button"
                onClick={() => {
                  if (replaceRecorder.state === "recording") replaceRecorder.stopRecording();
                  else void replaceRecorder.startRecording();
                }}
                className={`flex h-20 w-20 cursor-pointer items-center justify-center rounded-full shadow-lg ${
                  replaceRecorder.state === "recording" ? "bg-red-600 ring-8 ring-red-500/30" : "bg-[#F26E22]"
                }`}
              >
                {replaceRecorder.state === "recording" ? (
                  <Square className="h-7 w-7 fill-current" />
                ) : (
                  <Mic className="h-8 w-8" />
                )}
              </button>
              <span className="mt-2 font-mono text-xs">
                {replaceRecorder.state === "recording"
                  ? `${formatDurationMs(replaceRecorder.elapsedMs)} (${replaceRecorder.remainingSec}s left)`
                  : replaceRecorder.clip
                    ? `Ready (${formatDurationMs(replaceRecorder.clip.durationMs)})`
                    : "Tap to record replacement"}
              </span>
              {replaceRecorder.clip ? (
                <audio controls src={replaceRecorder.clip.objectUrl} className="mt-3 w-full" />
              ) : null}
            </div>
            <button
              type="button"
              disabled={!replaceRecorder.clip || replacingBusy}
              onClick={handleSubmitReplacementVoice}
              className="mt-4 inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#F26E22] text-sm font-semibold text-white disabled:opacity-55"
            >
              {replacingBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              <span>{replacingBusy ? "Updating…" : "Save Replacement Voice"}</span>
            </button>
          </div>
        </div>
      ) : null}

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
                      {trip.end_date && trip.end_date !== trip.start_date ? ` → ${trip.end_date}` : ""}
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
              {photos.map((photo) => {
                const canTrashPhoto =
                  viewerRole === "admin" ||
                  (viewerRole === "contributor" && photo.canonical_uploader_id === viewerMemberId);

                return (
                  <article key={photo.id} className="archival-card overflow-hidden rounded-[28px]">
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
                        <div className="flex flex-wrap items-center gap-1.5">
                          {canEdit ? (
                            <Link
                              href={`/add?mode=existing&photo_id=${encodeURIComponent(photo.id)}`}
                              className="inline-flex items-center gap-1 rounded-full border border-[#171A3D]/20 bg-white px-3 py-1 text-xs font-semibold text-[#171A3D] hover:border-[#F26E22]"
                            >
                              <Mic className="h-3 w-3 text-[#F26E22]" />
                              Add Voice
                            </Link>
                          ) : null}
                          {canTrashPhoto ? (
                            <button
                              type="button"
                              disabled={deletingId === photo.id}
                              onClick={() => handleDeletePhoto(photo)}
                              aria-label="Move photo to 30-day Trash"
                              title="Move photo to 30-day Trash"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          ) : null}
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
                      </div>

                      {photo.scene_caption ? (
                        <p className="mt-1.5 text-xs italic text-[#525878]">{photo.scene_caption}</p>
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
                        {photo.stories.length === 0 ? (
                          <div className="rounded-2xl border border-dashed border-[#171A3D]/20 bg-[#FAF7F2] p-4 text-center text-xs text-[#525878]">
                            No voice story added yet.{canEdit ? " Tap Add Voice above whenever you're ready." : ""}
                          </div>
                        ) : (
                          photo.stories.map((story) => {
                            const isPlaying = playingStoryId === story.id;
                            const isOwnStory = story.speaker_member_id === viewerMemberId;
                            const canDeleteStory = viewerRole === "admin" || isOwnStory;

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
                                        {isOwnStory ? " · You" : ""}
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

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {isOwnStory ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          replaceRecorder.clearClip();
                                          setReplacingStory(story);
                                        }}
                                        title="Replace your voice recording"
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#171A3D]/15 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#171A3D] hover:border-[#F26E22]"
                                      >
                                        <RefreshCw className="h-3 w-3 text-[#F26E22]" />
                                        Replace
                                      </button>
                                    ) : null}
                                    {canDeleteStory ? (
                                      <button
                                        type="button"
                                        disabled={deletingId === story.id}
                                        onClick={() => handleDeleteStory(story)}
                                        aria-label="Delete voice recording"
                                        title="Delete voice recording"
                                        className="inline-flex cursor-pointer items-center rounded-full border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    ) : null}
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
                          })
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
