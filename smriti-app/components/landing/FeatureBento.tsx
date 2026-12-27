"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Headphones,
  Heart,
  Mic,
  QrCode,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import { RevealOnScroll } from "./RevealOnScroll";

const VOICES = [
  {
    id: "dadu",
    name: "Dadu (Subir)",
    tag: "In Loving Memory · Sample voice",
    color: "#E6BF70",
    quote:
      "We boarded the Howrah Express after sunset with two steel tiffin boxes and stopped at Kharagpur station at midnight for hot ginger chai in clay cups.",
  },
  {
    id: "ma",
    name: "Ma (Ananya)",
    tag: "Contributor · Sample voice",
    color: "#E56A32",
    quote:
      "Baba swore tea tasted sweeter near the station bookstall. We nearly dropped the muri packet when the whistle blew early and everyone burst out laughing!",
  },
  {
    id: "riya",
    name: "Riya (Granddaughter)",
    tag: "Contributor · Sample voice",
    color: "#34D399",
    quote:
      "From the window seat I watched platform four glow orange in the fog. Dadu handed me half his cup and said never sleep through Kharagpur.",
  },
];

const MINI_QR = [
  1,1,1,0,1,1,1,
  1,0,1,1,1,0,1,
  1,1,1,0,1,1,1,
  0,1,0,1,0,1,0,
  1,1,1,0,1,0,1,
  1,0,1,1,0,1,0,
  1,1,1,0,1,0,1,
];

export function FeatureBento() {
  const [voiceIdx, setVoiceIdx] = useState(0);
  const [largePreview, setLargePreview] = useState(false);
  const activeVoice = VOICES[voiceIdx] ?? VOICES[0]!;

  return (
    <section
      aria-labelledby="bento-heading"
      className="relative w-full border-t border-[#151624]/10 bg-[#F4EFE6] py-20 text-[#151624] sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-14">
        <RevealOnScroll className="mb-12 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="font-code mb-3 text-[11px] uppercase tracking-[0.18em] text-[#A83C12]">
              Crafted for real families
            </p>
            <h2
              id="bento-heading"
              className="font-editorial text-4xl leading-[0.98] tracking-[-0.025em] sm:text-5xl lg:text-6xl"
            >
              Every detail built to keep{" "}
              <span className="italic text-[#C94B1A]">stories alive.</span>
            </h2>
          </div>
          <p className="max-w-sm text-[15px] leading-relaxed text-[#4E4B5C]">
            Click the cards below to preview how multiple voices, QR postcards, and Easy Listen Mode work together.
          </p>
        </RevealOnScroll>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* Card 1: Interactive 3 Voices, 1 Photo (7 cols) */}
          <RevealOnScroll className="md:col-span-7" delayMs={20}>
            <div className="flex h-full flex-col justify-between rounded-[28px] bg-[#121324] p-7 text-[#FAF7F2] shadow-[0_28px_70px_-28px_rgba(12,13,24,0.6)] sm:p-8">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="font-code inline-flex items-center gap-1.5 rounded-full border border-[#E6BF70]/35 bg-[#E6BF70]/10 px-3 py-1 text-[10px] uppercase tracking-wider text-[#E6BF70]">
                    <Mic className="h-3 w-3" /> 3 Voices, 1 Photo
                  </span>
                  <span className="text-xs text-[#ABA8BA]">Puri Winter Trip · Dec 2023</span>
                </div>

                <h3 className="font-editorial mt-5 text-3xl leading-tight sm:text-4xl">
                  Nobody gets overwritten.
                </h3>

                {/* Interactive speaker tabs */}
                <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Switch speaker perspective">
                  {VOICES.map((v, i) => {
                    const selected = i === voiceIdx;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setVoiceIdx(i)}
                        className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? "bg-[#FF7A2F] text-[#0E1126]"
                            : "border border-white/20 bg-white/5 text-[#FAF7F2]/80 hover:bg-white/10"
                        }`}
                      >
                        {v.name.split(" ")[0]}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 rounded-2xl border border-white/12 bg-white/[0.05] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold" style={{ color: activeVoice.color }}>
                      {activeVoice.name}
                    </span>
                    <span className="text-[#ABA8BA]">{activeVoice.tag}</span>
                  </div>
                  <p className="font-editorial mt-2.5 text-2xl italic leading-snug text-[#FAF7F2]">
                    &ldquo;{activeVoice.quote}&rdquo;
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/12 pt-4 text-xs text-[#ABA8BA]">
                <span>All 3 raw clips stay intact forever.</span>
                <Link
                  href="/trips"
                  className="font-semibold text-[#E6BF70] hover:underline"
                >
                  Explore Trips →
                </Link>
              </div>
            </div>
          </RevealOnScroll>

          {/* Card 2: Printable A5 QR Postcard (5 cols) */}
          <RevealOnScroll className="md:col-span-5" delayMs={80}>
            <div className="archival-print flex h-full flex-col justify-between rounded-[28px] border border-[#151624]/12 p-7 sm:p-8">
              <div>
                <span className="font-code inline-flex items-center gap-1.5 rounded-full bg-[#FFF5ED] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#A83C12]">
                  <QrCode className="h-3 w-3" /> Printable QR Postcard
                </span>
                <h3 className="font-editorial mt-4 text-3xl leading-tight">
                  Stick it on the fridge. Scan to listen.
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#4E4B5C]">
                  Grandparents scan with their regular camera — zero login, zero menus. Share <strong>one memory</strong> with a guest without unlocking your whole family vault, and revoke it anytime.
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-[#151624]/12 bg-[#FAF7F2] p-4">
                <div className="space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#151624]">
                    Single-memory link
                  </div>
                  <div className="text-[11px] text-[#4E4B5C]">
                    30-day expiry · One-tap Revoke → 410 Gone
                  </div>
                </div>
                <div
                  aria-hidden="true"
                  className="grid h-16 w-16 shrink-0 grid-cols-7 gap-[2px] rounded-lg border border-[#151624]/25 bg-white p-1.5"
                >
                  {MINI_QR.map((bit, i) => (
                    <span
                      key={i}
                      className={bit ? "rounded-[1px] bg-[#151624]" : "bg-transparent"}
                    />
                  ))}
                </div>
              </div>
            </div>
          </RevealOnScroll>

          {/* Card 3: Interactive Easy Listen A+ Preview (4 cols) */}
          <RevealOnScroll className="md:col-span-4" delayMs={110}>
            <div className="flex h-full flex-col justify-between rounded-[28px] border border-[#FF7A2F]/40 bg-[#0E1126] p-7 text-white">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF7A2F]">
                    <Headphones className="h-4 w-4" /> Easy Listen Mode
                  </span>
                  <button
                    type="button"
                    onClick={() => setLargePreview((v) => !v)}
                    aria-pressed={largePreview}
                    className={`cursor-pointer rounded-lg border-2 px-2.5 py-1 text-xs font-extrabold transition ${
                      largePreview
                        ? "border-[#FF7A2F] bg-[#FF7A2F] text-[#0E1126]"
                        : "border-white/35 text-white"
                    }`}
                  >
                    A+
                  </button>
                </div>
                <h3
                  className={`font-editorial mt-4 leading-tight transition-all ${
                    largePreview ? "text-4xl" : "text-2xl sm:text-3xl"
                  }`}
                >
                  Ask once. Hear the exact moment.
                </h3>
                <div className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-[#FF7A2F] py-4 text-sm font-extrabold text-[#0E1126]">
                  <Volume2 className="h-5 w-5" />
                  <span>ASK · Tap or Hold</span>
                </div>
              </div>
              <Link
                href="/listen"
                className="mt-5 inline-flex text-xs font-semibold text-[#F5C451] hover:underline"
              >
                Open Easy Listen Mode →
              </Link>
            </div>
          </RevealOnScroll>

          {/* Card 4: 1 Gentle Follow-Up Question (4 cols) */}
          <RevealOnScroll className="md:col-span-4" delayMs={140}>
            <div className="flex h-full flex-col justify-between rounded-[28px] border border-[#E6BF70] bg-[#FFFBF0] p-7 text-[#151624]">
              <div>
                <span className="font-code inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8A6200]">
                  <Sparkles className="h-3.5 w-3.5" /> Blank-Mic Fix
                </span>
                <h3 className="font-editorial mt-3 text-2xl leading-snug sm:text-3xl">
                  &ldquo;Who packed the two steel tiffin boxes for the Howrah Express?&rdquo;
                </h3>
                <p className="mt-3 text-xs leading-relaxed text-[#4E4B5C]">
                  After every story, Smriti suggests 1 gentle follow-up question attached to the same photo — never inventing facts.
                </p>
              </div>
              <Link
                href="/add"
                className="mt-5 inline-flex text-xs font-semibold text-[#A83C12] hover:underline"
              >
                Try Family Studio →
              </Link>
            </div>
          </RevealOnScroll>

          {/* Card 5: Dignity + Verified Security (4 cols) */}
          <RevealOnScroll className="md:col-span-4" delayMs={170}>
            <div className="flex h-full flex-col justify-between rounded-[28px] border border-[#151624]/12 bg-white p-7 text-[#151624]">
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFFBF0] text-[#C88E1A]">
                    <Heart className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold">In Loving Memory</div>
                    <p className="text-xs leading-relaxed text-[#4E4B5C]">
                      Deceased profiles switch to calm remembrance mode and hide all Call buttons automatically.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 border-t border-[#151624]/8 pt-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold">26/26 Live Security Checks</div>
                    <p className="text-xs leading-relaxed text-[#4E4B5C]">
                      Separate family vaults, private links, 30-day Trash, and full ZIP export.
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-5 flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Zero voice cloning · Zero guessing</span>
              </div>
            </div>
          </RevealOnScroll>
        </div>
      </div>
    </section>
  );
}
