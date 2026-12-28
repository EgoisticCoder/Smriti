"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Mic, Phone, Play, Sparkles, Square, Volume2 } from "lucide-react";
import { fetchSessionInfo, launchDemoSandbox } from "@/lib/client/session";
import {
  playFoundWarmChord,
  playListeningChime,
  unlockEarcons,
} from "@/lib/audio/earcons";
import { BrandMark } from "./BrandMark";
import { SiteLangSwitcher } from "./SiteLangSwitcher";
import { useLanguage } from "./LanguageProvider";
import { useToast } from "./ToastProvider";

interface HelperInfo {
  name: string;
  phone: string;
}

interface AnswerState {
  oneLine: string;
  audioUrl: string | null;
  photoUrl: string | null;
  speakerName: string | null;
  isTranslated: boolean;
  isSample: boolean;
  found: boolean;
}

/**
 * Ultra-simple ZERO-NAVIGATION Senior Mode.
 * Ready to speak immediately on open — no tabs, no nested menus, high contrast, giant buttons.
 */
export function SeniorModeClient() {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [helper, setHelper] = useState<HelperInfo | null>(null);
  const [largeText, setLargeText] = useState(false);
  const [recording, setRecording] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [answer, setAnswer] = useState<AnswerState | null>(null);
  const [playing, setPlaying] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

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
        const res = await fetch(`/api/memories?family_id=${encodeURIComponent(session.activeFamilyId)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (active && data.family?.admin_support_phone) {
          setHelper({
            name: data.family.admin_support_name || "Family Helper",
            phone: data.family.admin_support_phone,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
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
      const sandboxFamilyId = await launchDemoSandbox();
      setFamilyId(sandboxFamilyId);
      return sandboxFamilyId;
    } catch {
      showToast("Please open or join a family first.", { tone: "error" });
      return null;
    }
  }, [familyId, showToast]);

  const askByBlob = useCallback(
    async (blob: Blob) => {
      const fid = await ensureFamily();
      if (!fid) return;
      setThinking(true);
      setAnswer(null);
      try {
        const form = new FormData();
        form.append("family_id", fid);
        form.append("lang", lang);
        form.append("audio", blob, blob.type.includes("mp4") ? "q.mp4" : "q.webm");

        const res = await fetch("/api/ask", { method: "POST", body: form });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not hear that clearly.");

        const match = data.matches?.[0] ?? null;
        const oneLine =
          data.one_line_answer ||
          (data.found ? match?.matched_snippet || match?.transcript : t("seniorNoMatch"));
        const nextAnswer: AnswerState = {
          found: Boolean(data.found),
          oneLine: oneLine || t("seniorNoMatch"),
          audioUrl:
            (match?.audio_mode === "translated"
              ? match?.translated_audio_url
              : match?.original_audio_url) ||
            data.one_line_audio_url ||
            null,
          photoUrl: match?.photo_url || null,
          speakerName: match?.speaker_name || null,
          isTranslated: match?.audio_mode === "translated",
          isSample: Boolean(match?.is_sample || match?.is_ai_audio),
        };
        setAnswer(nextAnswer);
        if (nextAnswer.found) playFoundWarmChord();
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not check memories.", {
          tone: "error",
        });
      } finally {
        setThinking(false);
      }
    },
    [ensureFamily, lang, showToast, t]
  );

  const toggleRecording = async () => {
    unlockEarcons();
    audioRef.current?.pause();
    setPlaying(false);

    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size > 500) askByBlob(blob);
      };
      playListeningChime();
      recorder.start();
      setRecording(true);
      window.setTimeout(() => {
        if (recorder.state === "recording") {
          recorder.stop();
          setRecording(false);
        }
      }, 28_000);
    } catch {
      showToast("Please allow microphone access to speak.", { tone: "error" });
    }
  };

  const hearTodaysMemory = async () => {
    unlockEarcons();
    const fid = await ensureFamily();
    if (!fid) return;
    setThinking(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          family_id: fid,
          lang,
          question_text: "Tell me today's favorite family memory",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load today's memory.");
      const match = data.matches?.[0] ?? null;
      setAnswer({
        found: Boolean(data.found),
        oneLine: data.one_line_answer || match?.matched_snippet || match?.transcript || t("seniorNoMatch"),
        audioUrl:
          (match?.audio_mode === "translated"
            ? match?.translated_audio_url
            : match?.original_audio_url) ||
          data.one_line_audio_url ||
          null,
        photoUrl: match?.photo_url || null,
        speakerName: match?.speaker_name || null,
        isTranslated: match?.audio_mode === "translated",
        isSample: Boolean(match?.is_sample || match?.is_ai_audio),
      });
      if (data.found) playFoundWarmChord();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load memory.", { tone: "error" });
    } finally {
      setThinking(false);
    }
  };

  const playAnswerAudio = async () => {
    if (!answer?.audioUrl) return;
    unlockEarcons();
    if (playing) {
      audioRef.current?.pause();
      setPlaying(false);
      return;
    }
    try {
      if (!audioRef.current) audioRef.current = new Audio();
      audioRef.current.src = answer.audioUrl;
      audioRef.current.onended = () => setPlaying(false);
      await audioRef.current.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  };

  return (
    <main
      className={`min-h-[100svh] bg-[#0E1126] px-4 pb-12 pt-4 text-white sm:px-8 ${
        largeText ? "text-[1.18rem]" : "text-base"
      }`}
    >
      {/* Ultra-minimal top bar: Logo + single language switcher + A+ + Exit */}
      <header className="mx-auto flex max-w-2xl items-center justify-between gap-2 pb-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <BrandMark className="h-9 w-9" variant="light" />
          <span className="font-editorial text-2xl font-semibold tracking-tight text-white">
            Smriti
          </span>
        </div>

        <div className="flex items-center gap-2">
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
        </div>
      </header>

      <section className="mx-auto mt-8 flex max-w-2xl flex-col items-center text-center">
        <h1
          className={`font-editorial font-semibold leading-tight text-white ${
            largeText ? "text-5xl sm:text-6xl" : "text-4xl sm:text-5xl"
          }`}
        >
          {t("seniorTitle")}
        </h1>
        <p className="mt-3 max-w-md text-[#DDD8EC]">{t("seniorSubtitle")}</p>

        {/* GIANT PRIMARY VOICE BUTTON */}
        <button
          type="button"
          onClick={toggleRecording}
          disabled={thinking}
          aria-live="polite"
          className={`mt-8 flex h-48 w-48 cursor-pointer flex-col items-center justify-center gap-3 rounded-full border-4 shadow-[0_24px_60px_-14px_rgba(255,122,47,0.55)] transition active:scale-95 disabled:opacity-60 sm:h-56 sm:w-56 ${
            recording
              ? "border-white bg-red-600 text-white"
              : "border-[#F5C451] bg-[#FF7A2F] text-[#0E1126] hover:bg-[#FF9254]"
          }`}
        >
          {thinking ? (
            <>
              <Loader2 className="h-14 w-14 animate-spin" />
              <span className="text-lg font-extrabold">{t("seniorThinking")}</span>
            </>
          ) : recording ? (
            <>
              <Square className="h-12 w-12 fill-current" />
              <span className="px-4 text-base font-extrabold leading-tight">
                {t("seniorListening")}
              </span>
            </>
          ) : (
            <>
              <Mic className="h-16 w-16" />
              <span className="text-xl font-extrabold">{t("seniorAskBtn")}</span>
            </>
          )}
        </button>

        {/* Matched answer card */}
        {answer ? (
          <div className="mt-8 w-full overflow-hidden rounded-[28px] border-2 border-[#F5C451]/60 bg-[#171B3B] text-left">
            {answer.photoUrl ? (
              <img
                src={answer.photoUrl}
                alt={answer.speakerName ?? "Family memory"}
                className="aspect-[16/9] w-full object-cover"
              />
            ) : null}
            <div className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-[#F5C451]">
                <span>{answer.speakerName ?? "Smriti"}</span>
                <span>
                  {answer.isTranslated
                    ? "Translated voice"
                    : answer.isSample
                      ? "Sample voice"
                      : "Original voice"}
                </span>
              </div>
              <p className="text-xl font-medium leading-snug text-white sm:text-2xl">
                {answer.oneLine}
              </p>
              {answer.audioUrl ? (
                <button
                  type="button"
                  onClick={playAnswerAudio}
                  className="inline-flex min-h-[64px] w-full cursor-pointer items-center justify-center gap-3 rounded-2xl bg-[#FF7A2F] px-6 text-lg font-extrabold text-[#0E1126] hover:bg-[#FF9254]"
                >
                  {playing ? <Square className="h-6 w-6 fill-current" /> : <Play className="h-6 w-6 fill-current" />}
                  <span>{playing ? "Stop" : "Play Voice"}</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Only 2 calm secondary actions */}
        <div className="mt-8 grid w-full gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={thinking}
            onClick={hearTodaysMemory}
            className="inline-flex min-h-[68px] cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-2 border-white/25 bg-white/10 px-5 text-base font-bold text-white transition hover:bg-white/20"
          >
            <Volume2 className="h-5 w-5 text-[#F5C451]" />
            <span>{t("seniorTodayBtn")}</span>
          </button>

          {helper ? (
            <a
              href={`tel:${helper.phone}`}
              className="inline-flex min-h-[68px] items-center justify-center gap-2.5 rounded-2xl border-2 border-emerald-400/50 bg-emerald-700 px-5 text-base font-bold text-white transition hover:bg-emerald-600"
            >
              <Phone className="h-5 w-5" />
              <span>{t("seniorCallHelper")}</span>
            </a>
          ) : (
            <div className="inline-flex min-h-[68px] items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 text-sm text-[#CFC9E0]">
              <Sparkles className="h-4 w-4 text-[#F5C451]" />
              <span>Your family is listening</span>
            </div>
          )}
        </div>

        <Link
          href="/dashboard"
          className="mt-10 inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-xs font-semibold text-[#D0CBE0] transition hover:border-white hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{t("seniorExit")}</span>
        </Link>
      </section>
    </main>
  );
}
