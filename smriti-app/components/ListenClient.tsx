"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Headphones,
  HelpCircle,
  Loader2,
  Mic,
  Moon,
  PhoneCall,
  Play,
  QrCode,
  Send,
  Sparkles,
  Square,
  Sun,
  Volume2,
} from "lucide-react";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useDashboardTheme } from "@/hooks/useDashboardTheme";
import { fetchJsonWithCache } from "@/lib/client/cache";
import {
  playFoundWarmChord,
  playListeningChime,
  playProcessingTick,
  playUnansweredBell,
  unlockEarcons,
} from "@/lib/audio/earcons";
import {
  fetchSessionInfo,
  formatDurationMs,
} from "@/lib/client/session";
import { getLanguageConfig } from "@/lib/languages";
import type {
  AskMatch,
  AskResponse,
  HydratedPhoto,
  HydratedStory,
  HydratedTrip,
  StarterLang,
} from "@/lib/types";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";
import { BrandMark } from "./BrandMark";
import { useLanguage } from "./LanguageProvider";
import { ShareActionCard } from "./ShareActionCard";
import { SiteLangSwitcher } from "./SiteLangSwitcher";
import { SmritiLoader } from "./SmritiLoader";
import { buildReplyShareData } from "@/lib/share/whatsapp";

interface TodaysMemory {
  story: HydratedStory;
  photo: HydratedPhoto | null;
}

const LARGE_TEXT_KEY = "smriti_large_text";

/**
 * Easy Listen Mode — Distinct Ocean Sapphire Voice Studio Identity
 * - Dark mode (default): Midnight Sapphire (#0B1228 / #131E3E) with sky-teal (#38BDF8) & tangerine (#FF7A2F)
 * - Light mode: Crisp Cloud Mist (#EEF3FA / #FFFFFF) with deep sapphire ink (#0F1F3D) & sky (#0369A1)
 * - Short EN/BN/HI lang switcher, A+ scaling, Light/Dark toggle, Memory Selector, Multi-Voice Tabs
 * - Automatically replies & speaks TTS in the user's actual spoken language (e.g. Hindi on English UI)!
 */
export function ListenClient() {
  const searchParams = useSearchParams();
  const isDemo = searchParams.get("demo") === "1";
  const isSeniorMode = searchParams.get("senior") === "1";

  const { lang, t } = useLanguage();
  const { isDark, toggleTheme } = useDashboardTheme("listen", "dark");
  const [largeText, setLargeText] = useState(false);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [noFamily, setNoFamily] = useState(false);

  const [todaysMemory, setTodaysMemory] = useState<TodaysMemory | null>(null);
  const [isSandboxFamily, setIsSandboxFamily] = useState(false);
  const [allPhotos, setAllPhotos] = useState<HydratedPhoto[]>([]);
  const [allTrips, setAllTrips] = useState<HydratedTrip[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [selectedStoryIdx, setSelectedStoryIdx] = useState(0);
  const [supportContact, setSupportContact] = useState<{
    name: string;
    phone: string;
  } | null>(null);
  const [askResult, setAskResult] = useState<AskResponse | null>(null);
  const [activeMatch, setActiveMatch] = useState<AskMatch | null>(null);
  const [activeAudioMode, setActiveAudioMode] = useState<
    "original" | "translated" | "sample"
  >("original");
  const [replyLangChip, setReplyLangChip] = useState<string | null>(null);
  const [showFullTranscript, setShowFullTranscript] = useState(false);
  const [combining, setCombining] = useState(false);
  const [combinedText, setCombinedText] = useState<string | null>(null);
  const [jumpNotice, setJumpNotice] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [startingMic, setStartingMic] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const [familyQSent, setFamilyQSent] = useState<{
    message: string;
    waUrl?: string;
    replyLink?: string;
  } | null>(null);
  const [showTextAsk, setShowTextAsk] = useState(false);
  const [textQuery, setTextQuery] = useState("");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const startAttemptRef = useRef(0);
  const langCfg = getLanguageConfig(lang);

  useEffect(() => {
    const prevScheme = document.documentElement.style.colorScheme;
    const prevBg = document.body.style.backgroundColor;
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
    document.body.style.backgroundColor = isDark ? "#0B1228" : "#EEF3FA";
    return () => {
      document.documentElement.style.colorScheme = prevScheme;
      document.body.style.backgroundColor = prevBg;
    };
  }, [isDark]);

  useEffect(() => {
    try {
      setLargeText(isSeniorMode || window.localStorage.getItem(LARGE_TEXT_KEY) === "1");
    } catch {
      // ignore storage access issues
    }
  }, [isSeniorMode]);

  const toggleLargeText = () => {
    setLargeText((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(LARGE_TEXT_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    fetchSessionInfo()
      .then(async (info) => {
        if (!info?.activeFamilyId) {
          setNoFamily(true);
          setLoading(false);
          return;
        }
        setFamilyId(info.activeFamilyId);
        const applyMemories = (data: {
          family?: { is_sandbox?: boolean; admin_support_name?: string; admin_support_phone?: string };
          todays_memory?: TodaysMemory | null;
          photos?: HydratedPhoto[];
          trips?: HydratedTrip[];
        }) => {
          const photosList = (data.photos ?? []).filter((p) => p.confirmed_at && p.stories.length > 0);
          setAllPhotos(photosList);
          setAllTrips(data.trips ?? []);
          setIsSandboxFamily(Boolean(data.family?.is_sandbox));
          setTodaysMemory(data.todays_memory ?? null);
          setSelectedPhotoId((prev) => prev || data.todays_memory?.photo?.id || photosList[0]?.id || null);
          if (data.family?.admin_support_phone) {
            setSupportContact({
              name: data.family.admin_support_name || "Family Admin",
              phone: data.family.admin_support_phone,
            });
          }
        };
        const memData = await fetchJsonWithCache<{
          family?: { is_sandbox?: boolean; admin_support_name?: string; admin_support_phone?: string };
          todays_memory?: TodaysMemory | null;
          photos?: HydratedPhoto[];
          trips?: HydratedTrip[];
        }>(
          `memories:${info.activeFamilyId}`,
          `/api/memories?family_id=${info.activeFamilyId}`,
          applyMemories
        );
        applyMemories(memData);
        setLoading(false);
      })
      .catch(() => {
        setNoFamily(true);
        setLoading(false);
      });
  }, []);

  const stopAllAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.onended = null;
      audio.onloadedmetadata = null;
      audio.pause();
      audio.currentTime = 0;
    }
    setIsPlayingAudio(false);
    setJumpNotice(null);
  }, []);

  const playUrlAt = useCallback(
    async (
      url: string | null,
      startMs: number,
      mode: "original" | "translated" | "sample",
      cueTag?: string | null,
      timestampSource?: "exact" | "estimated"
    ) => {
      const audio = audioRef.current;
      if (!audio || !url) return;
      await unlockEarcons();
      setActiveAudioMode(mode);

      if (startMs > 0) {
        const estSuffix = timestampSource === "estimated" ? ` (${t("tripEstimatedLabel")})` : "";
        setJumpNotice(
          `${langCfg.ui.jumpCue} ${formatDurationMs(startMs)}${estSuffix}${
            cueTag ? ` · ${cueTag}` : ""
          }`
        );
      } else {
        setJumpNotice(cueTag ?? null);
      }

      audio.onended = () => setIsPlayingAudio(false);
      audio.onloadedmetadata = () => {
        if (startMs > 0 && Number.isFinite(audio.duration)) {
          const targetSec = Math.max(0, startMs / 1000 - 0.6);
          audio.currentTime = Math.min(targetSec, Math.max(0, audio.duration - 0.5));
        }
        audio
          .play()
          .then(() => setIsPlayingAudio(true))
          .catch(() => {
            setErrorText("Tap the Play button once to allow audio playback.");
          });
      };
      audio.pause();
      audio.src = url;
      audio.load();
    },
    [langCfg.ui.jumpCue, t]
  );

  const runAskResponse = useCallback(
    async (res: Response) => {
      const payload = (await res.json()) as AskResponse & { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || "Could not search family memories.");
      }

      setAskResult(payload);
      setFamilyQSent(null);
      setShowFullTranscript(false);
      setCombinedText(null);

      const usedLang = payload.reply_lang as StarterLang | undefined;
      setReplyLangChip(
        usedLang && usedLang !== lang ? getLanguageConfig(usedLang).nativeName : null
      );

      if (!payload.found || payload.matches.length === 0) {
        playUnansweredBell();
        setActiveMatch(null);
        const heard = payload.query_text ? ` (“${payload.query_text}”)` : "";
        setStatusText(`${payload.one_line_answer || langCfg.ui.noMatch}${heard}`);
        return;
      }

      const first = payload.matches[0]!;
      setActiveMatch(first);
      setStatusText(payload.one_line_answer || first.matched_tag || "Found a memory.");
      playFoundWarmChord();

      const playMatchedMoment = () => {
        const useTranslated =
          first.audio_mode === "translated" && Boolean(first.translated_audio_url);
        const targetUrl = useTranslated
          ? first.translated_audio_url
          : first.original_audio_url;
        const nextMode: "original" | "translated" | "sample" = useTranslated
          ? "translated"
          : first.is_sample || first.is_ai_audio
            ? "sample"
            : "original";
        playUrlAt(
          targetUrl,
          useTranslated ? 0 : first.start_ms,
          nextMode,
          first.matched_tag,
          first.timestamp_source
        );
      };

      if (payload.one_line_audio_url && audioRef.current) {
        const audio = audioRef.current;
        audio.src = payload.one_line_audio_url;
        audio.onended = () => {
          audio.onended = () => setIsPlayingAudio(false);
          playMatchedMoment();
        };
        audio
          .play()
          .then(() => setIsPlayingAudio(true))
          .catch(() => playMatchedMoment());
      } else {
        window.setTimeout(playMatchedMoment, 320);
      }
    },
    [lang, langCfg.ui.noMatch, playUrlAt]
  );

  const submitVoiceClip = useCallback(
    async (blob: Blob, _mimeType: string, extension: string) => {
      if (!familyId) return;
      setThinking(true);
      setErrorText(null);
      setStatusText(langCfg.ui.thinking);
      playProcessingTick();

      try {
        const form = new FormData();
        form.append("family_id", familyId);
        form.append("target_lang", lang);
        const cleanBlob =
          blob.type && blob.type.includes(";")
            ? new Blob([blob], { type: blob.type.split(";")[0] || "audio/webm" })
            : blob;
        form.append("audio", cleanBlob, `question.${extension || "webm"}`);

        const res = await fetch("/api/ask", { method: "POST", body: form });
        await runAskResponse(res);
      } catch (err) {
        playUnansweredBell();
        setErrorText(err instanceof Error ? err.message : "Could not process question.");
        setStatusText("");
      } finally {
        setThinking(false);
      }
    },
    [familyId, lang, langCfg.ui.thinking, runAskResponse]
  );

  const recorder = useAudioRecorder({
    initialMode: "tap",
    maxSeconds: 30,
    onClipReady: (clip) => {
      submitVoiceClip(clip.blob, clip.mimeType, clip.extension);
    },
  });

  const handleStopMic = useCallback(() => {
    startAttemptRef.current += 1;
    setStartingMic(false);
    recorder.stopRecording();
  }, [recorder]);

  const handleStartMic = useCallback(async () => {
    if (!familyId || thinking) return;
    const myAttempt = ++startAttemptRef.current;
    setStartingMic(true);
    await unlockEarcons();
    stopAllAudio();
    playListeningChime();
    setErrorText(null);
    setStatusText(langCfg.ui.listening);

    await new Promise((r) => window.setTimeout(r, 160));
    if (startAttemptRef.current !== myAttempt) {
      setStartingMic(false);
      return;
    }

    await recorder.startRecording();
    if (startAttemptRef.current === myAttempt) {
      setStartingMic(false);
    }
  }, [familyId, langCfg.ui.listening, recorder, stopAllAudio, thinking]);

  const handleTextAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) {
      setErrorText(t("listenNoFamilyBody"));
      return;
    }
    if (!textQuery.trim()) return;
    await unlockEarcons();
    stopAllAudio();
    setThinking(true);
    setErrorText(null);
    setStatusText(langCfg.ui.thinking);
    playProcessingTick();

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          family_id: familyId,
          query_text: textQuery.trim(),
          target_lang: lang,
        }),
      });
      await runAskResponse(res);
    } catch (err) {
      playUnansweredBell();
      setErrorText(err instanceof Error ? err.message : "Search failed.");
      setStatusText("");
    } finally {
      setThinking(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (ev.key === "Escape") {
        stopAllAudio();
        handleStopMic();
        setStatusText("Stopped.");
        return;
      }

      if (ev.code === "Space" && !ev.repeat) {
        ev.preventDefault();
        if (recorder.mode === "hold") {
          if (recorder.state !== "recording" && !startingMic) handleStartMic();
        } else {
          if (recorder.state === "recording" || startingMic) handleStopMic();
          else handleStartMic();
        }
      }
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (
        ev.code === "Space" &&
        recorder.mode === "hold" &&
        (recorder.state === "recording" || startingMic)
      ) {
        ev.preventDefault();
        handleStopMic();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [handleStartMic, handleStopMic, recorder.mode, recorder.state, startingMic, stopAllAudio]);

  const handleToggleMode = () => {
    if (recorder.state === "recording" || startingMic) {
      handleStopMic();
    }
    recorder.setMode(recorder.mode === "tap" ? "hold" : "tap");
    setStatusText(
      recorder.mode === "tap" ? langCfg.ui.holdHint : langCfg.ui.tapHint
    );
  };

  const handlePlayTodaysMemory = async () => {
    const storyToPlay = selectedStory ?? todaysMemory?.story;
    if (!storyToPlay?.audio_url) return;
    await unlockEarcons();
    setActiveMatch(null);
    setAskResult(null);
    setShowFullTranscript(false);
    setCombinedText(null);
    setStatusText(
      `${storyToPlay.speaker_name}: ${storyToPlay.occasion ?? langCfg.ui.todaysMemory}`
    );
    playFoundWarmChord();
    const isSample = Boolean(storyToPlay.is_sample || storyToPlay.is_ai_audio);
    playUrlAt(
      storyToPlay.audio_url,
      0,
      isSample ? "sample" : "original",
      storyToPlay.occasion ?? langCfg.ui.todaysMemory
    );
  };

  const handleCombineActivePhoto = async () => {
    if (!activeMatch?.photo_id) return;
    setCombining(true);
    setErrorText(null);
    try {
      const res = await fetch(
        `/api/photos/${encodeURIComponent(activeMatch.photo_id)}/combine`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not combine stories.");
      setCombinedText(data.summary?.combined_text || null);
      setStatusText(t("listenCombinedLabel"));
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : "Could not combine stories.");
    } finally {
      setCombining(false);
    }
  };

  const handleAskTheFamily = async () => {
    if (!familyId) return;
    setErrorText(null);
    const questionText =
      askResult?.query_text ||
      textQuery.trim() ||
      "A family member asked about a memory not yet recorded in Smriti.";
    try {
      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          family_id: familyId,
          question_text: questionText,
          issue_reply_link: true,
          prism_score: askResult?.prism_score ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send question.");
      setFamilyQSent({
        message: "Saved to your family inbox!",
        replyLink: data.reply_link,
        waUrl: data.whatsapp_share_url,
      });
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : "Could not send question.");
    }
  };

  // Ocean Sapphire Studio Palette — distinct from Admin (Ivory/Espresso) & Senior (Light Sage)!
  const bgClass = isDark
    ? "bg-gradient-to-b from-[#0B1228] via-[#0E1733] to-[#090F22] text-[#F1F5FF]"
    : "bg-gradient-to-b from-[#EEF3FA] via-[#F4F7FC] to-[#E6EDF8] text-[#0F1F3D]";
  const stickyHeaderBg = isDark
    ? "border-sky-300/20 bg-[#0B1228]"
    : "border-[#0F1F3D]/12 bg-[#FFFFFF]";
  const cardClass = isDark
    ? "border border-sky-300/20 bg-[#131E3E] text-[#F1F5FF] shadow-[0_26px_64px_-28px_rgba(3,7,20,0.8)]"
    : "border border-[#0F1F3D]/12 bg-[#FFFFFF] text-[#0F1F3D] shadow-[0_24px_56px_-28px_rgba(15,31,61,0.18)]";
  const mutedText = isDark ? "text-[#B8CBE8]" : "text-[#405270]";

  const selectedPhoto =
    allPhotos.find((p) => p.id === selectedPhotoId) ??
    todaysMemory?.photo ??
    allPhotos[0] ??
    null;
  const selectedPhotoTrip = selectedPhoto
    ? allTrips.find((tr) => tr.id === selectedPhoto.trip_id) ?? null
    : null;
  const selectedPhotoStories = selectedPhoto?.stories ?? [];
  const selectedStory =
    selectedPhotoStories[selectedStoryIdx] ??
    selectedPhotoStories[0] ??
    todaysMemory?.story ??
    null;

  const isInDemo = isDemo || isSandboxFamily;
  const backHref = isSeniorMode ? "/senior" : isInDemo ? "/" : "/dashboard";
  const backLabel = isSeniorMode
    ? t("seniorBackHome")
    : isInDemo
      ? t("navHome")
      : t("navDashboard");

  const activeTripLower = `${selectedPhotoTrip?.title ?? ""} ${selectedPhoto?.occasion ?? ""}`.toLowerCase();
  const exampleHint = activeTripLower.includes("puja")
    ? "“Evening brass lamps & dhaak”"
    : activeTripLower.includes("sunday") || activeTripLower.includes("lunch")
      ? "“Blue tin mustard recipe”"
      : "“Howrah Express ginger chai”";

  const activeCallMember = activeMatch
    ? activeMatch.can_call && !activeMatch.is_deceased && activeMatch.phone_number_if_allowed
      ? { name: activeMatch.speaker_name, phone: activeMatch.phone_number_if_allowed }
      : null
    : selectedStory?.speaker_can_call &&
        !selectedStory.speaker_is_deceased &&
        selectedStory.speaker_phone
      ? {
          name: selectedStory.speaker_name,
          phone: selectedStory.speaker_phone,
        }
      : null;

  const activeStoryId = activeMatch?.story_id ?? selectedStory?.id ?? null;
  const displayPhotoUrl = activeMatch
    ? activeMatch.photo_url
    : selectedPhoto?.signed_url ?? todaysMemory?.photo?.signed_url ?? null;
  const displayJourneyTitle = activeMatch
    ? allTrips.find((tr) => tr.id === allPhotos.find((p) => p.id === activeMatch.photo_id)?.trip_id)?.title ??
      selectedPhotoTrip?.title ??
      activeMatch.matched_tag ??
      "Family Memory"
    : selectedPhotoTrip?.title ?? selectedPhoto?.occasion ?? "Family Memory";
  const displayPhotoHint = activeMatch
    ? activeMatch.matched_tag ?? activeMatch.caption ?? "puri"
    : selectedPhoto?.occasion ?? selectedStory?.occasion ?? "puri";
  const displayTranscript = activeMatch
    ? activeMatch.transcript
    : selectedStory?.transcript_clean ?? selectedStory?.transcript_raw ?? null;
  const displaySnippet = activeMatch
    ? activeMatch.matched_snippet || askResult?.one_line_answer || displayTranscript
    : displayTranscript;

  const badgeLabel =
    activeAudioMode === "translated"
      ? t("tripTranslatedVoice")
      : activeAudioMode === "sample"
        ? t("tripSampleVoice")
        : t("tripOriginalVoice");

  const isRealHumanVoice = activeAudioMode === "original";
  const isMicActive = recorder.state === "recording" || startingMic;

  return (
    <div
      lang={langCfg.htmlLang}
      data-listen-theme={isDark ? "dark" : "light"}
      className={`listen-surface min-h-screen transition-colors ${bgClass} ${
        largeText || isSeniorMode ? "smriti-large-text" : "text-base"
      }`}
    >
      <audio
        ref={audioRef}
        onEnded={() => setIsPlayingAudio(false)}
        onPause={() => setIsPlayingAudio(false)}
        onPlay={() => setIsPlayingAudio(true)}
        className="hidden"
      />

      {/* Opaque solid sticky sapphire header — elevated z-40 */}
      <header
        className={`sticky top-0 z-40 border-b transition-colors ${stickyHeaderBg}`}
      >
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <Link
              href={backHref}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition ${
                isDark
                  ? "border-sky-300/25 bg-[#131E3E] text-white hover:border-sky-300/60"
                  : "border-[#0F1F3D]/15 bg-[#F4F7FC] text-[#0F1F3D] hover:border-[#0369A1]"
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <BrandMark className="h-5 w-5" variant={isDark ? "light" : "dark"} />
              <span>{backLabel}</span>
            </Link>
            <span className={`hidden items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider sm:inline-flex ${
              isDark ? "bg-sky-400/15 text-sky-300" : "bg-sky-100 text-sky-900"
            }`}>
              <Headphones className="h-3 w-3" /> {t("navListen")}
            </span>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Display controls"
          >
            <SiteLangSwitcher tone={isDark ? "sapphire" : "compact"} />

            <button
              type="button"
              onClick={toggleLargeText}
              aria-pressed={largeText}
              aria-label="Toggle large text"
              className={`min-h-[38px] cursor-pointer rounded-full border px-3 text-xs font-extrabold transition ${
                largeText
                  ? "border-[#FF7A2F] bg-[#FF7A2F] text-[#0B1228]"
                  : isDark
                    ? "border-sky-300/30 bg-[#131E3E] text-white"
                    : "border-[#0F1F3D]/20 bg-white text-[#0F1F3D]"
              }`}
            >
              A+
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? t("themeLight") : t("themeDark")}
              title={isDark ? t("themeLight") : t("themeDark")}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition ${
                isDark
                  ? "border-sky-300/30 bg-[#131E3E] text-[#F5C451] hover:bg-[#1A2952]"
                  : "border-[#0F1F3D]/20 bg-[#0F1F3D] text-white hover:bg-[#1A3059]"
              }`}
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t("themeLight")}</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t("themeDark")}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pb-16 pt-6 sm:px-6">
        {isInDemo ? (
          <div
            className={`rounded-2xl border px-4 py-3 text-sm leading-relaxed ${
              isDark
                ? "border-sky-300/30 bg-[#132247] text-[#E6F0FF]"
                : "border-sky-300 bg-[#E0ECFF] text-[#0F1F3D]"
            }`}
          >
            {t("listenDemoBanner")} <strong>{exampleHint}</strong>.
          </div>
        ) : null}

        {/* Sleek Top Memory / Journey Selector */}
        {!loading && allPhotos.length > 1 ? (
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Choose a family memory">
            {allPhotos.map((ph) => {
              const trip = allTrips.find((tr) => tr.id === ph.trip_id);
              const label = trip?.title ?? ph.occasion ?? "Memory";
              const selected = (selectedPhoto?.id ?? null) === ph.id && !activeMatch;
              return (
                <button
                  key={ph.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    stopAllAudio();
                    setAskResult(null);
                    setActiveMatch(null);
                    setSelectedPhotoId(ph.id);
                    setSelectedStoryIdx(0);
                    setCombinedText(null);
                    const firstSt = ph.stories[0];
                    if (firstSt) {
                      setActiveAudioMode(
                        firstSt.is_sample || firstSt.is_ai_audio ? "sample" : "original"
                      );
                    }
                  }}
                  className={`min-h-[42px] cursor-pointer rounded-full border px-4 py-1.5 text-xs font-bold transition sm:text-sm ${
                    selected
                      ? "border-[#FF7A2F] bg-[#FF7A2F] text-[#0B1228] shadow-[0_8px_22px_-8px_rgba(255,122,47,0.7)]"
                      : isDark
                        ? "border-sky-300/25 bg-[#131E3E] text-[#E6F0FF] hover:border-sky-300/55"
                        : "border-[#0F1F3D]/15 bg-white text-[#0F1F3D] hover:border-[#0369A1]"
                  }`}
                >
                  {label} ({ph.stories.length})
                </button>
              );
            })}
          </div>
        ) : null}

        {supportContact ? (
          <a
            href={`tel:${supportContact.phone}`}
            className={`flex min-h-[52px] flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-sm font-bold transition ${
              isDark
                ? "border-emerald-400/40 bg-emerald-950/60 text-emerald-100 hover:bg-emerald-900/70"
                : "border-emerald-700/25 bg-emerald-50 text-emerald-950 hover:bg-emerald-100"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {langCfg.ui.helpCallAdmin}: {supportContact.name}
              </span>
            </span>
            <span className="font-mono underline">{supportContact.phone}</span>
          </a>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <div aria-live="polite" role="status" className="min-h-[22px] text-sm font-medium">
            {statusText || (isMicActive ? langCfg.ui.listening : "")}
          </div>
          {replyLangChip ? (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                isDark ? "bg-sky-400/20 text-sky-200" : "bg-sky-100 text-sky-900"
              }`}
            >
              {t("repliedInLabel")} {replyLangChip}
            </span>
          ) : null}
        </div>

        {errorText || recorder.errorMessage ? (
          <div
            role="alert"
            className={`rounded-2xl border px-5 py-4 text-sm font-medium ${
              isDark
                ? "border-red-400/50 bg-[#3A1610] text-white"
                : "border-red-300 bg-red-50 text-red-950"
            }`}
          >
            {errorText || recorder.errorMessage}
          </div>
        ) : null}

        {loading ? (
          <SmritiLoader
            tone={isDark ? "dark" : "light"}
            message={t("loaderTitle")}
            submessage={t("loaderSub")}
          />
        ) : noFamily ? (
          <div className={`space-y-4 rounded-[28px] p-8 text-center ${cardClass}`}>
            <h1 className="font-editorial text-3xl font-bold">{t("listenNoFamilyTitle")}</h1>
            <p className={mutedText}>{t("listenNoFamilyBody")}</p>
            <Link
              href="/open"
              className="inline-flex min-h-[54px] items-center justify-center rounded-full bg-[#FF7A2F] px-8 text-base font-bold text-[#0B1228]"
            >
              {t("listenOpenMyFamily")}
            </Link>
          </div>
        ) : (
          <>
            {/* Elevated Sapphire Voice Studio Control Card */}
            <section className={`rounded-[28px] p-5 sm:p-6 ${cardClass}`}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className={`min-w-0 flex-1 text-sm font-medium leading-snug ${mutedText}`}>
                  {recorder.mode === "hold" ? langCfg.ui.holdHint : langCfg.ui.tapHint}
                </p>
                <button
                  type="button"
                  onClick={handleToggleMode}
                  aria-pressed={recorder.mode === "hold"}
                  className={`min-h-[40px] shrink-0 cursor-pointer rounded-full border px-4 text-xs font-bold transition ${
                    recorder.mode === "hold"
                      ? "border-[#FF7A2F] bg-[#FF7A2F] text-[#0B1228]"
                      : isDark
                        ? "border-sky-300/35 bg-transparent text-white hover:bg-white/5"
                        : "border-[#0F1F3D]/25 bg-white text-[#0F1F3D]"
                  }`}
                >
                  {recorder.mode === "tap" ? t("listenSwitchToHold") : t("listenSwitchToTap")}
                </button>
              </div>

              <button
                type="button"
                disabled={thinking}
                onClick={() => {
                  if (recorder.mode === "tap") {
                    if (isMicActive) handleStopMic();
                    else handleStartMic();
                  }
                }}
                onPointerDown={(e) => {
                  if (recorder.mode === "hold") {
                    e.preventDefault();
                    if (!isMicActive) handleStartMic();
                  }
                }}
                onPointerUp={() => {
                  if (recorder.mode === "hold" && isMicActive) {
                    handleStopMic();
                  }
                }}
                onPointerCancel={() => {
                  if (recorder.mode === "hold" && isMicActive) {
                    handleStopMic();
                  }
                }}
                className={`relative flex min-h-[136px] w-full cursor-pointer select-none flex-col items-center justify-center gap-2.5 overflow-hidden rounded-3xl px-4 py-6 text-center text-2xl font-bold shadow-[0_18px_40px_-14px_rgba(255,122,47,0.5)] transition active:scale-[0.99] sm:text-3xl ${
                  recorder.mode === "hold" ? "touch-none" : ""
                } ${
                  isMicActive
                    ? "border-2 border-white bg-[#DC2626] text-white"
                    : thinking
                      ? isDark
                        ? "border border-sky-300/40 bg-[#1A2952] text-white"
                        : "border border-[#0F1F3D]/20 bg-[#E6EDF8] text-[#0F1F3D]"
                      : "bg-gradient-to-br from-[#FF8B42] to-[#E55E17] text-[#0B1228] hover:from-[#FF9B5C] hover:to-[#F26E22]"
                }`}
              >
                {thinking ? (
                  <>
                    <Loader2 className="h-10 w-10 animate-spin" aria-hidden="true" />
                    <span className="text-lg">{langCfg.ui.thinking}</span>
                  </>
                ) : isMicActive ? (
                  <>
                    <Square className="h-10 w-10 fill-current" aria-hidden="true" />
                    <span className="text-xl">
                      {recorder.mode === "hold"
                        ? `${langCfg.ui.stopListening} (${recorder.remainingSec}s)`
                        : `${langCfg.ui.stopListening} (${recorder.remainingSec}s)`}
                    </span>
                  </>
                ) : (
                  <>
                    <Mic className="h-10 w-10" aria-hidden="true" />
                    <span>{langCfg.ui.askButton}</span>
                  </>
                )}
              </button>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={!todaysMemory?.story.audio_url}
                  onClick={handlePlayTodaysMemory}
                  className={`inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-bold transition disabled:opacity-50 ${
                    isDark
                      ? "border-sky-300/30 bg-[#192850] text-white hover:bg-[#203363]"
                      : "border-[#0F1F3D]/15 bg-[#EEF3FA] text-[#0F1F3D] hover:bg-[#E1EAF7]"
                  }`}
                >
                  <Volume2 className="h-4 w-4 shrink-0 text-[#38BDF8]" aria-hidden="true" />
                  <span>{langCfg.ui.todaysMemory}</span>
                </button>

                {activeCallMember ? (
                  <a
                    href={`tel:${activeCallMember.phone}`}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 text-sm font-bold text-white hover:bg-emerald-600"
                  >
                    <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {langCfg.ui.callLabel} {activeCallMember.name}
                    </span>
                  </a>
                ) : null}

                <button
                  type="button"
                  onClick={() => setShowTextAsk((v) => !v)}
                  className={`cursor-pointer text-xs font-bold underline ${mutedText}`}
                >
                  {showTextAsk ? t("listenHideType") : t("listenTypeInstead")}
                </button>
              </div>

              {showTextAsk ? (
                <form onSubmit={handleTextAsk} className="mt-3 flex gap-2">
                  <input
                    autoFocus
                    type="search"
                    enterKeyHint="search"
                    aria-label={t("listenAskPlaceholder")}
                    value={textQuery}
                    onChange={(e) => setTextQuery(e.target.value)}
                    placeholder={t("listenAskPlaceholder")}
                    style={{ colorScheme: isDark ? "dark" : "light" }}
                    className={`min-h-[48px] min-w-0 flex-1 rounded-2xl border-2 px-4 text-sm font-medium focus:border-[#FF7A2F] focus:outline-none ${
                      isDark
                        ? "border-sky-300/35 bg-[#0B1228] text-white placeholder:text-[#8CA6CE]"
                        : "border-[#0F1F3D]/25 bg-[#F4F7FC] text-[#0F1F3D] placeholder:text-[#5B6D8A]"
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={thinking || !textQuery.trim()}
                    aria-label="Send question"
                    className="inline-flex min-h-[48px] min-w-[54px] cursor-pointer items-center justify-center rounded-2xl bg-[#FF7A2F] px-4 font-bold text-[#0B1228] transition hover:bg-[#FF914D] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>
              ) : null}
            </section>

            {/* Matched Photo & Multi-Voice Story Card */}
            {activeMatch || selectedStory || todaysMemory ? (
              <section className={`overflow-hidden rounded-[28px] ${cardClass}`}>
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  {displayPhotoUrl ? (
                    <img
                      src={displayPhotoUrl}
                      alt={displayPhotoHint}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ArchivalPlaceholder hint={displayPhotoHint} />
                  )}
                  <span
                    className={`absolute left-3.5 top-3.5 rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide shadow ${
                      isRealHumanVoice
                        ? "bg-[#0B1228]/90 text-[#F5C451]"
                        : "bg-[#FF7A2F] text-[#0B1228]"
                    }`}
                  >
                    {badgeLabel}
                  </span>
                </div>

                <div className="space-y-4 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-xs font-extrabold uppercase tracking-wider ${
                        isDark ? "text-[#7DD3FC]" : "text-[#0369A1]"
                      }`}
                    >
                      {displayJourneyTitle}
                    </span>
                    {jumpNotice ? (
                      <span className="rounded-full bg-[#FF7A2F] px-3 py-1 text-xs font-bold text-[#0B1228]">
                        {jumpNotice}
                      </span>
                    ) : null}
                  </div>

                  {/* Multi-voice speaker switcher */}
                  {!activeMatch && selectedPhotoStories.length > 1 ? (
                    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Voices on this photo">
                      {selectedPhotoStories.map((st, idx) => {
                        const isSel = idx === selectedStoryIdx;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            role="tab"
                            aria-selected={isSel}
                            onClick={() => {
                              stopAllAudio();
                              setSelectedStoryIdx(idx);
                              const mode = st.is_sample || st.is_ai_audio ? "sample" : "original";
                              playUrlAt(st.audio_url, 0, mode, displayJourneyTitle);
                            }}
                            className={`min-h-[40px] cursor-pointer rounded-full border px-4 text-xs font-bold transition sm:text-sm ${
                              isSel
                                ? "border-[#FF7A2F] bg-[#FF7A2F] text-[#0B1228]"
                                : isDark
                                  ? "border-sky-300/25 bg-[#0B1228] text-white"
                                  : "border-[#0F1F3D]/15 bg-[#EEF3FA] text-[#0F1F3D]"
                            }`}
                          >
                            {st.speaker_name}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}

                  <h2 className="font-editorial text-3xl font-semibold leading-tight">
                    {activeMatch ? activeMatch.speaker_name : selectedStory?.speaker_name}
                  </h2>

                  {!isRealHumanVoice ? (
                    <p
                      className={`rounded-2xl border px-3.5 py-2.5 text-xs font-medium sm:text-sm ${
                        isDark
                          ? "border-[#FF7A2F]/45 bg-[#2A1C16] text-[#FFD7BF]"
                          : "border-[#D9581A]/35 bg-[#FFF5ED] text-[#8C310C]"
                      }`}
                    >
                      {activeAudioMode === "translated"
                        ? t("listenTranslatedNote")
                        : t("listenSampleNote")}
                    </p>
                  ) : null}

                  {displaySnippet ? (
                    <div className="space-y-2">
                      <p className="text-base font-medium leading-relaxed">{displaySnippet}</p>
                      {activeMatch &&
                      displayTranscript &&
                      displayTranscript.trim() !== displaySnippet.trim() ? (
                        <div>
                          <button
                            type="button"
                            onClick={() => setShowFullTranscript((v) => !v)}
                            className={`inline-flex cursor-pointer items-center gap-1 text-xs font-bold underline sm:text-sm ${mutedText}`}
                          >
                            {showFullTranscript ? (
                              <>
                                <ChevronUp className="h-4 w-4" aria-hidden="true" />
                                <span>{t("listenHideFull")}</span>
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                                <span>{t("listenShowFull")}</span>
                              </>
                            )}
                          </button>
                          {showFullTranscript ? (
                            <p
                              className={`mt-2 rounded-2xl border p-4 text-sm leading-relaxed ${
                                isDark
                                  ? "border-sky-300/20 bg-[#0B1228] text-white"
                                  : "border-[#0F1F3D]/12 bg-[#F4F7FC] text-[#0F1F3D]"
                              }`}
                            >
                              {displayTranscript}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {askResult?.topic_to_call && activeCallMember ? (
                    <div
                      className={`rounded-2xl border p-4 text-sm ${
                        isDark
                          ? "border-[#F5C451]/45 bg-[#1B2340] text-[#FFF3D1]"
                          : "border-[#C9963B]/45 bg-[#FFFBF0] text-[#5C3D00]"
                      }`}
                    >
                      <strong>
                        {t("listenAskNext")} ({activeCallMember.name})
                      </strong>{" "}
                      {askResult.topic_to_call}
                    </div>
                  ) : null}

                  {activeMatch?.photo_id && (activeMatch.photo_story_count ?? 0) >= 2 ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        disabled={combining}
                        onClick={handleCombineActivePhoto}
                        className={`flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-bold ${
                          isDark
                            ? "border-[#F5C451]/45 bg-[#1E2438] text-[#F5C451]"
                            : "border-[#C9963B]/45 bg-[#FFFBF0] text-[#7A5400]"
                        }`}
                      >
                        {combining ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>{t("listenCombineBtn")}</span>
                      </button>
                      {combinedText ? (
                        <div
                          className={`rounded-2xl border p-4 text-sm leading-relaxed ${
                            isDark
                              ? "border-[#F5C451]/40 bg-[#0F1733] text-white"
                              : "border-[#C9963B]/40 bg-[#FFFBF0] text-[#0F1F3D]"
                          }`}
                        >
                          <div
                            className={`mb-1 text-xs font-bold uppercase tracking-wide ${
                              isDark ? "text-[#F5C451]" : "text-[#8A6200]"
                            }`}
                          >
                            {t("listenCombinedLabel")}
                          </div>
                          <p>{combinedText}</p>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {isPlayingAudio ? (
                      <button
                        type="button"
                        onClick={stopAllAudio}
                        className="flex min-h-[56px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#DC2626] px-5 text-base font-bold text-white"
                      >
                        <Square className="h-5 w-5 fill-current" aria-hidden="true" />
                        <span>{langCfg.ui.stopAudio}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (activeMatch) {
                            const useTrans =
                              activeMatch.audio_mode === "translated" &&
                              Boolean(activeMatch.translated_audio_url);
                            const nextMode: "original" | "translated" | "sample" = useTrans
                              ? "translated"
                              : activeMatch.is_sample || activeMatch.is_ai_audio
                                ? "sample"
                                : "original";
                            playUrlAt(
                              useTrans
                                ? activeMatch.translated_audio_url
                                : activeMatch.original_audio_url,
                              useTrans ? 0 : activeMatch.start_ms,
                              nextMode,
                              activeMatch.matched_tag,
                              activeMatch.timestamp_source
                            );
                          } else {
                            handlePlayTodaysMemory();
                          }
                        }}
                        className="flex min-h-[56px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#FF7A2F] px-5 text-base font-bold text-[#0B1228] hover:bg-[#FF914D]"
                      >
                        <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                        <span>{langCfg.ui.playStory}</span>
                      </button>
                    )}

                    {activeMatch?.translated_audio_url && activeMatch.original_audio_url ? (
                      <button
                        type="button"
                        onClick={() =>
                          playUrlAt(
                            activeMatch.original_audio_url,
                            activeMatch.start_ms,
                            activeMatch.is_sample || activeMatch.is_ai_audio
                              ? "sample"
                              : "original",
                            activeMatch.matched_tag,
                            activeMatch.timestamp_source
                          )
                        }
                        className={`min-h-[56px] cursor-pointer rounded-2xl border px-4 text-xs font-bold sm:text-sm ${
                          isDark
                            ? "border-sky-300/35 text-white"
                            : "border-[#0F1F3D]/25 bg-white text-[#0F1F3D]"
                        }`}
                      >
                        {activeMatch.is_sample || activeMatch.is_ai_audio
                          ? t("tripSampleVoice")
                          : t("tripOriginalVoice")}
                      </button>
                    ) : null}

                    {activeStoryId ? (
                      <Link
                        href={`/memory/${activeStoryId}/card`}
                        className={`inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border px-4 text-xs font-bold sm:text-sm ${
                          isDark
                            ? "border-sky-300/30 bg-[#0B1228] text-white"
                            : "border-[#0F1F3D]/20 bg-[#F4F7FC] text-[#0F1F3D]"
                        }`}
                      >
                        <QrCode className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                        <span>{t("listenPostcard")}</span>
                      </Link>
                    ) : null}
                  </div>
                </div>
              </section>
            ) : null}

            {/* Not sure? Ask the Family */}
            <button
              type="button"
              onClick={handleAskTheFamily}
              className={`flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border px-5 text-sm font-bold transition sm:text-base ${
                isDark
                  ? "border-sky-300/30 bg-[#131E3E] text-white hover:border-[#FF7A2F]"
                  : "border-[#0F1F3D]/20 bg-white text-[#0F1F3D] hover:border-[#D9581A]"
              }`}
            >
              <HelpCircle className="h-5 w-5 text-[#FF7A2F]" aria-hidden="true" />
              <span>{langCfg.ui.askFamily}</span>
            </button>

            {familyQSent ? (
              <div className="space-y-3">
                {familyQSent.replyLink ? (
                  <ShareActionCard
                    compact
                    dark={isDark}
                    {...buildReplyShareData({
                      questionText: askResult?.query_text || textQuery || "Family memory question",
                      replyUrl: familyQSent.replyLink,
                    })}
                  />
                ) : (
                  <div className={`rounded-2xl p-5 ${cardClass}`}>
                    <p className="text-sm font-semibold">{familyQSent.message}</p>
                  </div>
                )}
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
