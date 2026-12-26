"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  CalendarHeart,
  CheckCircle2,
  CopyCheck,
  Mic,
  PhoneCall,
  Play,
  ShieldCheck,
  Star,
} from "lucide-react";

const STEPS = [
  {
    num: "01",
    title: "Capture & Multi-Voice Dedup",
    desc: "Upload a photo once — client Canvas computes a 64-bit perceptual hash and strips raw EXIF/GPS bytes before upload. WhatsApp resizes get flagged for Co-Admins instead of cluttering the album, and both Dadu and Ma attach their own independent voice stories.",
    badge: "dHash <= 6 · 30-day Trash",
  },
  {
    num: "02",
    title: "Jump-In Moment Recall",
    desc: "Ask naturally in English, Bengali, Hindi, or Hinglish: “Oh, we went to the railway station…” Smriti matches the exact timestamped segment, plays a calm 1-line cue, then jumps audio straight to currentTime = 10s so you hear that moment instantly.",
    badge: "audio_segments · Original voice first",
  },
  {
    num: "03",
    title: "Family Calendar & Call Triggers",
    desc: "Photos auto-group into editable Trips with warm AI-suggested titles. Living relatives get grounded birthday ideas and a one-tap “Topic to call about.” Profiles marked In Loving Memory switch softly to remembrance mode — zero call prompts.",
    badge: "Zero guilt · Remembrance-aware",
  },
] as const;

export function WalkthroughSticky() {
  const [active, setActive] = useState(0);

  return (
    <section
      id="how-it-works"
      className="relative mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-32"
    >
      <div className="mb-14 max-w-2xl">
        <span className="font-pixel-badge inline-flex rounded-full border border-[#171A3D]/15 bg-[#F2ECE3] px-3 py-1 text-[10px] text-[#171A3D]">
          HOW SMRITI WORKS
        </span>
        <h2 className="font-editorial mt-4 text-4xl font-semibold leading-[1.05] text-[#171A3D] sm:text-5xl">
          Three quiet layers that keep a family sounding alive.
        </h2>
      </div>

      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        {/* Left step triggers (clickable AND scroll-synced via viewport enter) */}
        <div className="space-y-5 lg:col-span-5">
          {STEPS.map((step, idx) => {
            const isSelected = active === idx;
            return (
              <motion.button
                key={step.num}
                type="button"
                onClick={() => setActive(idx)}
                onViewportEnter={() => setActive(idx)}
                viewport={{ amount: 0.65 }}
                className={`block w-full rounded-3xl border p-6 text-left transition-all ${
                  isSelected
                    ? "border-[#F26E22]/50 bg-white shadow-[0_18px_46px_-26px_rgba(23,26,61,0.28)]"
                    : "border-[#171A3D]/10 bg-[#FAF7F2]/70 opacity-75 hover:opacity-100"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-pixel-badge text-xs ${
                      isSelected ? "text-[#F26E22]" : "text-[#525878]"
                    }`}
                  >
                    {step.num}
                  </span>
                  <span className="rounded-full bg-[#F2ECE3] px-2.5 py-0.5 text-[11px] font-medium text-[#525878]">
                    {step.badge}
                  </span>
                </div>
                <h3 className="font-editorial mt-3 text-2xl font-semibold text-[#171A3D]">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#525878]">
                  {step.desc}
                </p>
              </motion.button>
            );
          })}
        </div>

        {/* Right sticky live mock stage */}
        <div className="lg:sticky lg:top-28 lg:col-span-7">
          <div className="archival-card overflow-hidden rounded-[30px] p-5 sm:p-7">
            <div className="mb-5 flex items-center justify-between border-b border-[#171A3D]/10 pb-3">
              <span className="font-pixel-badge text-[10px] text-[#525878]">
                STAGE {STEPS[active]?.num} / 03
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#171A3D]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#F26E22]" aria-hidden="true" />
                <span>Private family archive</span>
              </span>
            </div>

            {active === 0 && (
              <motion.div
                key="stage-0"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="space-y-4"
              >
                <div className="rounded-2xl border border-[#F26E22]/30 bg-[#FFF5ED] p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#B94A0F]">
                    <CopyCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Duplicate detected · Hamming distance 4 / 64</span>
                  </div>
                  <p className="mt-1 text-xs text-[#525878]">
                    WhatsApp-resized copy matched an existing Puri Trip photo. Merge preserves both uploaders&apos; credits and keeps the extra copy in 30-day recoverable Trash.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#171A3D]/12 bg-[#FAF7F2] p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#525878]">
                      Voice 01 · Dadu
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#171A3D]">
                      &ldquo;Hot ginger chai in clay cups at Kharagpur station…&rdquo;
                    </p>
                    <div className="mt-3 flex items-center gap-2 text-xs text-[#F26E22]">
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>0:26 · Confirmed</span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#171A3D]/12 bg-[#FAF7F2] p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#525878]">
                      Voice 02 · Ma
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#171A3D]">
                      &ldquo;Nearly dropped the muri packet when the whistle blew…&rdquo;
                    </p>
                    <div className="mt-3 flex items-center gap-2 text-xs text-[#171A3D]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span>0:21 · Attached safely</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {active === 1 && (
              <motion.div
                key="stage-1"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="space-y-4"
              >
                <div className="rounded-2xl bg-[#121436] p-4 text-white">
                  <div className="text-[11px] uppercase tracking-wide text-[#F5C451]">
                    Spoken Question
                  </div>
                  <p className="font-editorial mt-1 text-xl">
                    &ldquo;Oh, we went to the railway station on that trip…&rdquo;
                  </p>
                </div>

                <div className="rounded-2xl border border-[#171A3D]/12 bg-[#FAF7F2] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F26E22]/15 px-2.5 py-1 text-xs font-semibold text-[#C84E0A]">
                      <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                      Jumping to 0:10 / 0:26
                    </span>
                    <span className="rounded-full bg-[#171A3D]/8 px-2.5 py-1 text-[11px] font-medium text-[#171A3D]">
                      Original voice · estimated offset
                    </span>
                  </div>
                  <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[#171A3D]/10">
                    <div className="ml-[38%] h-full w-[42%] rounded-full bg-[#F26E22]" />
                  </div>
                  <div className="mt-2 flex justify-between text-[11px] font-mono text-[#525878]">
                    <span>0:00 Boarding</span>
                    <span className="font-semibold text-[#F26E22]">0:10 Railway station chai</span>
                    <span>0:26</span>
                  </div>
                </div>
              </motion.div>
            )}

            {active === 2 && (
              <motion.div
                key="stage-2"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="space-y-4"
              >
                <div className="rounded-2xl border border-[#F5C451]/60 bg-[#FFFBF0] p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#8A6200]">
                    <Star className="h-4 w-4 fill-[#F5C451] text-[#D29B1B]" aria-hidden="true" />
                    <span>In Loving Memory · Call prompts hidden</span>
                  </div>
                  <p className="mt-1.5 text-sm text-[#171A3D]">
                    Dadu&apos;s birthday is in 3 days. Listen to his Puri trip story — he loved Darjeeling tea and Sunday Rabindra Sangeet.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#171A3D]/12 bg-[#FAF7F2] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#171A3D]">
                      <CalendarHeart className="h-4 w-4 text-[#F26E22]" aria-hidden="true" />
                      <span>Topic to call Ma about</span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#171A3D] px-3 py-1 text-[11px] font-semibold text-white">
                      <PhoneCall className="h-3 w-3" aria-hidden="true" />
                      Call Ma
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#525878]">
                    Ask Ma about the blue recipe tin and the mustard hilsa ratio she mentioned in her Sunday kitchen memory.
                  </p>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
