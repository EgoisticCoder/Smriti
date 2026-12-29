"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Play, Square } from "lucide-react";
import type { ShareCardPayload } from "@/lib/types";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";
import { BrandMark } from "./BrandMark";
import { SiteLangSwitcher } from "./SiteLangSwitcher";
import { SmritiLoader } from "./SmritiLoader";

export function ShareMemoryClient({ token }: { token: string }) {
  const [data, setData] = useState<ShareCardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [goneMsg, setGoneMsg] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch(`/api/share/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          setGoneMsg(json.error || "This memory postcard link has expired or been revoked.");
          return;
        }
        setData(json as ShareCardPayload);
      })
      .catch(() => setGoneMsg("Could not load this shared memory."))
      .finally(() => setLoading(false));
  }, [token]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !data?.audio_url) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.play().then(() => setPlaying(true)).catch(() => {});
    }
  };

  return (
    <div className="min-h-screen bg-[#0E1126] px-4 py-8 text-[#FFFFFF] sm:px-6">
      <div className="mx-auto mb-5 flex max-w-lg items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <BrandMark className="h-7 w-7" variant="light" />
          <span className="font-editorial text-xl font-semibold">Smriti</span>
        </span>
        <SiteLangSwitcher tone="sapphire" />
      </div>
      <main className="mx-auto max-w-lg">
        {loading ? (
          <SmritiLoader
            tone="dark"
            message="Opening memory postcard…"
            submessage="Preparing the real voice recording"
          />
        ) : goneMsg ? (
          <div className="space-y-4 rounded-3xl border-2 border-white/25 bg-[#171B3A] p-8 text-center">
            <h1 className="text-3xl font-bold">Postcard link closed</h1>
            <p className="text-base text-[#E2E5F6]">{goneMsg}</p>
            <Link
              href="/"
              className="inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-[#FF7A2F] px-6 text-base font-bold text-[#0E1126]"
            >
              Visit Smriti
            </Link>
          </div>
        ) : data ? (
          <article className="overflow-hidden rounded-3xl border-2 border-white/25 bg-[#171B3A]">
            {data.audio_url ? (
              <audio
                ref={audioRef}
                src={data.audio_url}
                onEnded={() => setPlaying(false)}
                onPause={() => setPlaying(false)}
                className="hidden"
              />
            ) : null}

            <div className="relative aspect-[4/3] w-full overflow-hidden">
              {data.photo_url ? (
                <img
                  src={data.photo_url}
                  alt={data.occasion ?? data.speaker_name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <ArchivalPlaceholder hint={data.occasion ?? data.speaker_name} />
              )}
              <span
                className={`absolute left-3 top-3 rounded-xl px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide ${
                  data.is_sample
                    ? "bg-[#FF7A2F] text-[#0E1126]"
                    : "bg-[#0E1126] text-[#F5C451]"
                }`}
              >
                {data.voice_label}
              </span>
            </div>

            <div className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-[#F5C451]">
                <span>{data.speaker_name}</span>
                <span>{data.fuzzy_date ?? data.occasion ?? "Memory"}</span>
              </div>

              {data.quote ? (
                <blockquote className="text-xl font-medium leading-relaxed text-white">
                  &ldquo;{data.quote}&rdquo;
                </blockquote>
              ) : null}

              <button
                type="button"
                disabled={!data.audio_url}
                onClick={togglePlay}
                className="flex min-h-[64px] w-full items-center justify-center gap-3 rounded-2xl bg-[#FF7A2F] px-6 text-xl font-bold text-[#0E1126] disabled:opacity-50"
              >
                {playing ? (
                  <>
                    <Square className="h-6 w-6 fill-current" aria-hidden="true" />
                    <span>Stop playback</span>
                  </>
                ) : (
                  <>
                    <Play className="h-6 w-6 fill-current" aria-hidden="true" />
                    <span>Play {data.voice_label}</span>
                  </>
                )}
              </button>

              <p className="flex items-center justify-center gap-2 pt-2 text-center text-xs text-[#E2E5F6]/80">
                <BrandMark className="h-5 w-5" variant="light" />
                <span>Shared privately via Smriti (স্মৃতি) · Speak once. Hear them forever.</span>
              </p>
            </div>
          </article>
        ) : null}
      </main>
    </div>
  );
}
