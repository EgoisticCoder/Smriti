"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, Mic, RotateCcw, Sparkles, Square, Volume2, VolumeX } from "lucide-react";
import type { StarterLang } from "@/lib/types";
import { useLanguage } from "./LanguageProvider";

type VoiceStep =
  | "idle"
  | "choose_intent"
  | "create_family_name"
  | "confirm_family_name"
  | "create_your_name"
  | "confirm_your_name"
  | "create_phone"
  | "confirm_phone"
  | "join_your_name"
  | "confirm_join_name"
  | "join_code"
  | "confirm_join"
  | "done";

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

interface ParsedVoice {
  intent: "create" | "join" | "yes" | "no" | "skip" | "provide_value" | "update_other_field" | "unclear";
  family_name: string | null;
  your_name: string | null;
  phone: string | null;
  invite_code: string | null;
  confirmed: boolean;
  spoken_reply: string | null;
}

function friendlyVoiceError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes("at least 2") || m.includes("too_small") || m.includes("min") || m.includes("length")) {
    return "That name is a bit too short. Please say at least two letters and try again.";
  }
  if (m.includes("at most 80") || m.includes("too_big") || m.includes("max") || m.includes("80 characters")) {
    return "That name is a bit too long. Please shorten it and say it again.";
  }
  if (m.includes("phone") || m.includes("32")) {
    return "That phone number didn't sound quite right. Please say 10 digits, or say skip.";
  }
  if (m.includes("invite") && m.includes("not found")) {
    return "I couldn't find that invite code. Please check the message and try again.";
  }
  if (m.includes("expired") || m.includes("revoked") || m.includes("exhausted")) {
    return "That invite code is no longer active. Please ask your family admin for a fresh link.";
  }
  return "Something didn't go through just now. Let's try that step once more.";
}

export interface VoiceGuideCallbacks {
  onFillCreate: (vals: { familyName?: string; yourName?: string; phone?: string }) => void;
  onSubmitCreate: (vals: { familyName: string; yourName: string; phone: string }) => Promise<void>;
  onFillJoin: (vals: { yourName?: string; inviteCode?: string }) => void;
  onSubmitJoin: (vals: { yourName: string; inviteCode: string }) => Promise<void>;
  prefilledCode?: string;
  lang: StarterLang;
}

function fallbackYes(text: string): boolean {
  return /\b(yes|yeah|yep|correct|right|haan|ha|ji|thik|ok|okay|sure|confirm|হ্যাঁ|ঠিক|हाँ|सही)\b/i.test(text);
}

function fallbackNo(text: string): boolean {
  return /\b(no|nope|wrong|again|repeat|na|nahin|nahi|change|retry|না|नहीं)\b/i.test(text);
}

/**
 * Smart Voice Onboarding powered by Sarvam 105B entity extraction + Bulbul v4 Flash playback.
 * Saying "I want my family to be named as Test" cleanly extracts "Test" — never the filler words!
 */
export function VoiceOnboardingGuide(props: VoiceGuideCallbacks) {
  const { t } = useLanguage();
  const [step, setStep] = useState<VoiceStep>("idle");
  const [listening, setListening] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [assistantLine, setAssistantLine] = useState(
    "Tap Start Voice Setup and say things naturally — e.g. \"I want my family to be named as Sen Family\"."
  );
  const [heardText, setHeardText] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [draftFamily, setDraftFamily] = useState("");
  const [draftName, setDraftName] = useState("");
  const [draftPhone, setDraftPhone] = useState("");
  const [draftCode, setDraftCode] = useState(props.prefilledCode ?? "");

  const recRef = useRef<SpeechRecLike | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      audioRef.current?.pause();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speak = useCallback(
    async (text: string): Promise<void> => {
      setAssistantLine(text);
      audioRef.current?.pause();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      // Prefer natural Sarvam Bulbul v4 Flash voice in user's active language
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: text.slice(0, 300), lang: props.lang }),
        });
        if (res.ok) {
          const data = (await res.json()) as { audio_base64?: string };
          if (data.audio_base64 && mountedRef.current) {
            await new Promise<void>((resolve) => {
              const audio = new Audio(`data:audio/mpeg;base64,${data.audio_base64}`);
              audioRef.current = audio;
              audio.onended = () => resolve();
              audio.onerror = () => resolve();
              audio.play().catch(() => resolve());
            });
            return;
          }
        }
      } catch {
        // fall through to browser speechSynthesis
      }

      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      await new Promise<void>((resolve) => {
        try {
          const u = new SpeechSynthesisUtterance(text);
          u.lang = props.lang;
          u.rate = 0.95;
          u.onend = () => resolve();
          u.onerror = () => resolve();
          window.speechSynthesis.speak(u);
        } catch {
          resolve();
        }
      });
    },
    [props.lang]
  );

  const listenOnce = useCallback((): Promise<string> => {
    return new Promise((resolve) => {
      if (typeof window === "undefined") return resolve("");
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecLike;
        webkitSpeechRecognition?: new () => SpeechRecLike;
      };
      const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Rec) return resolve("");

      try {
        const rec = new Rec();
        recRef.current = rec;
        rec.lang = props.lang;
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        setListening(true);
        let settled = false;
        const done = (val: string) => {
          if (settled) return;
          settled = true;
          if (mountedRef.current) setListening(false);
          resolve(val.trim());
        };
        rec.onresult = (ev) => {
          const txt = ev.results?.[0]?.[0]?.transcript ?? "";
          setHeardText(txt);
          done(txt);
        };
        rec.onerror = () => done("");
        rec.onend = () => done("");
        rec.start();
      } catch {
        setListening(false);
        resolve("");
      }
    });
  }, [props.lang]);

  const parseWithSarvam105B = useCallback(
    async (transcript: string, currentStep: VoiceStep): Promise<ParsedVoice | null> => {
      if (currentStep === "idle" || currentStep === "done") return null;
      setParsing(true);
      try {
        const res = await fetch("/api/voice-guide/parse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript,
            step: currentStep,
            lang: props.lang,
            current_fields: {
              family_name: draftFamily || undefined,
              your_name: draftName || undefined,
              phone: draftPhone || undefined,
              invite_code: draftCode || undefined,
            },
          }),
        });
        if (!res.ok) return null;
        return (await res.json()) as ParsedVoice;
      } catch {
        return null;
      } finally {
        if (mountedRef.current) setParsing(false);
      }
    },
    [draftCode, draftFamily, draftName, draftPhone, props.lang]
  );

  const processInput = useCallback(
    async (raw: string, currentStep: VoiceStep) => {
      const text = raw.trim();
      if (!text) return;
      setHeardText(text);

      const parsed = await parseWithSarvam105B(text, currentStep);
      const yes = parsed?.intent === "yes" || parsed?.confirmed || fallbackYes(text);
      const no = parsed?.intent === "no" || fallbackNo(text);

      // Apply any opportunistically extracted clean entities right away!
      if (parsed?.family_name) {
        setDraftFamily(parsed.family_name);
        props.onFillCreate({ familyName: parsed.family_name });
      }
      if (parsed?.your_name) {
        setDraftName(parsed.your_name);
        if (currentStep.startsWith("join")) props.onFillJoin({ yourName: parsed.your_name });
        else props.onFillCreate({ yourName: parsed.your_name });
      }
      if (parsed?.phone) {
        setDraftPhone(parsed.phone);
        props.onFillCreate({ phone: parsed.phone });
      }
      if (parsed?.invite_code) {
        setDraftCode(parsed.invite_code);
        props.onFillJoin({ inviteCode: parsed.invite_code });
      }

      // Cross-field correction: e.g. user is on "name" step and says "change phone number to 98..."
      if (parsed?.intent === "update_other_field") {
        await speak(
          parsed.spoken_reply ||
            "Got it, I updated that detail for you. Now let's continue where we were — please tell me your answer again."
        );
        const heard = await listenOnce();
        if (heard) await processInput(heard, currentStep);
        return;
      }

      if (currentStep === "choose_intent") {
        if (parsed?.intent === "join" || /join|code|invite/i.test(text)) {
          if (parsed?.your_name) {
            setStep("confirm_join_name");
            await speak(
              parsed.spoken_reply || `You said your name is ${parsed.your_name}. Is that right?`
            );
            const heard = await listenOnce();
            if (heard) await processInput(heard, "confirm_join_name");
          } else {
            setStep("join_your_name");
            await speak("Great! Let's join your family. What is your name?");
            const heard = await listenOnce();
            if (heard) await processInput(heard, "join_your_name");
          }
        } else if (parsed?.family_name) {
          setStep("confirm_family_name");
          await speak(
            parsed.spoken_reply || `I heard family name "${parsed.family_name}". Is that right?`
          );
          const heard = await listenOnce();
          if (heard) await processInput(heard, "confirm_family_name");
        } else {
          setStep("create_family_name");
          await speak("Wonderful! What should we call your family album?");
          const heard = await listenOnce();
          if (heard) await processInput(heard, "create_family_name");
        }
        return;
      }

      if (currentStep === "create_family_name") {
        const cleanFamily = parsed?.family_name?.trim() || text;
        if (cleanFamily.length < 2) {
          await speak("That family name is a bit too short. Please say at least two letters.");
          const retry = await listenOnce();
          if (retry) await processInput(retry, "create_family_name");
          return;
        }
        if (cleanFamily.length > 80) {
          await speak("That family name is too long. Please shorten it and say it again.");
          const retry = await listenOnce();
          if (retry) await processInput(retry, "create_family_name");
          return;
        }
        setDraftFamily(cleanFamily);
        props.onFillCreate({ familyName: cleanFamily });
        setStep("confirm_family_name");
        await speak(
          parsed?.spoken_reply ||
            `Got it! Your family name is "${cleanFamily}". Is that right?`
        );
        const heard = await listenOnce();
        if (heard) await processInput(heard, "confirm_family_name");
        return;
      }

      if (currentStep === "confirm_family_name") {
        if (yes) {
          if (draftName) {
            setStep("confirm_your_name");
            await speak(`And your name is ${draftName}. Is that right?`);
            const heard = await listenOnce();
            if (heard) await processInput(heard, "confirm_your_name");
          } else {
            setStep("create_your_name");
            await speak("Perfect! Now, what is your name?");
            const heard = await listenOnce();
            if (heard) await processInput(heard, "create_your_name");
          }
        } else if (no) {
          setStep("create_family_name");
          await speak("No problem! Please say your family name again.");
          const heard = await listenOnce();
          if (heard) await processInput(heard, "create_family_name");
        }
        return;
      }

      if (currentStep === "create_your_name") {
        const cleanName = parsed?.your_name?.trim() || text;
        setDraftName(cleanName);
        props.onFillCreate({ yourName: cleanName });
        setStep("confirm_your_name");
        await speak(
          parsed?.spoken_reply || `You said your name is ${cleanName}. Is that right?`
        );
        const heard = await listenOnce();
        if (heard) await processInput(heard, "confirm_your_name");
        return;
      }

      if (currentStep === "confirm_your_name") {
        if (yes) {
          setStep("create_phone");
          await speak(
            "Great! Share your phone number so family can call you for help, or say skip."
          );
          const heard = await listenOnce();
          if (heard) await processInput(heard, "create_phone");
        } else if (no) {
          setStep("create_your_name");
          await speak("Sorry about that. Please say your name again.");
          const heard = await listenOnce();
          if (heard) await processInput(heard, "create_your_name");
        }
        return;
      }

      if (currentStep === "create_phone") {
        const skip = parsed?.intent === "skip" || /skip|none|no|later/i.test(text);
        const cleanPhone = skip
          ? ""
          : (parsed?.phone ?? text.replace(/[^\d+]/g, "")).slice(0, 20);
        setDraftPhone(cleanPhone);
        props.onFillCreate({ phone: cleanPhone });
        setStep("confirm_phone");
        await speak(
          cleanPhone
            ? `I heard a phone number ending in ${cleanPhone.slice(-4)}. Should I create ${draftFamily} for ${draftName} now?`
            : `Okay, skipping phone number. Should I create ${draftFamily} for ${draftName} now?`
        );
        const heard = await listenOnce();
        if (heard) await processInput(heard, "confirm_phone");
        return;
      }

      if (currentStep === "confirm_phone") {
        if (yes) {
          setBusy(true);
          try {
            await props.onSubmitCreate({
              familyName: draftFamily,
              yourName: draftName,
              phone: draftPhone,
            });
            setStep("done");
            await speak(`Welcome home, ${draftName}! Your family archive is ready.`);
          } catch (err) {
            await speak(friendlyVoiceError(err instanceof Error ? err.message : ""));
            const nextStep: VoiceStep =
              (err instanceof Error && err.message.toLowerCase().includes("family")) || draftFamily.length < 2
                ? "create_family_name"
                : "create_phone";
            setStep(nextStep);
            const retry = await listenOnce();
            if (retry) await processInput(retry, nextStep);
          } finally {
            setBusy(false);
          }
        } else {
          setStep("create_phone");
          await speak("Please say your phone number again, or say skip.");
        }
        return;
      }

      if (currentStep === "join_your_name") {
        const cleanName = parsed?.your_name?.trim() || text;
        setDraftName(cleanName);
        props.onFillJoin({ yourName: cleanName });
        setStep("confirm_join_name");
        await speak(
          parsed?.spoken_reply || `You said your name is ${cleanName}. Is that right?`
        );
        const heard = await listenOnce();
        if (heard) await processInput(heard, "confirm_join_name");
        return;
      }

      if (currentStep === "confirm_join_name") {
        if (yes) {
          if (draftCode.trim().length >= 6) {
            props.onFillJoin({ inviteCode: draftCode });
            setStep("confirm_join");
            await speak(
              `Your invite code is safely entered — I won't speak it aloud. Should I join now as ${draftName}?`
            );
            const heard = await listenOnce();
            if (heard) await processInput(heard, "confirm_join");
          } else {
            setStep("join_code");
            await speak(
              "Please type or say the invite code from your message. I won't repeat it aloud."
            );
          }
        } else if (no) {
          setStep("join_your_name");
          await speak("Okay, please say your name again.");
        }
        return;
      }

      if (currentStep === "join_code") {
        const cleaned = (parsed?.invite_code || text).toUpperCase().replace(/\s+/g, "");
        setDraftCode(cleaned);
        props.onFillJoin({ inviteCode: cleaned });
        setStep("confirm_join");
        await speak(
          `Got your code safely and silently. Should I join the family now as ${draftName}?`
        );
        const heard = await listenOnce();
        if (heard) await processInput(heard, "confirm_join");
        return;
      }

      if (currentStep === "confirm_join") {
        if (yes) {
          setBusy(true);
          try {
            await props.onSubmitJoin({ yourName: draftName, inviteCode: draftCode });
            setStep("done");
            await speak(`You're in! Opening your family archive now, ${draftName}.`);
          } catch (err) {
            await speak(friendlyVoiceError(err instanceof Error ? err.message : ""));
            setStep("join_code");
          } finally {
            setBusy(false);
          }
        } else {
          setStep("join_code");
          await speak("No worries. Enter or say the invite code again.");
        }
      }
    },
    [draftCode, draftFamily, draftName, draftPhone, listenOnce, parseWithSarvam105B, props, speak]
  );

  const startGuide = async () => {
    setHeardText("");
    setStep("choose_intent");
    await speak(
      "Welcome to Smriti! Do you want to create a new family, or join an existing family?"
    );
    const heard = await listenOnce();
    if (heard) await processInput(heard, "choose_intent");
  };

  const stopGuide = () => {
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    audioRef.current?.pause();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setListening(false);
    setStep("idle");
  };

  const isConfirmStep =
    step === "confirm_family_name" ||
    step === "confirm_your_name" ||
    step === "confirm_phone" ||
    step === "confirm_join_name" ||
    step === "confirm_join";

  return (
    <section className="rounded-[28px] border border-[#C94B1A]/30 bg-gradient-to-br from-[#FFF7F0] via-[#FCF9F3] to-[#F4EFE6] p-5 shadow-[0_18px_40px_-24px_rgba(201,75,26,0.28)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${
              listening ? "bg-red-600 animate-pulse" : "bg-[#C94B1A]"
            }`}
          >
            {parsing ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : step === "idle" ? (
              <Volume2 className="h-5 w-5" />
            ) : (
              <Mic className="h-5 w-5" />
            )}
          </span>
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#A83C12]">
              <Sparkles className="h-3 w-3" /> Smart Voice Guide · Sarvam 105B
            </p>
            <h2 className="font-editorial text-2xl font-semibold leading-tight text-[#151624]">
              {t("voiceSetupTitle")}
            </h2>
          </div>
        </div>

        {step === "idle" || step === "done" ? (
          <button
            type="button"
            onClick={startGuide}
            className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-full bg-[#C94B1A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#B84014]"
          >
            <Volume2 className="h-4 w-4" />
            <span>{t("voiceSetupStart")}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={stopGuide}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border border-[#151624]/25 bg-white px-4 py-2 text-xs font-semibold text-[#151624]"
          >
            <VolumeX className="h-4 w-4" />
            <span>{t("voiceSetupStop")}</span>
          </button>
        )}
      </div>

      <p aria-live="polite" className="mt-3 text-sm font-medium leading-relaxed text-[#151624]">
        {parsing ? "Understanding cleanly with Sarvam 105B…" : assistantLine}
      </p>

      {heardText ? (
        <p className="mt-1.5 text-xs text-[#4E4B5C]">
          Heard: <strong>&ldquo;{step === "join_code" ? "••••••" : heardText}&rdquo;</strong>
        </p>
      ) : null}

      {step !== "idle" && step !== "done" ? (
        <div className="mt-4 space-y-3">
          {step === "choose_intent" ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => processInput("create", "choose_intent")}
                className="cursor-pointer rounded-full bg-[#151624] px-4 py-2 text-xs font-semibold text-white"
              >
                Create a new family
              </button>
              <button
                type="button"
                onClick={() => processInput("join", "choose_intent")}
                className="cursor-pointer rounded-full border border-[#151624]/25 bg-white px-4 py-2 text-xs font-semibold text-[#151624]"
              >
                Join with an invite code
              </button>
            </div>
          ) : isConfirmStep ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => processInput("yes", step)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-emerald-700 px-5 py-2 text-xs font-semibold text-white"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                <span>Yes, that&apos;s right</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => processInput("no", step)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#151624]/25 bg-white px-4 py-2 text-xs font-semibold text-[#151624]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>No, let me repeat</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (listening) {
                    recRef.current?.stop();
                    setListening(false);
                  } else {
                    const heard = await listenOnce();
                    if (heard) await processInput(heard, step);
                  }
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white ${
                  listening ? "bg-red-600" : "bg-[#C94B1A]"
                }`}
              >
                {listening ? <Square className="h-3 w-3 fill-current" /> : <Mic className="h-3.5 w-3.5" />}
                <span>{listening ? "Stop listening" : "Speak answer"}</span>
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = manualInput;
                  setManualInput("");
                  processInput(val, step);
                }}
                className="flex min-w-[200px] flex-1 gap-2"
              >
                <input
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Or type naturally…"
                  className="min-w-0 flex-1 rounded-full border border-[#151624]/20 bg-white px-4 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded-full bg-[#151624] px-4 py-2 text-xs font-semibold text-white"
                >
                  Send
                </button>
              </form>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
