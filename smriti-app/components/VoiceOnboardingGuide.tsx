"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, Mic, RotateCcw, Square, Volume2, VolumeX } from "lucide-react";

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

export interface VoiceGuideCallbacks {
  onFillCreate: (vals: { familyName?: string; yourName?: string; phone?: string }) => void;
  onSubmitCreate: (vals: { familyName: string; yourName: string; phone: string }) => Promise<void>;
  onFillJoin: (vals: { yourName?: string; inviteCode?: string }) => void;
  onSubmitJoin: (vals: { yourName: string; inviteCode: string }) => Promise<void>;
  prefilledCode?: string;
}

function isYes(text: string): boolean {
  return /\b(yes|yeah|yep|correct|right|haan|ha|ji|thik|true|ok|okay|sure|confirm|হ্যাঁ|ঠিক|हाँ|सही)\b/i.test(
    text
  );
}

function isNo(text: string): boolean {
  return /\b(no|nope|wrong|again|repeat|na|nahin|nahi|change|retry|না|नहीं)\b/i.test(text);
}

/**
 * Real conversational voice onboarding assistant that LISTENS, FILLS forms,
 * READS BACK answers for confirmation ("You said your name is Riya, is that right?"),
 * and CREATES or JOINS the family automatically!
 */
export function VoiceOnboardingGuide(props: VoiceGuideCallbacks) {
  const [step, setStep] = useState<VoiceStep>("idle");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [assistantLine, setAssistantLine] = useState(
    "Tap the button below and I will walk you through creating or joining your family — just by speaking!"
  );
  const [heardText, setHeardText] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [draftFamily, setDraftFamily] = useState("");
  const [draftName, setDraftName] = useState("");
  const [draftPhone, setDraftPhone] = useState("");
  const [draftCode, setDraftCode] = useState(props.prefilledCode ?? "");

  const recRef = useRef<SpeechRecLike | null>(null);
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
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speak = useCallback((text: string): Promise<void> => {
    setAssistantLine(text);
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "en-IN";
        u.rate = 0.94;
        u.onend = () => resolve();
        u.onerror = () => resolve();
        window.speechSynthesis.speak(u);
      } catch {
        resolve();
      }
    });
  }, []);

  const listenOnce = useCallback((): Promise<string> => {
    return new Promise((resolve) => {
      if (typeof window === "undefined") return resolve("");
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecLike;
        webkitSpeechRecognition?: new () => SpeechRecLike;
      };
      const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Rec) {
        resolve("");
        return;
      }
      try {
        const rec = new Rec();
        recRef.current = rec;
        rec.lang = "en-IN";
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
  }, []);

  const processInput = useCallback(
    async (raw: string, currentStep: VoiceStep) => {
      const text = raw.trim();
      if (!text) return;
      setHeardText(text);

      if (currentStep === "choose_intent") {
        if (/join|code|invite/i.test(text)) {
          setStep("join_your_name");
          await speak("Great! Let's join your family. What is your name?");
          const heard = await listenOnce();
          if (heard) await processInput(heard, "join_your_name");
        } else {
          setStep("create_family_name");
          await speak("Wonderful! What would you like to call your family album?");
          const heard = await listenOnce();
          if (heard) await processInput(heard, "create_family_name");
        }
        return;
      }

      if (currentStep === "create_family_name") {
        setDraftFamily(text);
        props.onFillCreate({ familyName: text });
        setStep("confirm_family_name");
        await speak(`You said your family name is ${text}. Is that right?`);
        const heard = await listenOnce();
        if (heard) await processInput(heard, "confirm_family_name");
        return;
      }

      if (currentStep === "confirm_family_name") {
        if (isYes(text)) {
          setStep("create_your_name");
          await speak("Perfect! Now, what is your name?");
          const heard = await listenOnce();
          if (heard) await processInput(heard, "create_your_name");
        } else if (isNo(text)) {
          setStep("create_family_name");
          await speak("No problem. Please say your family name again.");
          const heard = await listenOnce();
          if (heard) await processInput(heard, "create_family_name");
        }
        return;
      }

      if (currentStep === "create_your_name") {
        setDraftName(text);
        props.onFillCreate({ yourName: text });
        setStep("confirm_your_name");
        await speak(`You said your name is ${text}. Is that right?`);
        const heard = await listenOnce();
        if (heard) await processInput(heard, "confirm_your_name");
        return;
      }

      if (currentStep === "confirm_your_name") {
        if (isYes(text)) {
          setStep("create_phone");
          await speak(
            "Great! Would you like to share your phone number so family can call you for help? Say the digits, or say skip."
          );
          const heard = await listenOnce();
          if (heard) await processInput(heard, "create_phone");
        } else if (isNo(text)) {
          setStep("create_your_name");
          await speak("Sorry about that. Please say your name again.");
          const heard = await listenOnce();
          if (heard) await processInput(heard, "create_your_name");
        }
        return;
      }

      if (currentStep === "create_phone") {
        const cleanPhone = /skip|none|no|later/i.test(text) ? "" : text.replace(/[^\d+]/g, "");
        setDraftPhone(cleanPhone);
        props.onFillCreate({ phone: cleanPhone });
        setStep("confirm_phone");
        await speak(
          cleanPhone
            ? `I heard phone number ending in ${cleanPhone.slice(-4)}. Should I create ${draftFamily} for ${draftName} now?`
            : `Okay, skipping phone number. Should I create ${draftFamily} for ${draftName} now?`
        );
        const heard = await listenOnce();
        if (heard) await processInput(heard, "confirm_phone");
        return;
      }

      if (currentStep === "confirm_phone") {
        if (isYes(text)) {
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
            await speak(
              err instanceof Error ? err.message : "Something went wrong. Please try tapping Create."
            );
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
        setDraftName(text);
        props.onFillJoin({ yourName: text });
        setStep("confirm_join_name");
        await speak(`You said your name is ${text}. Is that right?`);
        const heard = await listenOnce();
        if (heard) await processInput(heard, "confirm_join_name");
        return;
      }

      if (currentStep === "confirm_join_name") {
        if (isYes(text)) {
          if (draftCode.trim().length >= 6) {
            props.onFillJoin({ inviteCode: draftCode });
            setStep("confirm_join");
            await speak(
              `I already see your invite code safely entered — I won't read it aloud for privacy. Should I join now as ${draftName}?`
            );
            const heard = await listenOnce();
            if (heard) await processInput(heard, "confirm_join");
          } else {
            setStep("join_code");
            await speak(
              "Please type or say the invite code from your family message. For your privacy, I will not repeat the code aloud."
            );
          }
        } else if (isNo(text)) {
          setStep("join_your_name");
          await speak("Okay, please say your name again.");
        }
        return;
      }

      if (currentStep === "join_code") {
        const cleaned = text.toUpperCase().replace(/\s+/g, "");
        setDraftCode(cleaned);
        props.onFillJoin({ inviteCode: cleaned });
        setStep("confirm_join");
        await speak(
          `Got your code — kept private and silent. Should I join the family now as ${draftName}?`
        );
        const heard = await listenOnce();
        if (heard) await processInput(heard, "confirm_join");
        return;
      }

      if (currentStep === "confirm_join") {
        if (isYes(text)) {
          setBusy(true);
          try {
            await props.onSubmitJoin({ yourName: draftName, inviteCode: draftCode });
            setStep("done");
            await speak(`You're in! Opening your family archive now, ${draftName}.`);
          } catch (err) {
            await speak(
              err instanceof Error ? err.message : "Could not join with that code. Please check it."
            );
          } finally {
            setBusy(false);
          }
        } else {
          setStep("join_code");
          await speak("No worries. Enter or say the invite code again.");
        }
      }
    },
    [draftCode, draftFamily, draftName, draftPhone, listenOnce, props, speak]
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
    <section className="rounded-[28px] border-2 border-[#C94B1A]/35 bg-[#FFF5ED] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white ${
              listening ? "bg-red-600 animate-pulse" : "bg-[#C94B1A]"
            }`}
          >
            {step === "idle" ? <Volume2 className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A83C12]">
              Interactive Voice Helper
            </p>
            <h2 className="font-editorial text-2xl font-semibold text-[#151624]">
              Fill this form just by talking
            </h2>
          </div>
        </div>

        {step === "idle" || step === "done" ? (
          <button
            type="button"
            onClick={startGuide}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#C94B1A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B84014]"
          >
            <Volume2 className="h-4 w-4" />
            <span>Start Voice Setup</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={stopGuide}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#151624]/25 bg-white px-4 py-2 text-xs font-semibold text-[#151624]"
          >
            <VolumeX className="h-4 w-4" />
            <span>Stop</span>
          </button>
        )}
      </div>

      <p aria-live="polite" className="mt-3 text-sm font-medium leading-relaxed text-[#151624]">
        {assistantLine}
      </p>

      {heardText ? (
        <p className="mt-1.5 text-xs text-[#4E4B5C]">
          Heard: <strong>&ldquo;{step === "join_code" ? "••••••" : heardText}&rdquo;</strong>
        </p>
      ) : null}

      {step !== "idle" && step !== "done" ? (
        <div className="mt-4 space-y-3">
          {/* Quick confirmation touch buttons so anyone can confirm by tap OR voice! */}
          {step === "choose_intent" ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => processInput("create", "choose_intent")}
                className="rounded-full bg-[#151624] px-4 py-2 text-xs font-semibold text-white"
              >
                Create a new family
              </button>
              <button
                type="button"
                onClick={() => processInput("join", "choose_intent")}
                className="rounded-full border border-[#151624]/25 bg-white px-4 py-2 text-xs font-semibold text-[#151624]"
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
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-5 py-2 text-xs font-semibold text-white"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                <span>Yes, that&apos;s right</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => processInput("no", step)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#151624]/25 bg-white px-4 py-2 text-xs font-semibold text-[#151624]"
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
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white ${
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
                className="flex flex-1 gap-2 min-w-[220px]"
              >
                <input
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Or type your answer…"
                  className="flex-1 rounded-full border border-[#151624]/20 bg-white px-4 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-full bg-[#151624] px-4 py-2 text-xs font-semibold text-white"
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
