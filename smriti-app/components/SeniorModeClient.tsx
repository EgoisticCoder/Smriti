"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  Mic,
  MicOff,
  Phone,
  Play,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import {
  playFoundWarmChord,
  playListeningChime,
  playUnansweredBell,
  unlockEarcons,
} from "@/lib/audio/earcons";
import { fetchJsonWithCache } from "@/lib/client/cache";
import { fetchSessionInfo, launchDemoSandbox } from "@/lib/client/session";
import type { AskMatch, AskResponse, HydratedPhoto, HydratedStory, HydratedTrip, StarterLang } from "@/lib/types";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";
import { BrandMark } from "./BrandMark";
import { useLanguage } from "./LanguageProvider";
import { SiteLangSwitcher } from "./SiteLangSwitcher";
import { useToast } from "./ToastProvider";

interface HelperInfo {
  name: string;
  phone: string;
}

interface MemoriesPayload {
  family: {
    id: string;
    display_name: string;
    is_sandbox: boolean;
    admin_support_name?: string | null;
    admin_support_phone?: string | null;
  };
  trips: HydratedTrip[];
  photos: HydratedPhoto[];
  stories: HydratedStory[];
  todays_memory: { story: HydratedStory; photo: HydratedPhoto | null } | null;
}

interface SeniorMemoryCard {
  tripTitle: string | null;
  photoUrl: string | null;
  quote: string;
  speakerName: string;
  voiceLabel: "Original voice" | "Sample voice" | "Translated voice";
  audioUrl: string | null;
  startMs: number;
  isDeceased: boolean;
  canCall: boolean;
  phone: string | null;
  siblings: Array<{
    story_id: string;
    speaker_name: string;
    quote: string;
    audio_url: string | null;
    voice_label: "Original voice" | "Sample voice" | "Translated voice";
    is_deceased: boolean;
    can_call: boolean;
    phone: string | null;
  }>;
}

/**
 * Full Voice-First Senior Mode Assistant:
 * - Change language by voice ("Switch to Bengali", "हिंदी में बोलो")
 * - Ask about family members, birthdays, trips, open questions & helpline by voice
 * - Small talk ("How are you?" / "आप कैसे हैं?") replies warmly — NEVER dumps a random memory
 * - Full memory card (matching /listen) with trip title, multi-voice speaker tabs & honest badges
 * - Automatic TTS in the selected language + optional auto-reopen mic for follow-ups
 */
export function SeniorModeClient() {
  const router = useRouter();
  const { lang, setLang, t } = useLanguage();
  const { showToast } = useToast();

  const [familyId, setFamilyId] = useState<string | null>(null);
  const [isSandbox, setIsSandbox] = useState(false);
  const [helper, setHelper] = useState<HelperInfo | null>(null);
  const [archive, setArchive] = useState<MemoriesPayload | null>(null);
  const [largeText, setLargeText] = useState(false);
  const [autoListen, setAutoListen] = useState(true);

  const [recording, setRecording] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [spokenText, setSpokenText] = useState("");
  const [heardText, setHeardText] = useState("");
  const [memoryCard, setMemoryCard] = useState<SeniorMemoryCard | null>(null);
  const [activeSiblingIdx, setActiveSiblingIdx] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const langRef = useRef<StarterLang>(lang);
  langRef.current = lang;
  const autoListenRef = useRef(autoListen);
  autoListenRef.current = autoListen;

  useEffect(() => {
    try {
      setLargeText(window.localStorage.getItem("smriti_large_text") === "1");
    } catch {
      // ignore
    }
    let active = true;
    fetchSessionInfo()
      .then(async (session) => {
        if (!session?.activeFamilyId) return;
        if (active) setFamilyId(session.activeFamilyId);
        const apply = (data: MemoriesPayload) => {
          if (!active) return;
          setArchive(data);
          setIsSandbox(Boolean(data.family?.is_sandbox));
          if (data.family?.admin_support_phone) {
            setHelper({
              name: data.family.admin_support_name || "Family Helper",
              phone: data.family.admin_support_phone,
            });
          }
        };
        const res = await fetchJsonWithCache<MemoriesPayload>(
          `memories:${session.activeFamilyId}`,
          `/api/memories?family_id=${encodeURIComponent(session.activeFamilyId)}`,
          apply
        );
        apply(res);
      })
      .catch(() => {});
    return () => {
      active = false;
      audioRef.current?.pause();
    };
  }, []);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.pause();
    }
    setPlaying(false);
  }, []);

  const toggleLargeText = () => {
    setLargeText((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("smriti_large_text", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const ensureFamily = useCallback(async (): Promise<string | null> => {
    if (familyId) return familyId;
    try {
      const fid = await launchDemoSandbox();
      setFamilyId(fid);
      setIsSandbox(true);
      const data = await fetchJsonWithCache<MemoriesPayload>(
        `memories:${fid}`,
        `/api/memories?family_id=${encodeURIComponent(fid)}`
      );
      setArchive(data);
      if (data.family?.admin_support_phone) {
        setHelper({
          name: data.family.admin_support_name || "Family Helper",
          phone: data.family.admin_support_phone,
        });
      }
      return fid;
    } catch {
      showToast("Please open or join a family first.", { tone: "error" });
      return null;
    }
  }, [familyId, showToast]);

  const startRecording = useCallback(async () => {
    unlockEarcons();
    stopAudio();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
      const rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        if (blob.size > 500) {
          void handleVoiceInput(blob);
        }
      };
      playListeningChime();
      rec.start();
      setRecording(true);
      window.setTimeout(() => {
        if (rec.state === "recording") {
          rec.stop();
          setRecording(false);
        }
      }, 26_000);
    } catch {
      showToast("Please allow microphone access to talk.", { tone: "error" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showToast, stopAudio]);

  const playAutoTtsUrlOrBase64 = useCallback(
    async (opts: { url?: string | null; base64?: string | null; startMs?: number; thenReopenMic?: boolean }) => {
      const src = opts.url || (opts.base64 ? `data:audio/mpeg;base64,${opts.base64}` : null);
      if (!src) {
        if (opts.thenReopenMic && autoListenRef.current) {
          window.setTimeout(() => void startRecording(), 450);
        }
        return;
      }
      try {
        if (!audioRef.current) audioRef.current = new Audio();
        const audio = audioRef.current;
        audio.onended = () => {
          setPlaying(false);
          if (opts.thenReopenMic && autoListenRef.current) {
            window.setTimeout(() => void startRecording(), 350);
          }
        };
        audio.onloadedmetadata = () => {
          if (opts.startMs && opts.startMs > 0 && Number.isFinite(audio.duration)) {
            audio.currentTime = Math.min(Math.max(0, opts.startMs / 1000 - 0.6), Math.max(0, audio.duration - 0.5));
          }
        };
        audio.src = src;
        await audio.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    },
    [startRecording]
  );

  const runMemorySearch = useCallback(
    async (fid: string, queryText: string, activeLang: StarterLang) => {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          family_id: fid,
          query_text: queryText,
          target_lang: activeLang,
        }),
      });
      const data = (await res.json()) as AskResponse & { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not search memories.");

      if (!data.found || !data.matches?.length) {
        playUnansweredBell();
        setMemoryCard(null);
        const msg = data.one_line_answer || t("seniorNoMatch");
        setSpokenText(msg);
        const ttsRes = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: msg.slice(0, 300), lang: activeLang }),
        }).catch(() => null);
        const ttsJson = ttsRes?.ok ? ((await ttsRes.json()) as { audio_base64?: string }) : null;
        await playAutoTtsUrlOrBase64({ base64: ttsJson?.audio_base64, thenReopenMic: true });
        return;
      }

      playFoundWarmChord();
      const first = data.matches[0]!;
      const photoObj = archive?.photos.find((p) => p.id === first.photo_id) ?? null;
      const tripTitle =
        archive?.trips.find((tr) => tr.id === photoObj?.trip_id)?.title ??
        photoObj?.occasion ??
        first.matched_tag ??
        null;

      // Include sibling voices attached to the same photo (e.g., Dadu, Ma & Riya!)
      const siblings =
        photoObj && photoObj.stories.length > 0
          ? photoObj.stories.map((st) => ({
              story_id: st.id,
              speaker_name: st.speaker_name,
              quote: st.transcript_clean || st.transcript_raw || "",
              audio_url: st.audio_url,
              voice_label: (st.is_sample || st.is_ai_audio ? "Sample voice" : "Original voice") as
                | "Original voice"
                | "Sample voice",
              is_deceased: st.speaker_is_deceased,
              can_call: st.speaker_can_call,
              phone: st.speaker_phone,
            }))
          : data.matches.map((m: AskMatch) => ({
              story_id: m.story_id,
              speaker_name: m.speaker_name,
              quote: m.matched_snippet || m.transcript || "",
              audio_url: m.audio_mode === "translated" ? m.translated_audio_url : m.original_audio_url,
              voice_label: m.voice_label,
              is_deceased: m.is_deceased,
              can_call: m.can_call,
              phone: m.phone_number_if_allowed,
            }));

      const matchUrl =
        (first.audio_mode === "translated" ? first.translated_audio_url : first.original_audio_url) ||
        null;

      setSpokenText(data.one_line_answer || first.matched_snippet || "");
      setActiveSiblingIdx(Math.max(0, siblings.findIndex((s) => s.story_id === first.story_id)));
      setMemoryCard({
        tripTitle,
        photoUrl: first.photo_url,
        quote: first.matched_snippet || first.transcript || "",
        speakerName: first.speaker_name,
        voiceLabel: first.voice_label,
        audioUrl: matchUrl,
        startMs: first.audio_mode === "translated" ? 0 : first.start_ms,
        isDeceased: first.is_deceased,
        canCall: first.can_call,
        phone: first.phone_number_if_allowed,
        siblings,
      });

      // Play translated/localized 1-line cue automatically, then jump straight into matching clip
      if (data.one_line_audio_url) {
        if (!audioRef.current) audioRef.current = new Audio();
        const audio = audioRef.current;
        audio.src = data.one_line_audio_url;
        audio.onended = () => {
          void playAutoTtsUrlOrBase64({
            url: matchUrl,
            startMs: first.audio_mode === "translated" ? 0 : first.start_ms,
          });
        };
        await audio.play().then(() => setPlaying(true)).catch(() => {
          void playAutoTtsUrlOrBase64({ url: matchUrl, startMs: first.audio_mode === "translated" ? 0 : first.start_ms });
        });
      } else {
        await playAutoTtsUrlOrBase64({
          url: matchUrl,
          startMs: first.audio_mode === "translated" ? 0 : first.start_ms,
        });
      }
    },
    [archive, playAutoTtsUrlOrBase64, t]
  );

  const handleVoiceInput = useCallback(
    async (blob: Blob) => {
      const fid = await ensureFamily();
      if (!fid) return;
      setThinking(true);
      try {
        const form = new FormData();
        form.append("family_id", fid);
        form.append("target_lang", langRef.current);
        form.append("audio", blob, blob.type.includes("mp4") ? "q.mp4" : "q.webm");

        const res = await fetch("/api/senior/assist", { method: "POST", body: form });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not hear that clearly.");

        setHeardText(data.query_text || "");
        const nextLang = (data.reply_lang || langRef.current) as StarterLang;
        if (data.intent === "switch_lang" && data.target_lang) {
          setLang(data.target_lang as StarterLang);
          showToast(`Switched language`, { tone: "info", body: data.spoken_reply });
        }

        if (data.intent === "navigate" && data.navigate_to) {
          setSpokenText(data.spoken_reply);
          await playAutoTtsUrlOrBase64({ base64: data.audio_base64 });
          router.push(data.navigate_to);
          return;
        }

        if (data.intent === "memory_search" && data.query_text) {
          await runMemorySearch(fid, data.query_text, nextLang);
          return;
        }

        // Small talk, family info, birthdays, open questions, helpline — NEVER dumps random memory!
        setMemoryCard(null);
        setSpokenText(data.spoken_reply || "");
        await playAutoTtsUrlOrBase64({
          base64: data.audio_base64,
          thenReopenMic: Boolean(data.needs_followup_mic),
        });
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not process voice.", { tone: "error" });
      } finally {
        setThinking(false);
      }
    },
    [ensureFamily, playAutoTtsUrlOrBase64, router, runMemorySearch, setLang, showToast]
  );

  const toggleRecording = () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
    } else {
      void startRecording();
    }
  };

  // Fixes the "invalid string input" crash — plays Today's Memory directly from DB & auto-translates if needed!
  const hearTodaysMemory = async () => {
    unlockEarcons();
    stopAudio();
    const fid = await ensureFamily();
    if (!fid) return;
    setThinking(true);
    try {
      const data =
        archive ??
        (await fetchJsonWithCache<MemoriesPayload>(
          `memories:${fid}`,
          `/api/memories?family_id=${encodeURIComponent(fid)}`
        ));
      setArchive(data);
      const tm = data.todays_memory;
      if (!tm) {
        setSpokenText(t("seniorNoMatch"));
        return;
      }
      const tripTitle =
        data.trips.find((tr) => tr.id === (tm.photo?.trip_id || tm.story.trip_id))?.title ??
        tm.photo?.occasion ??
        tm.story.occasion ??
        "Today's Memory";
      const siblings =
        tm.photo && tm.photo.stories.length > 0
          ? tm.photo.stories.map((st) => ({
              story_id: st.id,
              speaker_name: st.speaker_name,
              quote: st.transcript_clean || st.transcript_raw || "",
              audio_url: st.audio_url,
              voice_label: (st.is_sample || st.is_ai_audio ? "Sample voice" : "Original voice") as
                | "Original voice"
                | "Sample voice",
              is_deceased: st.speaker_is_deceased,
              can_call: st.speaker_can_call,
              phone: st.speaker_phone,
            }))
          : [
              {
                story_id: tm.story.id,
                speaker_name: tm.story.speaker_name,
                quote: tm.story.transcript_clean || tm.story.transcript_raw || "",
                audio_url: tm.story.audio_url,
                voice_label: (tm.story.is_sample || tm.story.is_ai_audio ? "Sample voice" : "Original voice") as
                  | "Original voice"
                  | "Sample voice",
                is_deceased: tm.story.speaker_is_deceased,
                can_call: tm.story.speaker_can_call,
                phone: tm.story.speaker_phone,
              },
            ];

      const rawQuote = tm.story.transcript_clean || tm.story.transcript_raw || "";
      let spoken = rawQuote;
      let audioUrl = tm.story.audio_url;
      let voiceLabel: "Original voice" | "Sample voice" | "Translated voice" =
        tm.story.is_sample || tm.story.is_ai_audio ? "Sample voice" : "Original voice";

      // If listener's active language differs from the story's language, translate & speak in selected language!
      if (lang !== tm.story.source_lang && rawQuote) {
        const trRes = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: rawQuote,
            source_lang: tm.story.source_lang,
            target_lang: lang,
          }),
        }).catch(() => null);
        if (trRes?.ok) {
          const trJson = (await trRes.json()) as { translated_text?: string };
          if (trJson.translated_text) {
            spoken = trJson.translated_text;
            voiceLabel = "Translated voice";
            const ttsRes = await fetch("/api/tts", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ text: spoken.slice(0, 300), lang }),
            }).catch(() => null);
            if (ttsRes?.ok) {
              const tj = (await ttsRes.json()) as { audio_base64?: string };
              if (tj.audio_base64) audioUrl = `data:audio/mpeg;base64,${tj.audio_base64}`;
            }
          }
        }
      }

      playFoundWarmChord();
      setActiveSiblingIdx(Math.max(0, siblings.findIndex((s) => s.story_id === tm.story.id)));
      setSpokenText(spoken);
      setMemoryCard({
        tripTitle,
        photoUrl: tm.photo?.signed_url ?? null,
        quote: spoken,
        speakerName: tm.story.speaker_name,
        voiceLabel,
        audioUrl,
        startMs: 0,
        isDeceased: tm.story.speaker_is_deceased,
        canCall: tm.story.speaker_can_call,
        phone: tm.story.speaker_phone,
        siblings,
      });
      await playAutoTtsUrlOrBase64({ url: audioUrl });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load today's memory.", {
        tone: "error",
      });
    } finally {
      setThinking(false);
    }
  };

  const activeSib = memoryCard?.siblings[activeSiblingIdx] ?? null;
  const shownSpeaker = activeSib?.speaker_name ?? memoryCard?.speakerName ?? "";
  const shownQuote = activeSib?.quote ?? memoryCard?.quote ?? "";
  const shownAudio = activeSib?.audio_url ?? memoryCard?.audioUrl ?? null;
  const shownVoiceLabel = activeSib?.voice_label ?? memoryCard?.voiceLabel ?? "Original voice";

  return (
    <main
      className={`min-h-[100svh] overflow-x-hidden bg-[#0E1126] px-4 pb-12 pt-4 text-white sm:px-8 ${
        largeText ? "smriti-large-text" : "text-base"
      }`}
    >
      <header className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-4">
        <div className="flex items-center gap-2.5">
          <BrandMark className="h-9 w-9" variant="light" />
          <span className="font-editorial text-2xl font-semibold tracking-tight text-white">
            Smriti
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SiteLangSwitcher tone="hero" />
          <button
            type="button"
            onClick={toggleLargeText}
            aria-pressed={largeText}
            aria-label="Toggle larger text"
            className={`cursor-pointer rounded-xl border-2 px-3 py-1.5 text-sm font-extrabold transition ${
              largeText
                ? "border-[#FF7A2F] bg-[#FF7A2F] text-[#0E1126]"
                : "border-white/35 text-white"
            }`}
          >
            A+
          </button>
          <button
            type="button"
            onClick={() => setAutoListen((v) => !v)}
            aria-pressed={autoListen}
            title="Auto-open mic for follow-ups"
            className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 px-2.5 py-1.5 text-xs font-bold ${
              autoListen ? "border-emerald-400 bg-emerald-700/40 text-emerald-100" : "border-white/25 text-white/70"
            }`}
          >
            {autoListen ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
            <span>Auto</span>
          </button>
        </div>
      </header>

      <section className="mx-auto mt-7 flex max-w-2xl flex-col items-center text-center">
        <h1 className="font-editorial break-words text-3xl font-semibold leading-tight text-white sm:text-5xl">
          {t("seniorTitle")}
        </h1>
        <p className="mt-2.5 max-w-md break-words text-sm text-[#DDD8EC] sm:text-base">
          {t("seniorSubtitle")}
        </p>

        {/* GIANT MIC BUTTON */}
        <button
          type="button"
          onClick={toggleRecording}
          disabled={thinking}
          aria-live="polite"
          className={`mt-7 flex h-44 w-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-full border-4 px-4 shadow-[0_24px_60px_-14px_rgba(255,122,47,0.55)] transition active:scale-95 disabled:opacity-60 sm:h-52 sm:w-52 ${
            recording
              ? "border-white bg-red-600 text-white"
              : "border-[#F5C451] bg-[#FF7A2F] text-[#0E1126] hover:bg-[#FF9254]"
          }`}
        >
          {thinking ? (
            <>
              <Loader2 className="h-12 w-12 animate-spin" />
              <span className="break-words text-sm font-extrabold leading-tight">
                {t("seniorThinking")}
              </span>
            </>
          ) : recording ? (
            <>
              <Square className="h-10 w-10 fill-current" />
              <span className="break-words text-sm font-extrabold leading-tight">
                {t("seniorListening")}
              </span>
            </>
          ) : (
            <>
              <Mic className="h-14 w-14" />
              <span className="break-words text-lg font-extrabold leading-tight">
                {t("seniorAskBtn")}
              </span>
            </>
          )}
        </button>

        {heardText ? (
          <p className="mt-4 max-w-lg break-words text-xs text-[#CFC9E0]">
            Heard: &ldquo;{heardText}&rdquo;
          </p>
        ) : null}

        {spokenText && !memoryCard ? (
          <div className="mt-5 w-full rounded-[24px] border-2 border-[#F5C451]/45 bg-[#171B3B] p-5 text-left">
            <p className="break-words text-lg font-medium leading-relaxed text-white">
              {spokenText}
            </p>
          </div>
        ) : null}

        {/* FULL RICH MEMORY CARD (matching /listen with Trip Name + Multi-Voice Switcher!) */}
        {memoryCard ? (
          <article className="mt-6 w-full overflow-hidden rounded-[28px] border-2 border-[#F5C451]/60 bg-[#171B3B] text-left">
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0E1126]">
              {memoryCard.photoUrl ? (
                <img
                  src={memoryCard.photoUrl}
                  alt={memoryCard.tripTitle ?? shownSpeaker}
                  className="h-full w-full object-cover"
                />
              ) : (
                <ArchivalPlaceholder hint={memoryCard.tripTitle ?? "puri"} />
              )}
              <span className="absolute left-3 top-3 rounded-xl bg-[#FF7A2F] px-3 py-1 text-xs font-extrabold uppercase text-[#0E1126]">
                {shownVoiceLabel}
              </span>
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              {memoryCard.tripTitle ? (
                <div className="text-xs font-bold uppercase tracking-wider text-[#F5C451]">
                  {memoryCard.tripTitle}
                </div>
              ) : null}

              {/* Switch between ALL voices attached to this photo! */}
              {memoryCard.siblings.length > 1 ? (
                <div className="flex flex-wrap gap-2">
                  {memoryCard.siblings.map((sib, idx) => (
                    <button
                      key={sib.story_id}
                      type="button"
                      onClick={() => {
                        setActiveSiblingIdx(idx);
                        stopAudio();
                        void playAutoTtsUrlOrBase64({ url: sib.audio_url });
                      }}
                      className={`cursor-pointer rounded-full border-2 px-3.5 py-1.5 text-xs font-bold transition ${
                        idx === activeSiblingIdx
                          ? "border-[#FF7A2F] bg-[#FF7A2F] text-[#0E1126]"
                          : "border-white/30 bg-white/10 text-white"
                      }`}
                    >
                      {sib.speaker_name}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="text-xl font-bold text-white">{shownSpeaker}</div>
              <p className="break-words text-base leading-relaxed text-[#E9E6F5]">
                {shownQuote}
              </p>

              {shownAudio ? (
                <button
                  type="button"
                  onClick={() => {
                    if (playing) stopAudio();
                    else void playAutoTtsUrlOrBase64({ url: shownAudio, startMs: activeSiblingIdx === 0 ? memoryCard.startMs : 0 });
                  }}
                  className="inline-flex min-h-[60px] w-full cursor-pointer items-center justify-center gap-3 rounded-2xl bg-[#FF7A2F] px-5 text-lg font-extrabold text-[#0E1126] hover:bg-[#FF9254]"
                >
                  {playing ? <Square className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
                  <span>{playing ? "Stop" : "Play Voice"}</span>
                </button>
              ) : null}

              {!activeSib?.is_deceased && activeSib?.can_call && activeSib.phone ? (
                <a
                  href={`tel:${activeSib.phone}`}
                  className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 text-base font-bold text-white"
                >
                  <Phone className="h-4 w-4" />
                  <span>Call {activeSib.speaker_name}</span>
                </a>
              ) : null}
            </div>
          </article>
        ) : null}

        {/* Simple primary controls */}
        <div className="mt-7 grid w-full gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={thinking}
            onClick={hearTodaysMemory}
            className="inline-flex min-h-[64px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-2 border-white/25 bg-white/10 px-4 text-base font-bold text-white transition hover:bg-white/20"
          >
            <Volume2 className="h-5 w-5 shrink-0 text-[#F5C451]" />
            <span className="break-words">{t("seniorTodayBtn")}</span>
          </button>

          {helper ? (
            <a
              href={`tel:${helper.phone}`}
              className="inline-flex min-h-[64px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-emerald-400/50 bg-emerald-700 px-4 text-base font-bold text-white transition hover:bg-emerald-600"
            >
              <Phone className="h-5 w-5 shrink-0" />
              <span className="break-words">{t("seniorCallHelper")}</span>
            </a>
          ) : (
            <div className="inline-flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-4 text-sm text-[#CFC9E0]">
              <Sparkles className="h-4 w-4 text-[#F5C451]" />
              <span>Your family is listening</span>
            </div>
          )}
        </div>

        <Link
          href={isSandbox ? "/" : "/dashboard"}
          className="mt-9 inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-xs font-semibold text-[#D0CBE0] transition hover:border-white hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{isSandbox ? "Back to Home Page" : t("seniorExit")}</span>
        </Link>
      </section>
    </main>
  );
}
