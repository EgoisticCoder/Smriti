"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Headphones, Layers, Mic, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { ArtPujaPrint, ArtPuriPrint } from "./FineArtArtwork";

/**
 * Silky 60fps GPU-only interactive chapter theater (replaced scroll-locking GSAP pin
 * so scrolling stays effortless on phones, tablets, and laptops).
 */
export function EditorialWalkthrough() {
  const { t } = useLanguage();
  const [activeIdx, setActiveIdx] = useState(0);

  const acts = [
    {
      num: "01",
      label: t("walkAct1Label"),
      title: t("walkAct1Title"),
      body: t("walkAct1Body"),
      icon: ShieldCheck,
    },
    {
      num: "02",
      label: t("walkAct2Label"),
      title: t("walkAct2Title"),
      body: t("walkAct2Body"),
      icon: Headphones,
    },
    {
      num: "03",
      label: t("walkAct3Label"),
      title: t("walkAct3Title"),
      body: t("walkAct3Body"),
      icon: Layers,
    },
  ];

  const current = acts[activeIdx] ?? acts[0]!;

  return (
    <section
      id="walkthrough"
      aria-labelledby="walkthrough-heading"
      className="relative w-full bg-[#F4EFE6] py-20 text-[#151624] sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-14">
        <div className="grid grid-cols-1 items-end gap-6 border-b border-[#151624]/12 pb-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="font-code mb-3 text-[11px] uppercase tracking-[0.18em] text-[#A83C12]">
              {t("walkEyebrow")}
            </p>
            <h2
              id="walkthrough-heading"
              className="font-editorial text-4xl leading-[0.98] tracking-[-0.025em] sm:text-5xl lg:text-6xl"
            >
              {t("walkHeading")}
            </h2>
          </div>

          <div className="flex flex-wrap gap-3 lg:col-span-6 lg:justify-end">
            {acts.map((act, idx) => {
              const selected = idx === activeIdx;
              return (
                <motion.button
                  key={act.num}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setActiveIdx(idx)}
                  aria-current={selected ? "step" : undefined}
                  className={`cursor-pointer rounded-full border px-4 py-2 text-left transition ${
                    selected
                      ? "border-[#151624] bg-[#151624] text-[#FAF7F2] shadow-md"
                      : "border-[#151624]/14 bg-white text-[#4E4B5C] hover:border-[#C94B1A]"
                  }`}
                >
                  <span className="font-code mr-1.5 text-[10px] text-[#E6BF70]">{act.num}</span>
                  <span className="text-xs font-semibold">{act.label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-5 lg:col-span-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeIdx}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4"
              >
                <div className="flex items-center gap-3">
                  <span className="font-editorial text-6xl italic leading-none text-[#C94B1A]">
                    {current.num}
                  </span>
                  <span className="h-px w-10 bg-[#151624]/25" aria-hidden="true" />
                  <span className="font-code text-[10.5px] uppercase tracking-[0.16em] text-[#4E4B5C]">
                    {current.label}
                  </span>
                </div>
                <h3 className="font-editorial text-3xl leading-[1.06] tracking-[-0.02em] sm:text-4xl">
                  {current.title}
                </h3>
                <p className="max-w-md text-[15.5px] leading-relaxed text-[#4E4B5C]">
                  {current.body}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveIdx((p) => (p + acts.length - 1) % acts.length)}
                aria-label="Previous step"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#151624]/20 bg-white transition hover:border-[#C94B1A] hover:text-[#C94B1A]"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => setActiveIdx((p) => (p + 1) % acts.length)}
                aria-label="Next step"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#151624]/20 bg-white transition hover:border-[#C94B1A] hover:text-[#C94B1A]"
              >
                →
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeIdx}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -10 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-[28px] border border-[#151624]/12 bg-white p-5 shadow-[0_28px_64px_-32px_rgba(21,22,36,0.3)] sm:p-7"
              >
                {activeIdx === 0 ? (
                  <div className="grid gap-5 sm:grid-cols-12 sm:items-center">
                    <div className="relative overflow-hidden rounded-2xl border border-[#151624]/12 sm:col-span-7">
                      <ArtPujaPrint className="aspect-[4/3] w-full object-cover" />
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#121324]/90 px-3 py-1 font-code text-[9.5px] uppercase tracking-wider text-[#E6BF70]">
                        <CheckCircle2 className="h-3 w-3" /> EXIF GPS removed
                      </span>
                    </div>
                    <div className="space-y-3 sm:col-span-5">
                      <div className="rounded-2xl bg-[#FAF7F2] p-4">
                        <span className="font-code text-[9px] uppercase tracking-wider text-[#A83C12]">
                          Neutral Draft
                        </span>
                        <p className="font-editorial mt-1 text-xl italic">
                          &ldquo;Warm brass lantern beneath an evening arch.&rdquo;
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#121324] p-4 text-[#FAF7F2]">
                        <div className="flex items-center justify-between text-[10px] text-[#E6BF70]">
                          <span>MA&apos;S VOICE</span>
                          <span>00:24 / 00:30</span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                          <div className="h-full w-4/5 rounded-full bg-[#E56A32]" />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : activeIdx === 1 ? (
                  <div className="rounded-2xl bg-[#121324] p-6 text-center text-[#FAF7F2] sm:p-10">
                    <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#E6BF70] bg-gradient-to-b from-[#FF8238] to-[#C94B1A] shadow-[0_16px_40px_-10px_rgba(201,75,26,0.75)]">
                      <Mic className="h-10 w-10 text-white" />
                    </div>
                    <p className="font-editorial mt-5 text-2xl italic sm:text-3xl">
                      &ldquo;Tell me about the Howrah Express chai.&rdquo;
                    </p>
                    <p className="mt-2 text-xs text-[#CFC9E0]">
                      Sarvam Dictate → 105B → Jumps right to the clay-cup moment
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="overflow-hidden rounded-2xl border border-[#151624]/12">
                      <ArtPuriPrint className="aspect-[4/3] w-full object-cover" />
                    </div>
                    <div className="flex flex-col justify-center space-y-2.5">
                      {[
                        { who: "Dadu", line: "Midnight chai in clay cups.", tone: "bg-[#FFFBF0] border-[#E6BF70]" },
                        { who: "Ma", line: "Dropped the muri packet laughing!", tone: "bg-[#FFF5ED] border-[#E56A32]/50" },
                        { who: "Riya", line: "Platform four glowing in the fog.", tone: "bg-emerald-50 border-emerald-200" },
                      ].map((row) => (
                        <div key={row.who} className={`rounded-2xl border p-3.5 text-sm ${row.tone}`}>
                          <span className="font-bold text-[#151624]">{row.who}:</span>{" "}
                          <span className="text-[#4E4B5C]">&ldquo;{row.line}&rdquo;</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
