"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  Mic,
  PhoneCall,
  Play,
  Send,
  Square,
  Sun,
  Moon,
  Volume2,
  HelpCircle,
  Check,
  Copy,
  Share2,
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
import type { AskMatch, AskResponse, HydratedPhoto, HydratedStory, StarterLang } from "@/lib/types";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";

interface TodaysMemory {
  story: HydratedStory;
  photo: HydratedPhoto | null;
}

export function ListenClient() {
  const searchParams = useSearchParams();
  const isDemo = searchParams.get("demo") === "1";

  const [lang, setLang] = useState<StarterLang>("en-IN");
  const [highContrastLight, setHighContrastLight] = useState(false);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [noFamily, setNoFamily] = useState(false);

  const [todaysMemory, setTodaysMemory] = useState<TodaysMemory | null>(null);
  const [askResult, setAskResult] = useState<AskResponse | null>(null);
  const [activeMatch, setActiveMatch] = useState<AskMatch | null>(null);
  const [activeAudioBadge, setActiveAudioBadge] = useState<"original" | "translated">("original");
  const [jumpNotice, setJumpNotice] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Ask-the-family fallback modal state
  const [familyQSent, setFamilyQSent] = useState<{
    message: string;
    waUrl?: string;
    replyLink?: string;
  } | null>(null);
  const [copiedReply, setCopiedReply] = useState(false);
  const [showTextAsk, setShowTextAsk] = useState(false);
  const [textQuery, setTextQuery] = useState("");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const langCfg = getLanguageConfig(lang);

  // Load saved language on mount
  useEffect(() => {
    setLang(getStoredLang());
  }, []);

  const handleLangChange = (next: StarterLang) => {
    setLang(next);
    setStoredLang(next);
  };

  // Load active family & Today's Memory (NO autoplay!)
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
      badge: "original" | "translated",
      cueTag?: string | null
    ) => {
      const audio = audioRef.current;
      if (!audio || !url) return;
      await unlockEarcons();
      setActiveAudioBadge(badge);
      setJumpNotice(
        startMs > 0
          ? `${langCfg.ui.jumpCue} ${formatDurationMs(startMs)}${cueTag ? ` · ${cueTag}` : ""}`
          : cueTag ?? null
      );

      audio.onended = () => setIsPlayingAudio(false);
      audio.onloadedmetadata = () => {
        if (startMs > 0 && Number.isFinite(audio.duration)) {
          audio.currentTime = Math.min(startMs / 1000, Math.max(0, audio.duration - 0.5));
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

      // Play 1-line cue first if available, then jump straight into matched story moment
      const playMatchedMoment = () => {
        const useTranslated =
          first.audio_mode === "translated" && Boolean(first.translated_audio_url);
        const targetUrl = useTranslated
          ? first.translated_audio_url
          : first.original_audio_url;
        // Translated summary starts at 0; original recording jumps directly to start_ms!
        playUrlAt(
          targetUrl,
          useTranslated ? 0 : first.start_ms,
          useTranslated ? "translated" : "original",
          first.matched_tag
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
    async (blob: Blob, mimeType: string, extension: string) => {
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

        const res = await fetch("/api/ask", {
          method: "POST",
          body: form,
        });
        void mimeType;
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

  const handleStartMic = useCallback(async () => {
    if (!familyId) return;
    await unlockEarcons();
    stopAllAudio();
    playListeningChime();
    setErrorText(null);
    setStatusText(langCfg.ui.listening);
    // Let the gentle chime finish so it doesn't bleed into Dictate STT
    await new Promise((r) => window.setTimeout(r, 200));
    await recorder.startRecording();
  }, [familyId, langCfg.ui.listening, recorder, stopAllAudio]);

  const handleStopMic = useCallback(() => {
    recorder.stopRecording();
  }, [recorder]);

  // Keyboard support: Spacebar talk toggle/hold, Escape stops audio immediately
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (ev.key === "Escape") {
        stopAllAudio();
        if (recorder.state === "recording") recorder.stopRecording();
        setStatusText("Stopped.");
        return;
      }

      if (ev.code === "Space" && !ev.repeat) {
        ev.preventDefault();
        if (recorder.mode === "hold") {
          if (recorder.state !== "recording") handleStartMic();
        } else {
          if (recorder.state === "recording") handleStopMic();
          else handleStartMic();
        }
      }
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (ev.code === "Space" && recorder.mode === "hold" && recorder.state === "recording") {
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
  }, [handleStartMic, handleStopMic, recorder, stopAllAudio]);

  const handlePlayTodaysMemory = async () => {
    if (!todaysMemory?.story.audio_url) return;
    await unlockEarcons();
    setActiveMatch(null);
    setAskResult(null);
    setStatusText(
      `${todaysMemory.story.speaker_name}: ${todaysMemory.story.occasion ?? langCfg.ui.todaysMemory}`
    );
    playFoundWarmChord();
    playUrlAt(
      todaysMemory.story.audio_url,
      0,
      "original",
      todaysMemory.story.occasion ?? langCfg.ui.todaysMemory
    );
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
        message: "Saved to the family inbox! You can also share this one-time voice reply link:",
        replyLink: data.reply_link,
        waUrl: data.whatsapp_share_url,
      });
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : "Could not send question.");
    }
  };

  // High-contrast themes — zero Lenis, zero blur, zero film grain, zero pixel fonts!
  const bgClass = highContrastLight
    ? "bg-[#FFFFFF] text-[#11132A]"
    : "bg-[#0E1126] text-[#FFFFFF]";
  const cardClass = highContrastLight
    ? "border-2 border-[#11132A] bg-[#F6F6F9] text-[#11132A]"
    : "border-2 border-white/25 bg-[#171B3A] text-[#FFFFFF]";
  const mutedText = highContrastLight ? "text-[#2E3255]" : "text-[#E2E5F6]";

  // Strict privacy & remembrance guard for Call button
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

  const displayPhotoUrl = activeMatch
    ? activeMatch.photo_url
    : todaysMemory?.photo?.signed_url ?? null;
  const displayPhotoHint = activeMatch
    ? activeMatch.matched_tag ?? activeMatch.caption ?? "puri"
    : todaysMemory?.photo?.occasion ?? todaysMemory?.story.occasion ?? "puri";
  const displayTranscript = activeMatch
    ? activeMatch.transcript
    : todaysMemory?.story.transcript_clean ?? todaysMemory?.story.transcript_raw ?? null;

  return (
    <div
      lang={langCfg.htmlLang}
      className={`listen-surface min-h-screen transition-colors ${bgClass}`}
    >
      <audio
        ref={audioRef}
        onEnded={() => setIsPlayingAudio(false)}
        onPause={() => setIsPlayingAudio(false)}
        onPlay={() => setIsPlayingAudio(true)}
        className="hidden"
      />

      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-5 px-4 py-6 sm:px-6">
        {/* Top bar: Exit + EN/BN/HI Switcher + High-Contrast Light/Dark */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/calendar"
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 px-4 text-base font-semibold ${
              highContrastLight
                ? "border-[#11132A] bg-white text-[#11132A]"
                : "border-white/30 bg-[#171B3A] text-white"
            }`}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>Home</span>
          </Link>

          <div className="flex items-center gap-2" role="group" aria-label="Language switcher">
            {STARTER_LANGUAGES.map((l) => {
              const selected = lang === l.code;
              return (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => handleLangChange(l.code as StarterLang)}
                  aria-pressed={selected}
                  className={`min-h-[48px] min-w-[56px] rounded-2xl border-2 px-3 text-base font-bold ${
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

            <button
              type="button"
              onClick={() => setHighContrastLight((v) => !v)}
              aria-label={
                highContrastLight
                  ? "Switch to dark high-contrast theme"
                  : "Switch to light high-contrast theme"
              }
              className={`inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl border-2 ${
                highContrastLight
                  ? "border-[#11132A] bg-[#11132A] text-white"
                  : "border-white/35 bg-white text-[#11132A]"
              }`}
            >
              {highContrastLight ? (
                <Moon className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Sun className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {isDemo ? (
          <div
            className={`rounded-2xl border-2 px-4 py-3 text-base ${
              highContrastLight
                ? "border-[#11132A] bg-[#FFF4E8] text-[#11132A]"
                : "border-[#FF7A2F] bg-[#241B18] text-white"
            }`}
          >
            Demo Sandbox active. Try asking about <strong>&ldquo;railway station chai&rdquo;</strong> or <strong>&ldquo;blue tin recipe&rdquo;</strong>.
          </div>
        ) : null}

        {/* Live accessible status announcer */}
        <div aria-live="polite" role="status" className="min-h-[28px] text-lg font-medium">
          {statusText || (recorder.state === "recording" ? langCfg.ui.listening : "")}
        </div>

        {errorText || recorder.errorMessage ? (
          <div
            role="alert"
            className="rounded-2xl border-2 border-[#FF7A2F] bg-[#3A1610] px-5 py-4 text-base font-medium text-white"
          >
            {errorText || recorder.errorMessage}
          </div>
        ) : null}

        {loading ? (
          <div className={`rounded-3xl p-10 text-center text-lg ${cardClass}`}>
            Loading family memories…
          </div>
        ) : noFamily ? (
          <div className={`space-y-4 rounded-3xl p-8 text-center ${cardClass}`}>
            <h1 className="text-3xl font-bold">Open a family archive first</h1>
            <p className={`text-lg ${mutedText}`}>
              Join with an invite code or launch the Demo Sandbox from the home screen.
            </p>
            <Link
              href="/open"
              className="inline-flex min-h-[64px] items-center justify-center rounded-2xl bg-[#FF7A2F] px-8 text-xl font-bold text-[#0E1126]"
            >
              Open My Family
            </Link>
          </div>
        ) : (
          <>
            {/* Giant ASK Microphone Button (Hold OR Tap Mode) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <span className={`text-base font-medium ${mutedText}`}>
                  {recorder.mode === "hold" ? langCfg.ui.holdHint : langCfg.ui.tapHint}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    recorder.setMode(recorder.mode === "tap" ? "hold" : "tap")
                  }
                  className={`min-h-[44px] rounded-xl border-2 px-3 text-sm font-bold ${
                    highContrastLight
                      ? "border-[#11132A] bg-white text-[#11132A]"
                      : "border-white/35 bg-transparent text-white"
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
                    if (recorder.state === "recording") handleStopMic();
                    else handleStartMic();
                  }
                }}
                onPointerDown={() => {
                  if (recorder.mode === "hold" && recorder.state !== "recording") {
                    handleStartMic();
                  }
                }}
                onPointerUp={() => {
                  if (recorder.mode === "hold" && recorder.state === "recording") {
                    handleStopMic();
                  }
                }}
                className={`flex min-h-[140px] w-full flex-col items-center justify-center gap-3 rounded-3xl border-4 text-3xl font-bold transition ${
                  recorder.state === "recording"
                    ? "border-white bg-[#D92D20] text-white"
                    : thinking
                      ? "border-[#FF7A2F] bg-[#171B3A] text-white opacity-90"
                      : "border-[#FF7A2F] bg-[#FF7A2F] text-[#0E1126] active:scale-[0.99]"
                }`}
              >
                {thinking ? (
                  <>
                    <Loader2 className="h-12 w-12 animate-spin" aria-hidden="true" />
                    <span className="text-2xl">{langCfg.ui.thinking}</span>
                  </>
                ) : recorder.state === "recording" ? (
                  <>
                    <Square className="h-12 w-12 fill-current" aria-hidden="true" />
                    <span>
                      {langCfg.ui.stopListening} ({recorder.remainingSec}s)
                    </span>
                  </>
                ) : (
                  <>
                    <Mic className="h-12 w-12" aria-hidden="true" />
                    <span>{langCfg.ui.askButton}</span>
                  </>
                )}
              </button>

              {/* Optional keyboard/text search fallback for quiet rooms or mic-less devices */}
              <div className="flex justify-end">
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
                    className={`min-h-[56px] flex-1 rounded-2xl border-2 px-4 text-lg ${
                      highContrastLight
                        ? "border-[#11132A] bg-white text-[#11132A]"
                        : "border-white/40 bg-[#171B3A] text-white placeholder:text-white/60"
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={thinking || !textQuery.trim()}
                    aria-label="Send question"
                    className="inline-flex min-h-[56px] min-w-[64px] items-center justify-center rounded-2xl bg-[#FF7A2F] px-5 font-bold text-[#0E1126]"
                  >
                    <Send className="h-6 w-6" aria-hidden="true" />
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
                className={`flex min-h-[72px] items-center justify-center gap-3 rounded-2xl border-2 px-5 text-xl font-bold disabled:opacity-50 ${
                  highContrastLight
                    ? "border-[#11132A] bg-[#11132A] text-white"
                    : "border-white bg-white text-[#0E1126]"
                }`}
              >
                <Volume2 className="h-7 w-7" aria-hidden="true" />
                <span>{langCfg.ui.todaysMemory}</span>
              </button>

              {activeCallMember ? (
                <a
                  href={`tel:${activeCallMember.phone}`}
                  className="flex min-h-[72px] items-center justify-center gap-3 rounded-2xl border-2 border-[#34D399] bg-[#065F46] px-5 text-xl font-bold text-white"
                >
                  <PhoneCall className="h-7 w-7" aria-hidden="true" />
                  <span>
                    {langCfg.ui.callLabel} {activeCallMember.name}
                  </span>
                </a>
              ) : null}
            </div>

            {/* Matched Photo & Jumped-In Audio Card */}
            {(activeMatch || todaysMemory) ? (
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
                    className={`absolute left-3 top-3 rounded-xl px-3 py-1.5 text-sm font-bold ${
                      activeAudioBadge === "original"
                        ? "bg-[#0E1126] text-[#F5C451]"
                        : "bg-[#FF7A2F] text-[#0E1126]"
                    }`}
                  >
                    {activeAudioBadge === "original"
                      ? langCfg.ui.originalVoice
                      : langCfg.ui.translatedVoice}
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
                      <span className="rounded-xl bg-[#FF7A2F] px-3 py-1 text-sm font-bold text-[#0E1126]">
                        {jumpNotice}
                      </span>
                    ) : null}
                  </div>

                  {displayTranscript ? (
                    <p className="text-lg leading-relaxed">{displayTranscript}</p>
                  ) : null}

                  {askResult?.topic_to_call && activeCallMember ? (
                    <div
                      className={`rounded-2xl border-2 p-4 text-base ${
                        highContrastLight
                          ? "border-[#11132A] bg-white"
                          : "border-[#F5C451] bg-[#1D2248]"
                      }`}
                    >
                      <strong>Topic to call about:</strong> {askResult.topic_to_call}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-3">
                    {isPlayingAudio ? (
                      <button
                        type="button"
                        onClick={stopAllAudio}
                        className="flex min-h-[64px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#D92D20] px-6 text-xl font-bold text-white"
                      >
                        <Square className="h-6 w-6 fill-current" aria-hidden="true" />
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
                            playUrlAt(
                              useTrans
                                ? activeMatch.translated_audio_url
                                : activeMatch.original_audio_url,
                              useTrans ? 0 : activeMatch.start_ms,
                              useTrans ? "translated" : "original",
                              activeMatch.matched_tag
                            );
                          } else {
                            handlePlayTodaysMemory();
                          }
                        }}
                        className="flex min-h-[64px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#FF7A2F] px-6 text-xl font-bold text-[#0E1126]"
                      >
                        <Play className="h-6 w-6 fill-current" aria-hidden="true" />
                        <span>{langCfg.ui.playStory}</span>
                      </button>
                    )}

                    {/* Always allow hearing raw original voice even when translated summary exists */}
                    {activeMatch?.translated_audio_url && activeMatch.original_audio_url ? (
                      <button
                        type="button"
                        onClick={() =>
                          playUrlAt(
                            activeMatch.original_audio_url,
                            activeMatch.start_ms,
                            "original",
                            activeMatch.matched_tag
                          )
                        }
                        className={`min-h-[64px] rounded-2xl border-2 px-5 text-base font-bold ${
                          highContrastLight
                            ? "border-[#11132A] bg-white text-[#11132A]"
                            : "border-white text-white"
                        }`}
                      >
                        {langCfg.ui.originalVoice}
                      </button>
                    ) : null}
                  </div>
                </div>
              </section>
            ) : null}

            {/* Not sure? Ask the Family fallback */}
            <button
              type="button"
              onClick={handleAskTheFamily}
              className={`flex min-h-[64px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 px-5 text-lg font-bold ${
                highContrastLight
                  ? "border-[#11132A] bg-white text-[#11132A]"
                  : "border-white/45 bg-transparent text-white"
              }`}
            >
              <HelpCircle className="h-6 w-6" aria-hidden="true" />
              <span>{langCfg.ui.askFamily}</span>
            </button>

            {familyQSent ? (
              <div className={`space-y-3 rounded-2xl p-5 ${cardClass}`}>
                <p className="text-base font-semibold">{familyQSent.message}</p>
                {familyQSent.replyLink ? (
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(familyQSent.replyLink!);
                        setCopiedReply(true);
                        setTimeout(() => setCopiedReply(false), 2000);
                      }}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-white px-4 text-base font-bold text-[#0E1126]"
                    >
                      {copiedReply ? (
                        <Check className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Copy className="h-5 w-5" aria-hidden="true" />
                      )}
                      {copiedReply ? "Copied" : "Copy link"}
                    </button>
                    {familyQSent.waUrl ? (
                      <a
                        href={familyQSent.waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#065F46] px-4 text-base font-bold text-white"
                      >
                        <Share2 className="h-5 w-5" aria-hidden="true" />
                        Share on WhatsApp
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
