"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Mic,
  Square,
  Upload,
} from "lucide-react";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { invalidateCachePrefix } from "@/lib/client/cache";
import { formatDurationMs } from "@/lib/client/session";
import { getLanguageConfig } from "@/lib/languages";
import { useSiteLang } from "@/lib/i18n/useSiteLang";
import type { StarterLang } from "@/lib/types";
import { BrandMark } from "./BrandMark";
import { SiteLangSwitcher } from "./SiteLangSwitcher";

interface ReplyQuestionPayload {
  question_id: string;
  family_name: string;
  asker_name: string;
  target_name?: string | null;
  question_text: string | null;
  question_audio_url: string | null;
  expires_at: string;
  remaining_upload_attempts: number;
}

export function ReplyGuestClient({ token }: { token: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isDemoReply = searchParams.get("from") === "demo";
  const { lang } = useSiteLang();
  const [question, setQuestion] = useState<ReplyQuestionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [goneMsg, setGoneMsg] = useState<string | null>(null);
  const [sourceLang, setSourceLang] = useState<StarterLang>(lang);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recorder = useAudioRecorder({ initialMode: "tap", maxSeconds: 30 });

  useEffect(() => setSourceLang(lang), [lang]);

  useEffect(() => {
    fetch(`/api/reply/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setGoneMsg(data.error || "This reply link has expired or already been used.");
          return;
        }
        setQuestion(data as ReplyQuestionPayload);
      })
      .catch(() => setGoneMsg("Could not load this question. Please check the link."))
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async () => {
    if (!recorder.clip) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      // 1. Mint single-slot signed upload URL (enforces upload_attempts < 3)
      const signRes = await fetch(`/api/reply/${encodeURIComponent(token)}/upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extension: recorder.clip.extension === "m4a" ? "m4a" : recorder.clip.extension === "ogg" ? "ogg" : "webm",
          mime_type: recorder.clip.mimeType,
        }),
      });
      const signData = await signRes.json();
      if (!signRes.ok) {
        throw new Error(signData.error || "Could not prepare upload slot.");
      }

      // 2. Direct upload to private Supabase Storage
      const putRes = await fetch(signData.signed_url, {
        method: "PUT",
        headers: { "Content-Type": recorder.clip.mimeType },
        body: recorder.clip.blob,
      });
      if (!putRes.ok) {
        throw new Error("Could not upload your voice note. Please retry.");
      }

      // 3. Atomic single-use token consumption + story confirmation
      const doneRes = await fetch(`/api/reply/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audio_path: signData.storage_path,
          source_lang: sourceLang,
          duration_ms: recorder.clip.durationMs,
        }),
      });
      const doneData = await doneRes.json();
      if (!doneRes.ok) {
        throw new Error(doneData.error || "Could not save your reply.");
      }

      setSubmitted(true);
      recorder.clearClip();
      // In Demo Sandbox mode, revert cleanly back to the normal Admin Dashboard right after replying!
      if (isDemoReply) {
        try {
          window.sessionStorage.removeItem("smriti_preview_role");
        } catch {
          // ignore
        }
        invalidateCachePrefix("dashboard:");
        invalidateCachePrefix("memories:");
        window.setTimeout(() => router.push("/dashboard?tab=queries"), 1200);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not send reply.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] px-4 py-12 text-[#171A3D]">
      <main className="mx-auto max-w-lg">
        <div className="mb-8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BrandMark className="h-8 w-8" variant="dark" />
            <span className="font-editorial text-2xl font-semibold">Smriti</span>
            <span className="font-bn text-sm text-[#525878]">স্মৃতি</span>
          </div>
          <SiteLangSwitcher tone="compact" />
        </div>

        <div className="archival-card rounded-[30px] p-6 sm:p-8">
          {loading ? (
            <div className="py-10 text-center text-sm text-[#525878]">
              Loading your family question…
            </div>
          ) : goneMsg ? (
            <div className="space-y-4 py-6 text-center">
              <h1 className="font-editorial text-3xl font-semibold">Link unavailable</h1>
              <p className="text-sm text-[#525878]">{goneMsg}</p>
              <Link
                href="/"
                className="inline-flex rounded-full bg-[#171A3D] px-5 py-2.5 text-xs font-semibold text-white"
              >
                About Smriti
              </Link>
            </div>
          ) : submitted ? (
            <div className="space-y-4 py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-700" aria-hidden="true" />
              <h1 className="font-editorial text-3xl font-semibold">
                Thank you! Your voice is saved.
              </h1>
              <p className="text-sm leading-relaxed text-[#525878]">
                {isDemoReply
                  ? "Saved in the demo sandbox! Returning you cleanly to your normal Family Dashboard…"
                  : `This single-use link is now closed. Your family can listen to your original voice inside ${question?.family_name}.`}
              </p>
              {isDemoReply ? (
                <Link
                  href="/dashboard?tab=queries"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#171A3D] px-5 py-2.5 text-xs font-semibold text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Normal Dashboard
                </Link>
              ) : null}
            </div>
          ) : question ? (
            <div className="space-y-6">
              {isDemoReply ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6BF70] bg-[#FFFBF0] px-3.5 py-2 text-xs text-[#7C5600]">
                  <span>
                    <strong>Demo Sandbox only:</strong> Answering as {question.target_name || "relative"}. Reverts to normal after sending.
                  </span>
                  <Link href="/dashboard" className="font-semibold underline">
                    Cancel
                  </Link>
                </div>
              ) : null}
              <div>
                <span className="text-xs font-semibold uppercase tracking-widest text-[#F26E22]">
                  {question.family_name}
                  {question.target_name ? ` · For ${question.target_name}` : " · No Login Needed"}
                </span>
                <h1 className="font-editorial mt-2 text-3xl font-semibold leading-tight">
                  {question.question_text ?? "A quick voice question for you"}
                </h1>
                <p className="mt-2 text-xs text-[#525878]">
                  Asked by {question.asker_name}. Reply with a short voice note (max 30 seconds).
                </p>
              </div>

              {question.question_audio_url ? (
                <div className="rounded-2xl bg-[#F2ECE3] p-3">
                  <div className="mb-1 text-[11px] font-medium text-[#525878]">
                    Listen to the question:
                  </div>
                  <audio controls src={question.question_audio_url} className="w-full" />
                </div>
              ) : null}

              <p className="text-xs text-[#525878]">Voice language: <strong>{getLanguageConfig(sourceLang).nativeName}</strong> · follows the navbar setting.</p>

              <div className="flex flex-col items-center rounded-3xl bg-[#121436] p-6 text-white">
                <button
                  type="button"
                  onClick={() => {
                    if (recorder.state === "recording") recorder.stopRecording();
                    else recorder.startRecording();
                  }}
                  className={`flex h-24 w-24 items-center justify-center rounded-full shadow-lg transition ${
                    recorder.state === "recording"
                      ? "bg-red-600 ring-8 ring-red-500/30"
                      : "bg-[#F26E22] hover:bg-[#FF8238]"
                  }`}
                  aria-label={
                    recorder.state === "recording" ? "Stop recording" : "Start recording"
                  }
                >
                  {recorder.state === "recording" ? (
                    <Square className="h-8 w-8 fill-current" aria-hidden="true" />
                  ) : (
                    <Mic className="h-10 w-10" aria-hidden="true" />
                  )}
                </button>
                <div className="mt-3 font-mono text-sm">
                  {recorder.state === "recording"
                    ? `Recording… ${recorder.remainingSec}s left`
                    : recorder.clip
                      ? `Ready (${formatDurationMs(recorder.clip.durationMs)})`
                      : "Tap to record your answer (max 30s)"}
                </div>

                {recorder.clip ? (
                  <div className="mt-4 w-full space-y-2 text-center">
                    <audio controls src={recorder.clip.objectUrl} className="w-full" />
                    <button
                      type="button"
                      onClick={recorder.clearClip}
                      className="text-xs text-white/75 underline"
                    >
                      Re-record
                    </button>
                  </div>
                ) : null}
              </div>

              {recorder.isInAppBrowserBlocked ? (
                <div className="flex items-start gap-2 rounded-2xl border border-[#F26E22]/40 bg-[#FFF5ED] p-4 text-xs text-[#9A3A06]">
                  <ExternalLink className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    WhatsApp&apos;s in-app browser blocked the microphone. Tap the three-dot menu (⋮ or Safari icon) and choose{" "}
                    <strong>Open in Chrome or Safari</strong> to record your reply.
                  </span>
                </div>
              ) : null}

              {errorMsg || recorder.errorMessage ? (
                <div role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-xs text-red-900">
                  {errorMsg || recorder.errorMessage}
                </div>
              ) : null}

              <button
                type="button"
                disabled={!recorder.clip || submitting}
                onClick={handleSubmit}
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#F26E22] px-6 text-sm font-semibold text-white transition hover:bg-[#FF8238] disabled:opacity-55"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Saving voice note…</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>Send Voice Answer to Family</span>
                  </>
                )}
              </button>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
