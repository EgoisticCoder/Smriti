"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CopyCheck,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  Mic,
  QrCode,
  RotateCcw,
  Share2,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { fetchSessionInfo, formatDateShort, formatDurationMs } from "@/lib/client/session";
import { getLanguageConfig } from "@/lib/languages";
import { processImageBeforeUpload, type ProcessedPhoto } from "@/lib/media/imageProcess";
import { sliceAudioIntoWavChunks } from "@/lib/media/wavChunker";
import { buildReplyShareData } from "@/lib/share/whatsapp";
import type {
  FamilyRole,
  HydratedPhoto,
  HydratedTrip,
  MaskedFamilyMember,
  PhotoStoryRow,
  StarterLang,
} from "@/lib/types";
import { DataLoading } from "./AppLoading";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";
import { EmptyFamilyState } from "./EmptyFamilyState";
import { FloatingNav } from "./FloatingNav";
import { useLanguage } from "./LanguageProvider";
import { ShareActionCard } from "./ShareActionCard";
import { SiteLangSwitcher } from "./SiteLangSwitcher";
import { useToast } from "./ToastProvider";

type TabId = "studio" | "duplicates" | "trash" | "questions";

interface DuplicateReviewItem {
  uploaded_photo: HydratedPhoto;
  existing_photo: HydratedPhoto;
  distance: number | null;
}

interface QuestionItem {
  id: string;
  question_text: string | null;
  status: "open" | "answered";
  asker_name: string | null;
  target_name: string | null;
  created_at: string;
  answer_story: { id: string; audio_url: string | null; transcript_clean: string | null } | null;
}

export function AddStudioClient() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const isSeniorMode = searchParams.get("senior") === "1";
  const initialTab = (searchParams.get("tab") as TabId | null) ?? "studio";
  const preselectedTripId = searchParams.get("trip_id") ?? "";
  const preselectedPhotoId = searchParams.get("photo_id") ?? "";
  const preselectedMode = searchParams.get("mode") === "existing" ? "existing" : "new";

  const [tab, setTab] = useState<TabId>(
    ["studio", "duplicates", "trash", "questions"].includes(initialTab) ? initialTab : "studio"
  );
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [isSandboxFamily, setIsSandboxFamily] = useState(false);
  const [role, setRole] = useState<FamilyRole>("listener");
  const [viewerMemberId, setViewerMemberId] = useState<string | null>(null);
  const [members, setMembers] = useState<MaskedFamilyMember[]>([]);
  const [trips, setTrips] = useState<HydratedTrip[]>([]);
  const [photos, setPhotos] = useState<HydratedPhoto[]>([]);
  const [trashed, setTrashed] = useState<HydratedPhoto[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateReviewItem[]>([]);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [noFamily, setNoFamily] = useState(false);

  // Clean separation between:
  // (A) photoMode === "new" (upload new photo + optional selectedTripId — NEVER wiped when picking album!)
  // (B) photoMode === "existing" (attach voice story to an existing photo for multi-perspective!)
  const [photoMode, setPhotoMode] = useState<"new" | "existing">(preselectedPhotoId ? "existing" : preselectedMode);
  const [selectedTripId, setSelectedTripId] = useState<string>(preselectedTripId);
  const [processedPhoto, setProcessedPhoto] = useState<ProcessedPhoto | null>(null);
  const [existingPhotoId, setExistingPhotoId] = useState<string>(preselectedPhotoId);
  const [takenDate, setTakenDate] = useState<string>("");
  const [coarseLocation, setCoarseLocation] = useState("");
  const [occasion, setOccasion] = useState("");
  const [sourceLang, setSourceLang] = useState<StarterLang>(lang);
  const [speakerMemberId, setSpeakerMemberId] = useState("");
  const [duplicateAlert, setDuplicateAlert] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [draftStory, setDraftStory] = useState<PhotoStoryRow | null>(null);
  const [draftTranscript, setDraftTranscript] = useState("");
  const [draftPeople, setDraftPeople] = useState("");
  const [draftOccasion, setDraftOccasion] = useState("");
  const [draftFuzzyDate, setDraftFuzzyDate] = useState("");
  const [processingNote, setProcessingNote] = useState<string | null>(null);
  const [largeText, setLargeText] = useState(false);

  const [followUp, setFollowUp] = useState<{
    storyId: string;
    photoId: string | null;
    question: string;
  } | null>(null);
  const [followUpBusy, setFollowUpBusy] = useState(false);
  const [publishedStoryId, setPublishedStoryId] = useState<string | null>(null);

  const [qText, setQText] = useState("");
  const [qTargetId, setQTargetId] = useState("");
  const [answeringQId, setAnsweringQId] = useState<string | null>(null);
  const [createdReplyLink, setCreatedReplyLink] = useState<{
    questionText: string;
    link: string;
  } | null>(null);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Supports longer stories up to 3 minutes (180s) — auto-sliced into 28s WAV clips & sent to Sarvam Dictate in parallel!
  const recorder = useAudioRecorder({ initialMode: "tap", maxSeconds: 180 });

  useEffect(() => setSourceLang(lang), [lang]);
  useEffect(() => {
    if (preselectedTripId) setSelectedTripId(preselectedTripId);
  }, [preselectedTripId]);

  const loadWorkspace = useCallback(async (fid: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/memories?family_id=${fid}&include_trash=1`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setRole(data.viewer_member?.role ?? "listener");
      setViewerMemberId(data.viewer_member?.id ?? null);
      setIsSandboxFamily(Boolean(data.family?.is_sandbox));
      setSpeakerMemberId((prev) => prev || data.viewer_member?.id || "");
      setMembers(data.members ?? []);
      setTrips(data.trips ?? []);
      setPhotos(data.photos ?? []);
      setTrashed(data.trashed_photos ?? []);
      setDuplicates(data.duplicate_reviews ?? []);
      setQuestions(data.questions ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      setLargeText(isSeniorMode || window.localStorage.getItem("smriti_large_text") === "1");
    } catch {
      // ignore
    }
    fetchSessionInfo()
      .then((info) => {
        if (!info?.activeFamilyId) {
          setNoFamily(true);
          setLoading(false);
          return;
        }
        setFamilyId(info.activeFamilyId);
        void loadWorkspace(info.activeFamilyId);
      })
      .catch(() => {
        setNoFamily(true);
        setLoading(false);
      });
  }, [isSeniorMode, loadWorkspace]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrMsg(null);
    setDuplicateAlert(null);
    try {
      const processed = await processImageBeforeUpload(file);
      // KEEP selectedTripId intact when choosing a new photo!
      setPhotoMode("new");
      setProcessedPhoto(processed);
      if (processed.detectedTakenAt) {
        setTakenDate(processed.detectedTakenAt.slice(0, 10));
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not process photo.");
    }
  };

  const uploadViaSignedUrl = async (
    fid: string,
    kind: "photo" | "story",
    blob: Blob,
    mimeType: string,
    extension: string
  ): Promise<string> => {
    const signRes = await fetch("/api/uploads/sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        family_id: fid,
        kind,
        mime_type: mimeType,
        extension,
        file_size_bytes: blob.size,
      }),
    });
    const signData = await signRes.json();
    if (!signRes.ok || !signData.signed_url) {
      throw new Error(signData.error || "Could not obtain signed upload URL.");
    }
    const putRes = await fetch(signData.signed_url, {
      method: "PUT",
      headers: { "Content-Type": mimeType },
      body: blob,
    });
    if (!putRes.ok) {
      throw new Error("Direct upload to private storage failed. Please retry.");
    }
    return signData.storage_path as string;
  };

  const transcribeLongClipInParallel = async (
    fid: string,
    blob: Blob
  ): Promise<{
    transcript_raw: string;
    transcript_clean: string;
    detected_lang: string;
    duration_ms: number;
    segments: Array<{ start_ms: number; end_ms: number; text: string }>;
  }> => {
    setStatusMsg(t("addSplittingProgress"));
    const { chunks, totalDurationMs } = await sliceAudioIntoWavChunks(blob, 28);

    const results = await Promise.all(
      chunks.map(async (chunk) => {
        const form = new FormData();
        form.append("family_id", fid);
        form.append("chunk_index", String(chunk.index));
        form.append("offset_ms", String(chunk.offsetMs));
        form.append("audio", chunk.blob, `chunk-${chunk.index}.wav`);
        const res = await fetch("/api/transcribe/chunk", { method: "POST", body: form });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || `Clip ${chunk.index + 1} failed.`);
        return {
          chunk,
          data: json as {
            text: string;
            transcript_raw: string;
            detected_lang: string;
            segments: Array<{ start_ms: number; end_ms: number; text: string }>;
          },
        };
      })
    );

    const ordered = results.sort((a, b) => a.chunk.index - b.chunk.index);
    const transcriptRaw = ordered
      .map((r) => r.data.transcript_raw || r.data.text)
      .filter(Boolean)
      .join(" ")
      .trim();
    const transcriptClean = ordered
      .map((r) => r.data.text || r.data.transcript_raw)
      .filter(Boolean)
      .join(" ")
      .trim();
    const detectedLang =
      ordered.find((r) => /^[a-z]{2}-IN$/i.test(r.data.detected_lang))?.data.detected_lang ||
      sourceLang;

    const segments = ordered.flatMap(({ chunk, data }) =>
      data.segments && data.segments.length > 0
        ? data.segments
        : (data.text || data.transcript_raw).trim()
          ? [
              {
                start_ms: chunk.offsetMs,
                end_ms: chunk.offsetMs + chunk.durationMs,
                text: (data.text || data.transcript_raw).trim(),
              },
            ]
          : []
    );

    return {
      transcript_raw: transcriptRaw,
      transcript_clean: transcriptClean,
      detected_lang: detectedLang,
      duration_ms: totalDurationMs,
      segments,
    };
  };

  const handleUploadAndProcess = async () => {
    if (!familyId) return;
    const hasNewPhoto = photoMode === "new" && Boolean(processedPhoto);
    const hasExistingPhoto = photoMode === "existing" && Boolean(existingPhotoId);

    if (!hasNewPhoto && !hasExistingPhoto && !recorder.clip) {
      setErrMsg("Add a photo, select an existing photo, or record a voice story first.");
      return;
    }

    setErrMsg(null);
    setStatusMsg(null);
    setProcessingNote(null);
    setSubmitting(true);

    try {
      let targetPhotoId: string | null = hasExistingPhoto ? existingPhotoId : null;

      if (hasNewPhoto && processedPhoto) {
        setStatusMsg("Uploading cleaned photo…");
        const photoPath = await uploadViaSignedUrl(
          familyId,
          "photo",
          processedPhoto.blob,
          "image/jpeg",
          "jpg"
        );
        const initRes = await fetch("/api/photos/init", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            family_id: familyId,
            storage_path: photoPath,
            trip_id: selectedTripId || null,
            width: processedPhoto.width,
            height: processedPhoto.height,
            file_size_bytes: processedPhoto.fileSizeBytes,
            phash: processedPhoto.phash,
            taken_at: takenDate ? `${takenDate}T12:00:00Z` : null,
            coarse_location: coarseLocation.trim() || null,
            occasion: occasion.trim() || null,
            confirm_immediately: !recorder.clip,
          }),
        });
        const initData = await initRes.json();
        if (!initRes.ok) {
          throw new Error(initData.error || "Could not initialize photo.");
        }
        targetPhotoId = initData.photo.id;
        if (initData.duplicate) {
          setDuplicateAlert(
            `Heads up: this looks very similar to a photo already in your album. Admins can compare and merge both safely in the Similar Photos tab.`
          );
        }
      }

      if (recorder.clip) {
        const isLongClip = recorder.clip.durationMs > 29_000;
        setStatusMsg("Uploading voice memory securely…");
        const [audioPath, preTranscribed] = await Promise.all([
          uploadViaSignedUrl(
            familyId,
            "story",
            recorder.clip.blob,
            recorder.clip.mimeType,
            recorder.clip.extension
          ),
          isLongClip
            ? transcribeLongClipInParallel(familyId, recorder.clip.blob).catch((err) => {
                console.warn("[smriti:parallel-chunk-warn]", err);
                return undefined;
              })
            : Promise.resolve(undefined),
        ]);

        const storyRes = await fetch("/api/stories/init", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            family_id: familyId,
            audio_path: audioPath,
            photo_id: targetPhotoId,
            trip_id: selectedTripId || null,
            duration_ms: preTranscribed?.duration_ms ?? recorder.clip.durationMs,
            source_lang: preTranscribed?.detected_lang ?? sourceLang,
            speaker_member_id: speakerMemberId || undefined,
          }),
        });
        const storyData = await storyRes.json();
        if (!storyRes.ok) {
          throw new Error(storyData.error || "Could not save draft story.");
        }

        const createdStory = storyData.story as PhotoStoryRow;
        setDraftStory(createdStory);
        setStatusMsg("Creating captions, tags & jump-in segments…");

        const procRes = await fetch(`/api/stories/${createdStory.id}/process`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(preTranscribed ? { pre_transcribed: preTranscribed } : {}),
        });
        const procData = await procRes.json();
        if (procRes.ok && procData.story) {
          const s = procData.story as PhotoStoryRow;
          setDraftStory(s);
          setDraftTranscript(s.transcript_clean || s.transcript_raw || "");
          setDraftPeople((s.people ?? []).join(", "));
          setDraftOccasion(s.occasion || occasion || "");
          setDraftFuzzyDate(s.fuzzy_date || "");
          if (procData.steps?.transcription === "failed") {
            setProcessingNote(
              `Note: Dictate could not transcribe automatically (${procData.steps.transcription_error}). You can edit the transcript manually and still confirm.`
            );
          } else {
            setProcessingNote("AI draft ready! Review details below and confirm to publish.");
          }
        } else {
          setProcessingNote(
            procData.error || "AI processing deferred. You can retry or confirm manually below."
          );
        }
        recorder.clearClip();
      } else {
        setStatusMsg(
          selectedTripId
            ? "Photo saved directly into your selected album! Add another below anytime."
            : "Photo saved to archive!"
        );
        // KEEP selectedTripId AND photoMode="new" so adding more photos to the same album stays effortless!
        setProcessedPhoto(null);
        await loadWorkspace(familyId);
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftStory || !familyId) return;
    setSubmitting(true);
    setErrMsg(null);
    try {
      const res = await fetch(`/api/stories/${draftStory.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirm: true,
          transcript_clean: draftTranscript.trim() || null,
          people: draftPeople
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean),
          occasion: draftOccasion.trim() || null,
          fuzzy_date: draftFuzzyDate.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not confirm story.");
      const confirmedId = draftStory.id;
      const confirmedPhotoId = draftStory.photo_id;
      setPublishedStoryId(confirmedId);
      setDraftStory(null);
      setProcessedPhoto(null);
      setStatusMsg("Memory confirmed and now live in Calendar, Trips & Easy Listen Mode!");
      await loadWorkspace(familyId);

      setFollowUpBusy(true);
      try {
        const fuRes = await fetch(`/api/stories/${confirmedId}/follow-up`, { method: "POST" });
        if (fuRes.ok) {
          const fuData = await fuRes.json();
          if (fuData.question) {
            setFollowUp({
              storyId: confirmedId,
              photoId: confirmedPhotoId,
              question: fuData.question,
            });
          }
        }
      } catch {
        // non-blocking
      } finally {
        setFollowUpBusy(false);
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Confirmation failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveDuplicate = async (
    photoId: string,
    action: "merge" | "keep_separate",
    canonicalId?: string
  ) => {
    if (!familyId) return;
    setErrMsg(null);
    const res = await fetch(`/api/photos/${photoId}/resolve-duplicate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, canonical_photo_id: canonicalId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrMsg(data.error || "Could not resolve duplicate.");
      return;
    }
    setStatusMsg(
      action === "merge"
        ? "Photos merged! Both credits & stories kept; extra copy moved to 30-day Trash."
        : "Marked as separate memories."
    );
    await loadWorkspace(familyId);
  };

  const handleRestoreTrash = async (photoId: string) => {
    if (!familyId) return;
    const res = await fetch(`/api/photos/${photoId}/restore`, { method: "POST" });
    if (res.ok) {
      setStatusMsg("Photo restored from 30-day Trash.");
      await loadWorkspace(familyId);
    }
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) return;
    setErrMsg(null);
    setCreatedReplyLink(null);
    const textSnap = qText.trim();
    const res = await fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        family_id: familyId,
        question_text: textSnap,
        target_member_id: qTargetId || null,
        issue_reply_link: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrMsg(data.error || "Could not create question.");
      return;
    }
    setQText("");
    if (data.reply_link) {
      setCreatedReplyLink({ questionText: textSnap, link: data.reply_link });
    }
    await loadWorkspace(familyId);
  };

  const handleOpenReplyForQuestion = async (q: QuestionItem, openNow: boolean) => {
    setAnsweringQId(q.id);
    try {
      const res = await fetch(`/api/questions/${encodeURIComponent(q.id)}/reply-link`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create reply link.");
      if (openNow && data.reply_path) {
        router.push(data.reply_path);
        return;
      }
      setCreatedReplyLink({
        questionText: q.question_text || "Family memory question",
        link: data.reply_link,
      });
      showToast("48h reply link ready!", { tone: "success" });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not open reply.", { tone: "error" });
    } finally {
      setAnsweringQId(null);
    }
  };

  const isEditor = role === "admin" || role === "contributor";
  const selectedTripTitle = trips.find((tr) => tr.id === selectedTripId)?.title ?? null;

  return (
    <div
      className={`min-h-screen bg-[#FAF7F2] pb-28 text-[#171A3D] xl:pb-20 ${
        largeText || isSeniorMode ? "smriti-large-text" : ""
      }`}
    >
      {isSeniorMode ? (
        <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 pt-5 sm:px-6">
          <span className="font-editorial text-2xl font-semibold">
            Smriti · {getLanguageConfig(lang).ui.addStory}
          </span>
          <div className="flex items-center gap-2">
            <SiteLangSwitcher tone="sage" />
            <Link
              href="/senior"
              className="rounded-full border border-[#171A3D]/15 bg-white px-4 py-2 text-sm font-semibold"
            >
              {t("seniorBackHome")}
            </Link>
          </div>
        </header>
      ) : (
        <FloatingNav tone="editorial" />
      )}
      <main className="mx-auto max-w-6xl px-4 pt-28 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#F26E22]">
              {t("addKicker")}
            </span>
            <h1 className="font-editorial mt-1.5 text-4xl font-semibold sm:text-5xl">
              {t("addHeading")}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLargeText((prev) => {
                  const next = !prev;
                  try {
                    window.localStorage.setItem("smriti_large_text", next ? "1" : "0");
                  } catch {
                    // ignore
                  }
                  return next;
                });
              }}
              aria-pressed={largeText}
              aria-label="Toggle large text"
              className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-extrabold ${
                largeText
                  ? "border-[#171A3D] bg-[#171A3D] text-white"
                  : "border-[#171A3D]/20 bg-white text-[#171A3D]"
              }`}
            >
              A+
            </button>
            <div className="flex flex-wrap gap-1.5 rounded-full border border-[#171A3D]/12 bg-white p-1 shadow-sm">
              {(
                [
                  { id: "studio", label: t("addTabStudio") },
                  { id: "duplicates", label: `${t("addTabDuplicates")} (${duplicates.length})` },
                  { id: "trash", label: `${t("addTabTrash")} (${trashed.length})` },
                  {
                    id: "questions",
                    label: `${t("addTabQuestions")} (${questions.filter((q) => q.status === "open").length})`,
                  },
                ] as const
              ).map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setTab(tabItem.id)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    tab === tabItem.id
                      ? "bg-[#171A3D] text-white"
                      : "text-[#525878] hover:text-[#171A3D]"
                  }`}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {noFamily ? (
          <EmptyFamilyState />
        ) : loading ? (
          <DataLoading label={t("loadingStudio")} />
        ) : (
          <>
            {errMsg ? (
              <div role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
                {errMsg}
              </div>
            ) : null}
            {statusMsg ? (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
                <span>{statusMsg}</span>
                {publishedStoryId ? (
                  <Link
                    href={`/memory/${publishedStoryId}/card`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#171A3D] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("addPrintPostcard")}
                  </Link>
                ) : null}
              </div>
            ) : null}
            {followUpBusy ? (
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-[#171A3D]/10 bg-white px-4 py-3 text-xs text-[#525878]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F26E22]" />
                <span>{t("addProcessing")}</span>
              </div>
            ) : null}
            {followUp ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#F5C451] bg-[#FFFBF0] p-5">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8A6200]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t("addFollowUpBadge")}</span>
                  </div>
                  <p className="font-editorial text-2xl text-[#171A3D]">
                    &ldquo;{followUp.question}&rdquo;
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTab("studio");
                      if (followUp.photoId) {
                        setPhotoMode("existing");
                        setExistingPhotoId(followUp.photoId);
                      }
                      recorder.clearClip();
                      setFollowUp(null);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#F26E22] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#FF8238]"
                  >
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("addRecordReply")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFollowUp(null)}
                    className="cursor-pointer rounded-full border border-[#171A3D]/20 bg-white px-4 py-2.5 text-xs font-semibold"
                  >
                    {t("addDismiss")}
                  </button>
                </div>
              </div>
            ) : null}
            {duplicateAlert ? (
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-[#F26E22]/35 bg-[#FFF5ED] px-4 py-3 text-sm text-[#9A3A06]">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{duplicateAlert}</span>
              </div>
            ) : null}

            {!isEditor && tab !== "questions" ? (
              <div className="mt-6 rounded-2xl border border-[#F5C451]/60 bg-[#FFFBF0] p-5 text-sm text-[#8A6200]">
                {t("addRoleListenerWarn")}
              </div>
            ) : null}

            {/* TAB 1: RECORD & UPLOAD */}
            {tab === "studio" && isEditor ? (
              <div className="mt-8 grid gap-6 lg:grid-cols-12">
                <section className="archival-card rounded-[28px] p-6 lg:col-span-6">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F26E22]">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    <span>{t("addStep1")}</span>
                  </div>

                  {/* Clean Album / Trip Selector — NEVER removes your chosen photo! */}
                  <div className="mt-4 rounded-2xl border border-[#171A3D]/10 bg-[#FAF7F2] p-3.5">
                    <label className="block text-xs font-semibold text-[#171A3D]">
                      {t("addAlbumLabel")}
                      <select
                        value={selectedTripId}
                        onChange={(e) => setSelectedTripId(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[#171A3D]/15 bg-white px-3 py-2 text-sm focus:border-[#F26E22] focus:outline-none"
                      >
                        <option value="">{t("addNoAlbum")}</option>
                        {trips.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            {tr.title} ({tr.photo_count} {t("tripsPhotosCount")})
                          </option>
                        ))}
                      </select>
                    </label>
                    <p className="mt-1 text-[11px] text-[#525878]">
                      {selectedTripTitle ? `✓ ${selectedTripTitle} — ` : ""}
                      {t("addAlbumStayNote")}
                    </p>
                  </div>

                  {/* Explicit 2-way toggle: Upload New Photo vs Add Voice to Existing Photo */}
                  <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-full bg-[#F2ECE3] p-1 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setPhotoMode("new")}
                      className={`cursor-pointer rounded-full py-2 transition ${
                        photoMode === "new"
                          ? "bg-[#171A3D] text-white shadow-sm"
                          : "text-[#525878]"
                      }`}
                    >
                      {t("addModeNewPhoto")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoMode("existing")}
                      className={`cursor-pointer rounded-full py-2 transition ${
                        photoMode === "existing"
                          ? "bg-[#171A3D] text-white shadow-sm"
                          : "text-[#525878]"
                      }`}
                    >
                      {t("addModeExistingPhoto")}
                    </button>
                  </div>

                  {photoMode === "new" ? (
                    <>
                      <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#171A3D]/20 bg-[#FAF7F2] px-4 py-7 text-center transition hover:border-[#F26E22]">
                        <Upload className="h-7 w-7 text-[#F26E22]" aria-hidden="true" />
                        <span className="mt-2 text-sm font-semibold text-[#171A3D]">
                          {t("addChoosePhoto")}
                        </span>
                        <span className="mt-1 text-xs text-[#525878]">{t("addPhotoHint")}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/heic"
                          onChange={handleFileChange}
                          className="sr-only"
                        />
                      </label>

                      {processedPhoto ? (
                        <div className="mt-4 overflow-hidden rounded-2xl border border-[#171A3D]/12 bg-white p-3">
                          <img
                            src={processedPhoto.previewDataUrl}
                            alt="Selected upload preview"
                            className="aspect-[16/10] w-full rounded-xl object-cover"
                          />
                          <div className="mt-2 flex flex-wrap justify-between gap-2 text-[11px] text-[#525878]">
                            <span>
                              {processedPhoto.width}×{processedPhoto.height} ·{" "}
                              {Math.round(processedPhoto.fileSizeBytes / 1024)} KB · GPS ✓
                            </span>
                            {selectedTripTitle ? (
                              <span className="font-semibold text-[#C94B1A]">
                                → {selectedTripTitle}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <div className="mt-4">
                      <label className="block text-xs font-medium text-[#525878]">
                        {t("addExistingPhotoLabel")}
                        <select
                          value={existingPhotoId}
                          onChange={(e) => setExistingPhotoId(e.target.value)}
                          className="mt-1.5 w-full rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] px-3.5 py-2.5 text-sm focus:border-[#F26E22] focus:outline-none"
                        >
                          <option value="">— Select photo —</option>
                          {photos.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.occasion ?? p.coarse_location ?? "Untitled"} ({p.stories.length}{" "}
                              {t("tripsVoices")})
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <label className="text-xs font-medium text-[#525878]">
                      {t("addDateLabel")}
                      <input
                        type="date"
                        value={takenDate}
                        onChange={(e) => setTakenDate(e.target.value)}
                        className="mt-1 w-full rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#F26E22] focus:outline-none"
                      />
                    </label>
                    <label className="text-xs font-medium text-[#525878]">
                      {t("addLocationLabel")}
                      <input
                        value={coarseLocation}
                        onChange={(e) => setCoarseLocation(e.target.value)}
                        placeholder="e.g., Puri, Odisha"
                        className="mt-1 w-full rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#F26E22] focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="mt-3 block text-xs font-medium text-[#525878]">
                    {t("addOccasionLabel")}
                    <input
                      value={occasion}
                      onChange={(e) => setOccasion(e.target.value)}
                      placeholder="e.g., Kharagpur station midnight chai"
                      className="mt-1 w-full rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#F26E22] focus:outline-none"
                    />
                  </label>
                </section>

                <section className="archival-card rounded-[28px] p-6 lg:col-span-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F26E22]">
                      <Mic className="h-4 w-4" aria-hidden="true" />
                      <span>{t("addStep2")}</span>
                    </div>
                    <div className="flex gap-1 rounded-full bg-[#F2ECE3] p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => recorder.setMode("tap")}
                        className={`cursor-pointer rounded-full px-2.5 py-0.5 font-medium ${
                          recorder.mode === "tap" ? "bg-white text-[#171A3D] shadow-sm" : "text-[#525878]"
                        }`}
                      >
                        {t("addTapBtn")}
                      </button>
                      <button
                        type="button"
                        onClick={() => recorder.setMode("hold")}
                        className={`cursor-pointer rounded-full px-2.5 py-0.5 font-medium ${
                          recorder.mode === "hold" ? "bg-white text-[#171A3D] shadow-sm" : "text-[#525878]"
                        }`}
                      >
                        {t("addHoldBtn")}
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[#171A3D]/10 bg-[#FAF7F2] px-3 py-2 text-xs text-[#525878]">
                      <strong className="text-[#171A3D]">
                        {getLanguageConfig(sourceLang).shortLabel} ·{" "}
                        {getLanguageConfig(sourceLang).nativeName}
                      </strong>{" "}
                      — {t("addSpokenLangNote")}
                    </div>
                    <label className="text-xs font-medium text-[#525878]">
                      {t("addSpeakerLabel")}
                      <select
                        value={speakerMemberId}
                        onChange={(e) => setSpeakerMemberId(e.target.value)}
                        className="mt-1 w-full rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#F26E22] focus:outline-none"
                      >
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.display_name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="mt-5 flex flex-col items-center rounded-3xl border border-[#171A3D]/10 bg-[#121436] p-6 text-white">
                    <button
                      type="button"
                      onClick={() => {
                        if (recorder.mode === "tap") {
                          if (recorder.state === "recording") recorder.stopRecording();
                          else void recorder.startRecording();
                        }
                      }}
                      onPointerDown={(e) => {
                        if (recorder.mode === "hold") {
                          e.preventDefault();
                          if (recorder.state !== "recording") void recorder.startRecording();
                        }
                      }}
                      onPointerUp={() => {
                        if (recorder.mode === "hold" && recorder.state === "recording") {
                          recorder.stopRecording();
                        }
                      }}
                      onPointerCancel={() => {
                        if (recorder.mode === "hold" && recorder.state === "recording") {
                          recorder.stopRecording();
                        }
                      }}
                      className={`flex h-24 w-24 cursor-pointer select-none items-center justify-center rounded-full shadow-xl transition ${
                        recorder.mode === "hold" ? "touch-none" : ""
                      } ${
                        recorder.state === "recording"
                          ? "scale-105 bg-red-600 ring-8 ring-red-500/30"
                          : "bg-[#F26E22] hover:bg-[#FF8238]"
                      }`}
                      aria-label={recorder.state === "recording" ? "Stop recording" : "Start recording"}
                    >
                      {recorder.state === "recording" ? (
                        <Square className="h-8 w-8 fill-current" aria-hidden="true" />
                      ) : (
                        <Mic className="h-9 w-9" aria-hidden="true" />
                      )}
                    </button>

                    <div className="mt-3 text-center font-mono text-sm">
                      {recorder.state === "recording"
                        ? `${t("addRecordingLeft")} ${formatDurationMs(recorder.elapsedMs)} (${recorder.remainingSec}s left)`
                        : recorder.clip
                          ? `${formatDurationMs(recorder.clip.durationMs)}${
                              recorder.clip.durationMs > 29_000
                                ? ` · ~${Math.ceil(recorder.clip.durationMs / 28_000)} clips`
                                : ""
                            }`
                          : recorder.mode === "hold"
                            ? t("addHoldToRecord")
                            : t("addTapToRecord")}
                    </div>

                    <div className="mt-3 h-2 w-full max-w-xs overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-[#F5C451] transition-all duration-75"
                        style={{
                          width: `${
                            recorder.state === "recording" ? Math.max(6, recorder.audioLevel * 100) : 0
                          }%`,
                        }}
                      />
                    </div>

                    {recorder.errorMessage ? (
                      <p className="mt-3 text-center text-xs text-[#FFD1BA]">
                        {recorder.errorMessage}
                      </p>
                    ) : null}

                    {recorder.clip ? (
                      <div className="mt-4 flex w-full flex-col items-center gap-2">
                        <audio controls src={recorder.clip.objectUrl} className="w-full" />
                        <button
                          type="button"
                          onClick={recorder.clearClip}
                          className="cursor-pointer text-xs text-[#FAF7F2]/75 underline hover:text-white"
                        >
                          {t("addDiscard")}
                        </button>
                      </div>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={handleUploadAndProcess}
                    disabled={
                      submitting ||
                      ((photoMode === "new" ? !processedPhoto : !existingPhotoId) && !recorder.clip)
                    }
                    className="mt-5 inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#F26E22] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#FF8238] disabled:opacity-55"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>{t("addProcessing")}</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {photoMode === "new" && processedPhoto && !recorder.clip
                            ? "Save Photo (Add Voice Later)"
                            : t("addSaveProcess")}
                        </span>
                      </>
                    )}
                  </button>

                  {draftStory ? (
                    <form
                      onSubmit={handleConfirmDraft}
                      className="mt-6 space-y-3 rounded-2xl border border-[#F5C451]/60 bg-[#FFFBF0] p-4"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#8A6200]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>{t("addConfirmTitle")}</span>
                      </div>
                      {processingNote ? (
                        <p className="text-xs text-[#525878]">{processingNote}</p>
                      ) : null}
                      <textarea
                        rows={4}
                        value={draftTranscript}
                        onChange={(e) => setDraftTranscript(e.target.value)}
                        placeholder="Transcript (editable)…"
                        className="w-full rounded-xl border border-[#171A3D]/15 bg-white p-2.5 text-sm focus:border-[#F26E22] focus:outline-none"
                      />
                      <div className="grid gap-2 sm:grid-cols-3">
                        <input
                          value={draftPeople}
                          onChange={(e) => setDraftPeople(e.target.value)}
                          placeholder="People"
                          className="rounded-xl border border-[#171A3D]/15 bg-white px-3 py-2 text-xs"
                        />
                        <input
                          value={draftOccasion}
                          onChange={(e) => setDraftOccasion(e.target.value)}
                          placeholder="Occasion"
                          className="rounded-xl border border-[#171A3D]/15 bg-white px-3 py-2 text-xs"
                        />
                        <input
                          value={draftFuzzyDate}
                          onChange={(e) => setDraftFuzzyDate(e.target.value)}
                          placeholder="Fuzzy date"
                          className="rounded-xl border border-[#171A3D]/15 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#171A3D] py-2.5 text-xs font-semibold text-white hover:bg-[#23275E]"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>{t("addConfirmBtn")}</span>
                      </button>
                    </form>
                  ) : null}
                </section>
              </div>
            ) : null}

            {/* TAB 2: DUPLICATE REVIEW QUEUE */}
            {tab === "duplicates" ? (
              <section className="mt-8 space-y-5">
                {duplicates.length === 0 ? (
                  <div className="archival-card rounded-3xl p-10 text-center">
                    <CopyCheck className="mx-auto h-8 w-8 text-emerald-700" aria-hidden="true" />
                    <h2 className="font-editorial mt-3 text-2xl font-semibold">
                      {t("addNoDupesTitle")}
                    </h2>
                    <p className="mt-1 text-sm text-[#525878]">{t("addNoDupesBody")}</p>
                  </div>
                ) : (
                  duplicates.map((item) => (
                    <div key={item.uploaded_photo.id} className="archival-card rounded-[28px] p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                        <span className="rounded-full bg-[#FFF5ED] px-3 py-1 text-xs font-semibold text-[#B94A0F]">
                          {(item.distance ?? 10) <= 6 ? "Likely same photo" : "Possible match"}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleResolveDuplicate(item.uploaded_photo.id, "merge")}
                            className="cursor-pointer rounded-full bg-[#F26E22] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#FF8238]"
                          >
                            Merge &amp; Keep Both Credits
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleResolveDuplicate(item.uploaded_photo.id, "keep_separate")
                            }
                            className="cursor-pointer rounded-full border border-[#171A3D]/20 px-4 py-1.5 text-xs font-semibold hover:bg-[#171A3D] hover:text-white"
                          >
                            Keep Separate
                          </button>
                        </div>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {[
                          { label: "Existing", p: item.existing_photo },
                          { label: "New Upload", p: item.uploaded_photo },
                        ].map(({ label, p }) => (
                          <div key={p.id} className="rounded-2xl border border-[#171A3D]/10 bg-[#FAF7F2] p-3">
                            <div className="mb-2 flex justify-between text-xs font-semibold">
                              <span>{label}</span>
                              <span className="font-mono text-[#525878]">
                                {p.width ?? "?"}×{p.height ?? "?"}
                              </span>
                            </div>
                            <div className="aspect-[16/10] overflow-hidden rounded-xl">
                              {p.signed_url ? (
                                <img src={p.signed_url} alt={label} className="h-full w-full object-cover" />
                              ) : (
                                <ArchivalPlaceholder hint={p.occasion} />
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </section>
            ) : null}

            {/* TAB 3: 30-DAY RECOVERABLE TRASH */}
            {tab === "trash" ? (
              <section className="mt-8">
                {trashed.length === 0 ? (
                  <div className="archival-card rounded-3xl p-10 text-center">
                    <Trash2 className="mx-auto h-8 w-8 text-[#525878]" aria-hidden="true" />
                    <h2 className="font-editorial mt-3 text-2xl font-semibold">
                      {t("addTrashEmptyTitle")}
                    </h2>
                    <p className="mt-1 text-sm text-[#525878]">{t("addTrashEmptyBody")}</p>
                  </div>
                ) : (
                  <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {trashed.map((p) => (
                      <div key={p.id} className="archival-card overflow-hidden rounded-3xl p-4">
                        <div className="aspect-[16/10] overflow-hidden rounded-2xl opacity-75">
                          {p.signed_url ? (
                            <img src={p.signed_url} alt="Trashed photo" className="h-full w-full object-cover" />
                          ) : (
                            <ArchivalPlaceholder hint={p.occasion} />
                          )}
                        </div>
                        <div className="mt-3 text-xs text-[#525878]">
                          {formatDateShort(p.trash_expires_at)}
                        </div>
                        {role === "admin" || (isEditor && p.canonical_uploader_id === viewerMemberId) ? (
                          <button
                            type="button"
                            onClick={() => handleRestoreTrash(p.id)}
                            className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#171A3D] py-2 text-xs font-semibold text-white hover:bg-[#F26E22]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t("addRestorePhoto")}</span>
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : null}

            {/* TAB 4: QUESTIONS INBOX & ANSWER-AS-TARGET */}
            {tab === "questions" ? (
              <section className="mt-8 grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleCreateQuestion}
                  className="archival-card rounded-[28px] p-6 lg:col-span-5"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F26E22]">
                    <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                    <span>{t("addAskRelativeTitle")}</span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#525878]">{t("addAskRelativeHint")}</p>
                  <textarea
                    required
                    rows={3}
                    value={qText}
                    onChange={(e) => setQText(e.target.value)}
                    placeholder={t("addAskPlaceholder")}
                    className="mt-4 w-full rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] p-3 text-sm focus:border-[#F26E22] focus:outline-none"
                  />
                  <select
                    value={qTargetId}
                    onChange={(e) => setQTargetId(e.target.value)}
                    className="mt-3 w-full rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] px-3 py-2.5 text-sm"
                  >
                    <option value="">{t("addAskAnyone")}</option>
                    {members
                      .filter((m) => !m.is_deceased)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.display_name}
                        </option>
                      ))}
                  </select>
                  <button
                    type="submit"
                    className="mt-4 inline-flex w-full cursor-pointer items-center justify-center rounded-full bg-[#F26E22] py-3 text-sm font-semibold text-white hover:bg-[#FF8238]"
                  >
                    {t("addCreateReplyLink")}
                  </button>

                  {createdReplyLink ? (
                    <div className="mt-4">
                      <ShareActionCard
                        compact
                        {...buildReplyShareData({
                          questionText: createdReplyLink.questionText || "Family memory question",
                          replyUrl: createdReplyLink.link,
                        })}
                      />
                    </div>
                  ) : null}
                </form>

                <div className="space-y-3 lg:col-span-7">
                  {questions.length === 0 ? (
                    <div className="archival-card rounded-3xl p-8 text-center text-sm text-[#525878]">
                      {t("addNoQuestions")}
                    </div>
                  ) : (
                    questions.map((q) => (
                      <div key={q.id} className="archival-card rounded-3xl p-5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                              q.status === "answered"
                                ? "bg-emerald-100 text-emerald-900"
                                : "bg-[#FFF5ED] text-[#B94A0F]"
                            }`}
                          >
                            {q.status === "answered" ? t("dashAnswered") : t("dashWaiting")}
                          </span>
                          <span className="text-[11px] text-[#525878]">
                            {formatDateShort(q.created_at)}
                          </span>
                        </div>
                        <p className="font-editorial mt-2 text-lg font-semibold">
                          {q.question_text ?? "Voice question"}
                        </p>
                        <p className="mt-1 text-xs text-[#525878]">
                          {q.asker_name ?? "Family"}
                          {q.target_name ? ` → ${q.target_name}` : ""}
                        </p>
                        {q.status === "open" ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {isSandboxFamily ? (
                              <button
                                type="button"
                                disabled={answeringQId === q.id}
                                onClick={() => handleOpenReplyForQuestion(q, true)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#C94B1A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B84014] disabled:opacity-60"
                              >
                                {answeringQId === q.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Mic className="h-3 w-3" />
                                )}
                                <span>
                                  {q.target_name
                                    ? `${t("addAnswerAs")} ${q.target_name} (Demo)`
                                    : `${t("addOpenReplyPage")} (Demo)`}
                                </span>
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={answeringQId === q.id}
                              onClick={() => handleOpenReplyForQuestion(q, false)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#171A3D]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#171A3D] hover:border-[#F26E22]"
                            >
                              <Share2 className="h-3 w-3 text-[#F26E22]" />
                              <span>{t("addShareReplyLink")}</span>
                            </button>
                          </div>
                        ) : null}
                        {q.answer_story?.audio_url ? (
                          <div className="mt-3 rounded-2xl bg-[#FAF7F2] p-3">
                            <audio controls src={q.answer_story.audio_url} className="w-full" />
                            {q.answer_story.transcript_clean ? (
                              <p className="mt-2 text-xs text-[#525878]">
                                {q.answer_story.transcript_clean}
                              </p>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </section>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
