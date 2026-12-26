"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AudioLines, MapPin, Play, Sparkles, Users } from "lucide-react";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";

interface IllustrativeMemory {
  id: string;
  label: string;
  hint: string;
  occasion: string;
  date: string;
  speaker: string;
  langBadge: string;
  secondVoice?: string;
  snippet: string;
  jumpTag: string;
  jumpTime: string;
  duration: string;
}

const PREVIEW_MEMORIES: IllustrativeMemory[] = [
  {
    id: "puri",
    label: "Illustrative Preview · Puri Trip",
    hint: "puri railway station",
    occasion: "Puri Winter Trip",
    date: "Dec 2023 · 2 voices",
    speaker: "Dadu (Subir)",
    langBadge: "EN · Original",
    secondVoice: "+ Ma adds the bookstall muri story",
    snippet:
      "“We stopped at Kharagpur railway station around midnight just to drink hot ginger chai in clay cups while fog drifted across platform four.”",
    jumpTag: "Railway station midnight chai",
    jumpTime: "0:10",
    duration: "0:26",
  },
  {
    id: "puja",
    label: "Illustrative Preview · Durga Puja",
    hint: "durga puja courtyard",
    occasion: "Durga Puja Courtyard",
    date: "Oct 2024 · Bengali",
    speaker: "Ma (Ananya)",
    langBadge: "BN · Original",
    snippet:
      "“সন্ধ্যাবেলা প্রদীপ জ্বালিয়ে ঢাকের আওয়াজ শুনতে শুনতে পুরো উঠোনটা আলোয় ভরে যেত।”",
    jumpTag: "Evening brass lamps & dhaak",
    jumpTime: "0:04",
    duration: "0:19",
  },
  {
    id: "kitchen",
    label: "Illustrative Preview · Sunday Kitchen",
    hint: "sunday kitchen recipe",
    occasion: "Blue Tin Recipe Note",
    date: "Oct 2024 · Hindi",
    speaker: "Ma (Ananya)",
    langBadge: "HI · Original",
    snippet:
      "“रविवार को सुबह-सुबह नीले डिब्बे से पुरानी सरसों इलिश की रेसिपी निकलती थी।”",
    jumpTag: "Blue tin hilsa recipe",
    jumpTime: "0:06",
    duration: "0:18",
  },
];

const BAR_HEIGHTS = [24, 58, 38, 86, 62, 44, 94, 72, 34, 78, 52, 90, 42, 68, 30, 62, 46, 82, 36, 56];

export function MemoryBoxHero() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const current = PREVIEW_MEMORIES[activeIdx] ?? PREVIEW_MEMORIES[0]!;

  return (
    <div className="glass-dark relative overflow-hidden rounded-[28px] p-4 shadow-[0_32px_90px_-30px_rgba(0,0,0,0.65)] sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="font-pixel-badge inline-flex items-center gap-1.5 rounded-full border border-[#F5C451]/35 bg-[#F5C451]/10 px-2.5 py-1 text-[10px] text-[#F5C451]">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          ILLUSTRATIVE MEMORY BOX
        </span>
        <span className="text-[11px] text-[#FAF7F2]/65">
          Zero autoplay · click tabs to preview
        </span>
      </div>

      {/* Polaroid Stage */}
      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, y: 12, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.985 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-2xl bg-[#FAF7F2] p-3 text-[#171A3D] shadow-xl sm:p-4"
        >
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl">
            <ArchivalPlaceholder hint={current.hint} label={current.label} />
            <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-[#121436]/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
              <Users className="h-3 w-3 text-[#F5C451]" aria-hidden="true" />
              <span>{current.date}</span>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-editorial text-xl font-semibold text-[#171A3D]">
                  {current.occasion}
                </h3>
                <span className="rounded-full bg-[#171A3D]/8 px-2 py-0.5 text-[11px] font-medium text-[#171A3D]">
                  {current.langBadge}
                </span>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-[#525878]">
                <MapPin className="h-3 w-3 text-[#F26E22]" aria-hidden="true" />
                <span>{current.speaker}</span>
                {current.secondVoice ? (
                  <span className="text-[#F26E22]">· {current.secondVoice}</span>
                ) : null}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsPreviewPlaying((v) => !v)}
              aria-pressed={isPreviewPlaying}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#F26E22] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#FF8238]"
            >
              {isPreviewPlaying ? (
                <>
                  <AudioLines className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Visual Pulse</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Jump {current.jumpTime}</span>
                </>
              )}
            </button>
          </div>

          <p className="mt-3 rounded-xl bg-[#F2ECE3] px-3.5 py-2.5 text-sm leading-relaxed text-[#171A3D]">
            {current.snippet}
          </p>

          {/* Waveform Scrubber showing Jump-In point */}
          <div className="mt-3.5 rounded-xl border border-[#171A3D]/10 bg-white px-3 py-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#525878]">
              <span className="font-medium text-[#F26E22]">
                Jump cue: {current.jumpTag}
              </span>
              <span className="font-mono">
                {current.jumpTime} / {current.duration}
              </span>
            </div>
            <div className="flex h-8 items-end gap-1" aria-hidden="true">
              {BAR_HEIGHTS.map((h, i) => {
                const activeBar = i >= 7 && i <= 14;
                return (
                  <span
                    key={i}
                    className={`flex-1 rounded-full transition-colors ${
                      activeBar ? "bg-[#F26E22]" : "bg-[#171A3D]/20"
                    } ${isPreviewPlaying && activeBar ? "wave-bar" : ""}`}
                    style={{
                      height: `${h}%`,
                      animationDelay: `${(i % 6) * 120}ms`,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Story selector pills */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        {PREVIEW_MEMORIES.map((m, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setActiveIdx(idx);
                setIsPreviewPlaying(false);
              }}
              className={`rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                active
                  ? "border-[#F5C451] bg-white/15 text-white"
                  : "border-white/10 bg-white/5 text-[#FAF7F2]/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              <div className="truncate font-semibold">{m.occasion.split(" ")[0]}</div>
              <div className="mt-0.5 truncate text-[10px] opacity-75">
                {m.langBadge.split("·")[0]?.trim()} · {m.jumpTime}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
