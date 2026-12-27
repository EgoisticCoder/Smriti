"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Globe,
  HelpCircle,
  Loader2,
  Mic,
  Moon,
  PhoneCall,
  Play,
  QrCode,
  Send,
  Share2,
  Sparkles,
  Square,
  Sun,
  Volume2,
} from "lucide-react";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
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
  getStoredLang,
  setStoredLang,
} from "@/lib/client/session";
import { getLanguageConfig, STARTER_LANGUAGES } from "@/lib/languages";
import type {
  AskMatch,
  AskResponse,
  HydratedPhoto,
  HydratedStory,
  StarterLang,
} from "@/lib/types";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";

interface TodaysMemory {
  story: HydratedStory;
  photo: HydratedPhoto | null;
}

const LARGE_TEXT_KEY = "smriti_large_text";

export function ListenClient() {
  const searchParams = useSearchParams();
  const isDemo = searchParams.get("demo") === "1";

  const [lang, setLang] = useState<StarterLang>("en-IN");
  const [highContrastLight, setHighContrastLight] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [noFamily, setNoFamily] = useState(false);

  const [todaysMemory, setTodaysMemory] = useState<TodaysMemory | null>(null);
  const [supportContact, setSupportContact] = useState<{
    name: string;
    phone: string;
  } | null>(null);
  const [askResult, setAskResult] = useState<AskResponse | null>(null);
  const [activeMatch, setActiveMatch] = useState<AskMatch | null>(null);
  const [activeAudioMode, setActiveAudioMode] = useState<
    "original" | "translated" | "sample"
  >("original");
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
  const [copiedReply, setCopiedReply] = useState(false);
  const [showTextAsk, setShowTextAsk] = useState(false);
  const [textQuery, setTextQuery] = useState("");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const startAttemptRef = useRef(0);
  const langCfg = getLanguageConfig(lang);

  useEffect(() => {
    setLang(getStoredLang());
    try {
      setLargeText(window.localStorage.getItem(LARGE_TEXT_KEY) === "1");
    } catch {
      // ignore storage access issues
    }
  }, []);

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

  const handleLangChange = (next: StarterLang) => {
    setLang(next);
    setStoredLang(next);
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
        const res = await fetch(`/api/memories?family_id=${info.activeFamilyId}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          setTodaysMemory(data.todays_memory ?? null);
          if (data.family?.admin_support_phone) {
            setSupportContact({
              name: data.family.admin_support_name || "Family Admin",
              phone: data.family.admin_support_phone,
            });
          }
        }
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
        const estSuffix = timestampSource === "estimated" ? " (estimated)" : "";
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
          // Seek 0.6s early so the opening syllable is never clipped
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
    [langCfg.ui.jumpCue]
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

      if (!payload.found || payload.matches.length === 0) {
        playUnansweredBell();
        setActiveMatch(null);
        const heard = payload.query_text ? ` (Heard: “${payload.query_text}”)` : "";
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
    [langCfg.ui.noMatch, playUrlAt]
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
    // Invalidate any in-flight start attempt (e.g. during chime delay or getUserMedia)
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

    // Let chime settle briefly; abort immediately if user released/stopped in the meantime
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
    if (!familyId || !textQuery.trim()) return;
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
      recorder.mode === "tap"
        ? "Hold mode on. Press and hold the button while speaking."
        : "Tap mode on. Tap once to start and tap again to stop."
    );
  };

  const handlePlayTodaysMemory = async () => {
    if (!todaysMemory?.story.audio_url) return;
    await unlockEarcons();
    setActiveMatch(null);
    setAskResult(null);
    setShowFullTranscript(false);
    setCombinedText(null);
    setStatusText(
      `${todaysMemory.story.speaker_name}: ${todaysMemory.story.occasion ?? langCfg.ui.todaysMemory}`
    );
    playFoundWarmChord();
    const isSample = Boolean(todaysMemory.story.is_sample || todaysMemory.story.is_ai_audio);
    playUrlAt(
      todaysMemory.story.audio_url,
      0,
      isSample ? "sample" : "original",
      todaysMemory.story.occasion ?? langCfg.ui.todaysMemory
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
      setStatusText("Combined all family voices into one short summary.");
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
        message: "Saved to your family inbox! Share this private 48-hour voice reply link:",
        replyLink: data.reply_link,
        waUrl: data.whatsapp_share_url,
      });
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : "Could not send question.");
    }
  };

  const bgClass = highContrastLight
    ? "bg-[#FFFFFF] text-[#11132A]"
    : "bg-[#0E1126] text-[#FFFFFF]";
  const stickyHeaderBg = highContrastLight
    ? "border-[#11132A]/20 bg-[#FFFFFF]"
    : "border-white/20 bg-[#0E1126]";
  const cardClass = highContrastLight
    ? "border-2 border-[#11132A] bg-[#F6F6F9] text-[#11132A]"
    : "border-2 border-white/25 bg-[#171B3A] text-[#FFFFFF]";
  const mutedText = highContrastLight ? "text-[#2E3255]" : "text-[#E2E5F6]";

  // STRICT remembrance & contact privacy suppression
  const activeCallMember = activeMatch
    ? activeMatch.can_call && !activeMatch.is_deceased && activeMatch.phone_number_if_allowed
      ? { name: activeMatch.speaker_name, phone: activeMatch.phone_number_if_allowed }
      : null
    : todaysMemory?.story.speaker_can_call &&
        !todaysMemory.story.speaker_is_deceased &&
        todaysMemory.story.speaker_phone
      ? {
          name: todaysMemory.story.speaker_name,
          phone: todaysMemory.story.speaker_phone,
        }
      : null;

  const activeStoryId = activeMatch?.story_id ?? todaysMemory?.story.id ?? null;
  const displayPhotoUrl = activeMatch
    ? activeMatch.photo_url
    : todaysMemory?.photo?.signed_url ?? null;
  const displayPhotoHint = activeMatch
    ? activeMatch.matched_tag ?? activeMatch.caption ?? "puri"
    : todaysMemory?.photo?.occasion ?? todaysMemory?.story.occasion ?? "puri";
  const displayTranscript = activeMatch
    ? activeMatch.transcript
    : todaysMemory?.story.transcript_clean ?? todaysMemory?.story.transcript_raw ?? null;
  const displaySnippet = activeMatch
    ? activeMatch.matched_snippet || askResult?.one_line_answer || displayTranscript
    : displayTranscript;

  const badgeLabel =
    activeAudioMode === "translated"
      ? "Translated voice"
      : activeAudioMode === "sample"
        ? "Sample voice"
        : "Original voice";

  const isRealHumanVoice = activeAudioMode === "original";
  const isMicActive = recorder.state === "recording" || startingMic;
  const quickLangs = STARTER_LANGUAGES.slice(0, 3);

  return (
    <div
      lang={langCfg.htmlLang}
      className={`listen-surface min-h-screen transition-colors ${bgClass} ${
        largeText ? "text-[1.18rem]" : "text-base"
      }`}
    >
      <audio
        ref={audioRef}
        onEnded={() => setIsPlayingAudio(false)}
        onPause={() => setIsPlayingAudio(false)}
        onPlay={() => setIsPlayingAudio(true)}
        className="hidden"
      />

      {/* Opaque solid sticky header — elevated z-40 so scrolled text never shows behind it */}
      <header
        className={`sticky top-0 z-40 border-b-2 transition-colors ${stickyHeaderBg}`}
      >
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link
            href="/dashboard"
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 px-3 text-sm font-bold ${
              highContrastLight
                ? "border-[#11132A] bg-white text-[#11132A]"
                : "border-white/30 bg-[#171B3A] text-white"
            }`}
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{langCfg.ui.dashboard}</span>
          </Link>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Language and display controls"
          >
            {quickLangs.map((l) => {
              const selected = lang === l.code;
              return (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => handleLangChange(l.code as StarterLang)}
                  aria-pressed={selected}
                  className={`min-h-[44px] min-w-[44px] rounded-xl border-2 px-2 text-xs font-bold ${
                    selected
                      ? "border-[#FF7A2F] bg-[#FF7A2F] text-[#0E1126]"
                      : highContrastLight
                        ? "border-[#11132A] bg-white text-[#11132A]"
                        : "border-white/35 bg-transparent text-white"
                  }`}
                >
                  {l.shortLabel}
                </button>
              );
            })}

            <label className="relative inline-flex items-center">
              <Globe
                className={`pointer-events-none absolute left-2 h-3.5 w-3.5 ${
                  highContrastLight ? "text-[#11132A]" : "text-white"
                }`}
                aria-hidden="true"
              />
              <select
                aria-label="Choose from all 11 Indian languages"
                value={lang}
                onChange={(e) => handleLangChange(e.target.value as StarterLang)}
                className={`min-h-[44px] max-w-[118px] rounded-xl border-2 pl-7 pr-2 text-xs font-bold ${
                  !quickLangs.some((q) => q.code === lang)
                    ? "border-[#FF7A2F] bg-[#FF7A2F] text-[#0E1126]"
                    : highContrastLight
                      ? "border-[#11132A] bg-white text-[#11132A]"
                      : "border-white/35 bg-[#171B3A] text-white"
                }`}
              >
                {STARTER_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-[#0E1126] text-white">
                    {l.nativeName}
                  </option>
                ))}
              </select>
            </label>

            {/* A+ Large Text Toggle */}
            <button
              type="button"
              onClick={toggleLargeText}
              aria-pressed={largeText}
              aria-label="Toggle large text"
              className={`min-h-[44px] rounded-xl border-2 px-2.5 text-sm font-extrabold ${
                largeText
                  ? "border-[#FF7A2F] bg-[#FF7A2F] text-[#0E1126]"
                  : highContrastLight
                    ? "border-[#11132A] bg-white text-[#11132A]"
                    : "border-white/35 bg-transparent text-white"
              }`}
            >
              A+
            </button>

            <button
              type="button"
              onClick={() => setHighContrastLight((v) => !v)}
              aria-label={
                highContrastLight
                  ? "Switch to dark high-contrast theme"
                  : "Switch to light high-contrast theme"
              }
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 ${
                highContrastLight
                  ? "border-[#11132A] bg-[#11132A] text-white"
                  : "border-white/35 bg-white text-[#11132A]"
              }`}
            >
              {highContrastLight ? (
                <Moon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-2xl flex-col gap-5 px-4 pb-16 pt-5 sm:px-6">
        {isDemo ? (
          <div
            className={`rounded-2xl border-2 px-4 py-3 text-sm leading-relaxed ${
              highContrastLight
                ? "border-[#11132A] bg-[#FFF4E8] text-[#11132A]"
                : "border-[#FF7A2F] bg-[#241B18] text-white"
            }`}
          >
            Demo family active — clips here are clearly labeled <strong>Sample voice</strong>. Try asking about <strong>&ldquo;Howrah Express chai&rdquo;</strong> or <strong>&ldquo;blue tin recipe&rdquo;</strong>.
          </div>
        ) : null}

        {supportContact ? (
          <a
            href={`tel:${supportContact.phone}`}
            className={`flex min-h-[54px] flex-wrap items-center justify-between gap-2 rounded-2xl border-2 px-4 py-2.5 text-sm font-bold ${
              highContrastLight
                ? "border-[#065F46] bg-[#ECFDF5] text-[#065F46]"
                : "border-[#34D399] bg-[#0B2E26] text-white"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {langCfg.ui.helpCallAdmin}: {supportContact.name}
              </span>
            </span>
            <span className="underline">{supportContact.phone}</span>
          </a>
        ) : null}

        <div aria-live="polite" role="status" className="min-h-[24px] font-medium">
          {statusText || (isMicActive ? langCfg.ui.listening : "")}
        </div>

        {errorText || recorder.errorMessage ? (
          <div
            role="alert"
            className="rounded-2xl border-2 border-[#FF7A2F] bg-[#3A1610] px-5 py-4 text-sm font-medium text-white"
          >
            {errorText || recorder.errorMessage}
          </div>
        ) : null}

        {loading ? (
          <div className={`rounded-3xl p-10 text-center ${cardClass}`}>
            Loading family memories…
          </div>
        ) : noFamily ? (
          <div className={`space-y-4 rounded-3xl p-8 text-center ${cardClass}`}>
            <h1 className="text-3xl font-bold">Open a family album first</h1>
            <p className={mutedText}>
              Join with an invite code or try the demo family from the home page.
            </p>
            <Link
              href="/open"
              className="inline-flex min-h-[60px] items-center justify-center rounded-2xl bg-[#FF7A2F] px-8 text-lg font-bold text-[#0E1126]"
            >
              Open My Family
            </Link>
          </div>
        ) : (
          <>
            {/* Giant ASK Mic Control — strictly separated normal flow, ZERO overlap on 360px phones */}
            <section className="flex flex-col gap-3">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
                <p className={`min-w-0 flex-1 text-sm font-medium leading-snug ${mutedText}`}>
                  {recorder.mode === "hold" ? langCfg.ui.holdHint : langCfg.ui.tapHint}
                </p>
                <button
                  type="button"
                  onClick={handleToggleMode}
                  aria-pressed={recorder.mode === "hold"}
                  className={`min-h-[44px] shrink-0 rounded-xl border-2 px-3.5 text-sm font-bold transition ${
                    recorder.mode === "hold"
                      ? "border-[#FF7A2F] bg-[#FF7A2F] text-[#0E1126]"
                      : highContrastLight
                        ? "border-[#11132A] bg-white text-[#11132A]"
                        : "border-white/40 bg-transparent text-white"
                  }`}
                >
                  {recorder.mode === "tap" ? "Switch to Hold" : "Switch to Tap"}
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
                className={`flex min-h-[140px] w-full select-none flex-col items-center justify-center gap-3 rounded-3xl border-4 px-4 py-6 text-center text-2xl font-bold transition sm:text-3xl ${
                  recorder.mode === "hold" ? "touch-none" : ""
                } ${
                  isMicActive
                    ? "border-white bg-[#D92D20] text-white"
                    : thinking
                      ? "border-[#FF7A2F] bg-[#171B3A] text-white opacity-90"
                      : "border-[#FF7A2F] bg-[#FF7A2F] text-[#0E1126] active:scale-[0.99]"
                }`}
              >
                {thinking ? (
                  <>
                    <Loader2 className="h-11 w-11 animate-spin" aria-hidden="true" />
                    <span>{langCfg.ui.thinking}</span>
                  </>
                ) : isMicActive ? (
                  <>
                    <Square className="h-11 w-11 fill-current" aria-hidden="true" />
                    <span>
                      {recorder.mode === "hold"
                        ? `Release to stop (${recorder.remainingSec}s)`
                        : `${langCfg.ui.stopListening} (${recorder.remainingSec}s)`}
                    </span>
                  </>
                ) : (
                  <>
                    <Mic className="h-11 w-11" aria-hidden="true" />
                    <span>{langCfg.ui.askButton}</span>
                  </>
                )}
              </button>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowTextAsk((v) => !v)}
                  className={`text-sm font-semibold underline ${mutedText}`}
                >
                  {showTextAsk ? "Hide typed question" : "Type a question instead"}
                </button>
              </div>

              {showTextAsk ? (
                <form onSubmit={handleTextAsk} className="flex gap-2">
                  <input
                    value={textQuery}
                    onChange={(e) => setTextQuery(e.target.value)}
                    placeholder="Ask about a trip, recipe, or station…"
                    className={`min-h-[54px] min-w-0 flex-1 rounded-2xl border-2 px-4 text-base ${
                      highContrastLight
                        ? "border-[#11132A] bg-white text-[#11132A]"
                        : "border-white/40 bg-[#171B3A] text-white placeholder:text-white/60"
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={thinking || !textQuery.trim()}
                    aria-label="Send question"
                    className="inline-flex min-h-[54px] min-w-[60px] items-center justify-center rounded-2xl bg-[#FF7A2F] px-4 font-bold text-[#0E1126]"
                  >
                    <Send className="h-5 w-5" aria-hidden="true" />
                  </button>
                </form>
              ) : null}
            </section>

            {/* Primary Controls Row: Today's Memory + Conditional Call {Name} */}
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={!todaysMemory?.story.audio_url}
                onClick={handlePlayTodaysMemory}
                className={`flex min-h-[68px] items-center justify-center gap-3 rounded-2xl border-2 px-5 text-lg font-bold disabled:opacity-50 ${
                  highContrastLight
                    ? "border-[#11132A] bg-[#11132A] text-white"
                    : "border-white bg-white text-[#0E1126]"
                }`}
              >
                <Volume2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span>{langCfg.ui.todaysMemory}</span>
              </button>

              {activeCallMember ? (
                <a
                  href={`tel:${activeCallMember.phone}`}
                  className="flex min-h-[68px] items-center justify-center gap-3 rounded-2xl border-2 border-[#34D399] bg-[#065F46] px-5 text-lg font-bold text-white"
                >
                  <PhoneCall className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span>
                    {langCfg.ui.callLabel} {activeCallMember.name}
                  </span>
                </a>
              ) : null}
            </div>

            {/* Matched Photo & Jumped-In Audio Card */}
            {activeMatch || todaysMemory ? (
              <section className={`overflow-hidden rounded-3xl ${cardClass}`}>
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
                    className={`absolute left-3 top-3 rounded-xl px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide ${
                      isRealHumanVoice
                        ? "bg-[#0E1126] text-[#F5C451]"
                        : "bg-[#FF7A2F] text-[#0E1126]"
                    }`}
                  >
                    {badgeLabel}
                  </span>
                </div>

                <div className="space-y-4 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-2xl font-bold">
                      {activeMatch
                        ? activeMatch.speaker_name
                        : todaysMemory?.story.speaker_name}
                    </h2>
                    {jumpNotice ? (
                      <span className="rounded-xl bg-[#FF7A2F] px-3 py-1 text-xs font-bold text-[#0E1126]">
                        {jumpNotice}
                      </span>
                    ) : null}
                  </div>

                  {!isRealHumanVoice ? (
                    <p
                      className={`rounded-xl border-2 px-3.5 py-2.5 text-sm font-medium ${
                        highContrastLight
                          ? "border-[#C94B1A] bg-[#FFF5ED] text-[#8C310C]"
                          : "border-[#FF7A2F] bg-[#2A1914] text-[#FFD4BA]"
                      }`}
                    >
                      {activeAudioMode === "translated"
                        ? "Translated voice summary playing in your selected language."
                        : "Sample voice used for this demo clip. Real family uploads always play as Original voice."}
                    </p>
                  ) : null}

                  {/* Concise matched snippet first; full story tucked cleanly behind toggle */}
                  {displaySnippet ? (
                    <div className="space-y-2">
                      <p className="font-medium leading-relaxed">{displaySnippet}</p>
                      {activeMatch &&
                      displayTranscript &&
                      displayTranscript.trim() !== displaySnippet.trim() ? (
                        <div>
                          <button
                            type="button"
                            onClick={() => setShowFullTranscript((v) => !v)}
                            className={`inline-flex items-center gap-1 text-sm font-bold underline ${mutedText}`}
                          >
                            {showFullTranscript ? (
                              <>
                                <ChevronUp className="h-4 w-4" aria-hidden="true" />
                                <span>Hide full story text</span>
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                                <span>Show full story text</span>
                              </>
                            )}
                          </button>
                          {showFullTranscript ? (
                            <p
                              className={`mt-2 rounded-2xl border-2 p-3.5 leading-relaxed ${
                                highContrastLight
                                  ? "border-[#11132A]/20 bg-white text-[#11132A]"
                                  : "border-white/20 bg-[#0E1126] text-white"
                              }`}
                            >
                              {displayTranscript}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Ask {Name} next time — STRICTLY suppressed for deceased or hidden-contact members */}
                  {askResult?.topic_to_call && activeCallMember ? (
                    <div
                      className={`rounded-2xl border-2 p-4 text-sm ${
                        highContrastLight
                          ? "border-[#11132A] bg-white"
                          : "border-[#F5C451] bg-[#1D2248]"
                      }`}
                    >
                      <strong>Ask {activeCallMember.name} next time:</strong>{" "}
                      {askResult.topic_to_call}
                    </div>
                  ) : null}

                  {/* Combine 2/3 Voices on same photo */}
                  {activeMatch?.photo_id && (activeMatch.photo_story_count ?? 0) >= 2 ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        disabled={combining}
                        onClick={handleCombineActivePhoto}
                        className={`flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border-2 px-4 text-sm font-bold ${
                          highContrastLight
                            ? "border-[#11132A] bg-[#FFFBF0] text-[#11132A]"
                            : "border-[#F5C451] bg-[#242014] text-[#F5C451]"
                        }`}
                      >
                        {combining ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>
                          Combine {activeMatch.photo_story_count} Voices on This Photo
                        </span>
                      </button>
                      {combinedText ? (
                        <div
                          className={`rounded-2xl border-2 p-4 text-sm leading-relaxed ${
                            highContrastLight
                              ? "border-[#C88E1A] bg-[#FFFBF0] text-[#11132A]"
                              : "border-[#F5C451] bg-[#1B1D34] text-white"
                          }`}
                        >
                          <div className="mb-1 text-xs font-bold uppercase tracking-wide text-[#F5C451]">
                            Combined summary (all voices kept)
                          </div>
                          <p>{combinedText}</p>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-3">
                    {isPlayingAudio ? (
                      <button
                        type="button"
                        onClick={stopAllAudio}
                        className="flex min-h-[60px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#D92D20] px-5 text-lg font-bold text-white"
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
                        className="flex min-h-[60px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#FF7A2F] px-5 text-lg font-bold text-[#0E1126]"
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
                        className={`min-h-[60px] rounded-2xl border-2 px-4 text-sm font-bold ${
                          highContrastLight
                            ? "border-[#11132A] bg-white text-[#11132A]"
                            : "border-white text-white"
                        }`}
                      >
                        {activeMatch.is_sample || activeMatch.is_ai_audio
                          ? "Sample voice"
                          : "Original voice"}
                      </button>
                    ) : null}

                    {activeStoryId ? (
                      <Link
                        href={`/memory/${activeStoryId}/card`}
                        className={`inline-flex min-h-[60px] items-center justify-center gap-2 rounded-2xl border-2 px-4 text-sm font-bold ${
                          highContrastLight
                            ? "border-[#11132A] bg-white text-[#11132A]"
                            : "border-white/40 text-white"
                        }`}
                      >
                        <QrCode className="h-4 w-4" aria-hidden="true" />
                        <span>Postcard</span>
                      </Link>
                    ) : null}
                  </div>
                </div>
              </section>
            ) : null}

            {/* Not sure? Ask the Family fallback */}
            <button
              type="button"
              onClick={handleAskTheFamily}
              className={`flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 px-5 text-base font-bold ${
                highContrastLight
                  ? "border-[#11132A] bg-white text-[#11132A]"
                  : "border-white/45 bg-transparent text-white"
              }`}
            >
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
              <span>{langCfg.ui.askFamily}</span>
            </button>

            {familyQSent ? (
              <div className={`space-y-3 rounded-2xl p-5 ${cardClass}`}>
                <p className="text-sm font-semibold">{familyQSent.message}</p>
                {familyQSent.replyLink ? (
                  <>
                    <code
                      className={`block break-all rounded-xl p-2.5 text-xs ${
                        highContrastLight
                          ? "bg-white text-[#11132A]"
                          : "bg-[#0E1126] text-[#F5C451]"
                      }`}
                    >
                      {familyQSent.replyLink}
                    </code>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(familyQSent.replyLink!);
                          setCopiedReply(true);
                          setTimeout(() => setCopiedReply(false), 2000);
                        }}
                        className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-[#0E1126]"
                      >
                        {copiedReply ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        )}
                        {copiedReply ? "Copied" : "Copy link"}
                      </button>
                      {familyQSent.waUrl ? (
                        <a
                          href={familyQSent.waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#065F46] px-4 text-sm font-bold text-white"
                        >
                          <Share2 className="h-4 w-4" aria-hidden="true" />
                          Share on WhatsApp
                        </a>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
