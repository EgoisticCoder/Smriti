"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArtInboxPrint, ArtPujaPrint, ArtPuriPrint } from "./FineArtArtwork";

interface ArchivePlate {
  id: string;
  index: string;
  title: string;
  speaker: string;
  year: string;
  lang: string;
  duration: string;
  excerpt: string;
  status: string;
  audioSrc: string;
  kind: "puja" | "puri" | "inbox";
}

const PLATES: ArchivePlate[] = [
  {
    id: "puja",
    index: "01",
    title: "Durga Puja Evening",
    speaker: "Baba's story",
    year: "2018",
    lang: "BN",
    duration: "00:07",
    excerpt: "“সন্ধ্যাবেলা প্রদীপ জ্বালিয়ে ঢাকের আওয়াজ শুনতে শুনতে পুরো উঠোনটা আলোয় ভরে যেত।”",
    status: "Sample voice",
    audioSrc: "/audio/preview-puja.mp3",
    kind: "puja",
  },
  {
    id: "puri",
    index: "02",
    title: "Puri Trip Morning",
    speaker: "Dadu's story",
    year: "2023",
    lang: "EN",
    duration: "00:08",
    excerpt: "“Hot ginger chai in clay cups near Kharagpur station before the tide came up.”",
    status: "Sample voice",
    audioSrc: "/audio/preview-puri.mp3",
    kind: "puri",
  },
  {
    id: "inbox",
    index: "03",
    title: "Unanswered Question",
    speaker: "Asking Ma",
    year: "Pending",
    lang: "HI",
    duration: "48H LINK",
    excerpt: "No confirmed memory matched — sealed gently for the family inbox.",
    status: "Sample voice",
    audioSrc: "/audio/preview-inbox.mp3",
    kind: "inbox",
  },
];

const METER_HEIGHTS = [26, 48, 72, 42, 86, 62, 96, 54, 78, 38, 66, 90, 48, 74, 34, 58, 42, 68, 30, 52];

function PlateArtwork({ kind }: { kind: ArchivePlate["kind"] }) {
  if (kind === "puja") return <ArtPujaPrint className="w-full h-full object-cover block" />;
  if (kind === "puri") return <ArtPuriPrint className="w-full h-full object-cover block" />;
  return <ArtInboxPrint className="w-full h-full object-cover block" />;
}

/** Sculptural aluminum & brass reel spindle SVG */
function TapeReel({ spinning }: { spinning: boolean }) {
  return (
    <svg
      width="44"
      height="44"
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className={spinning ? "reel-turn" : ""}
    >
      <circle cx="22" cy="22" r="20" stroke="#E8DFCF" strokeWidth="1" opacity="0.28" />
      <circle cx="22" cy="22" r="17" fill="#18192B" stroke="#C9963B" strokeWidth="0.9" opacity="0.7" />
      {/* Three precision machined tape windows */}
      <path d="M 22 9 A 13 13 0 0 1 32 14.5 L 27.5 18 A 7 7 0 0 0 22 14.5 Z" fill="#0C0D18" stroke="#F4EFE6" strokeWidth="0.7" opacity="0.7" />
      <path d="M 33.2 28.5 A 13 13 0 0 1 22 35 L 22 29.5 A 7 7 0 0 0 28.2 25.5 Z" fill="#0C0D18" stroke="#F4EFE6" strokeWidth="0.7" opacity="0.7" />
      <path d="M 10.8 28.5 A 13 13 0 0 1 12 14.5 L 16.5 18 A 7 7 0 0 0 15.8 25.5 Z" fill="#0C0D18" stroke="#F4EFE6" strokeWidth="0.7" opacity="0.7" />
      {/* Center brass cap */}
      <circle cx="22" cy="22" r="5" fill="#C9963B" />
      <circle cx="22" cy="22" r="2" fill="#121324" />
    </svg>
  );
}

/** Tactile museum-framed archival print + obsidian analog reel-to-reel memory deck with real cached MP3 preview. */
export function AnalogMemoryDeck() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const active = PLATES[activeIdx] ?? PLATES[0]!;

  // Sync audio element when active plate changes while playing
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.src !== new URL(active.audioSrc, window.location.origin).href) {
      audio.src = active.audioSrc;
      audio.load();
    }
    if (isPlaying) {
      audio.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [active.audioSrc, isPlaying]);

  const handleTogglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.src = active.audioSrc;
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleSelectPlate = (idx: number) => {
    setActiveIdx(idx);
    const nextPlate = PLATES[idx];
    const audio = audioRef.current;
    if (nextPlate && audio && isPlaying) {
      audio.src = nextPlate.audioSrc;
      audio.currentTime = 0;
      audio.play().catch(() => setIsPlaying(false));
    }
  };

  const handleEnded = () => {
    // Automatically advance to the next scene and play its cached MP3 voice!
    const nextIdx = (activeIdx + 1) % PLATES.length;
    setActiveIdx(nextIdx);
    const nextPlate = PLATES[nextIdx];
    const audio = audioRef.current;
    if (nextPlate && audio) {
      audio.src = nextPlate.audioSrc;
      audio.currentTime = 0;
      audio.play().catch(() => setIsPlaying(false));
    }
  };

  return (
    <div className="relative w-full max-w-[490px] mx-auto lg:ml-auto lg:mr-0">
      <audio
        ref={audioRef}
        src={active.audioSrc}
        preload="none"
        onEnded={handleEnded}
        className="hidden"
      />
      {/* Subtle linen offset backing sheet for layered gallery depth */}
      <div
        aria-hidden="true"
        className="hidden sm:block absolute -top-3.5 -right-3.5 left-5 bottom-8 rounded-[3px] bg-[#E8DFCE] border border-[#151624]/8"
      />

      {/* Primary Museum Archival Print */}
      <div className="relative archival-print rounded-[3px] p-3.5 sm:p-4 pb-5 border border-[#151624]/10">
        {/* Top folio metadata */}
        <div className="flex items-center justify-between mb-3 font-code text-[10px] tracking-[0.14em] text-[#4E4B5C] uppercase">
          <span>Folio {active.index} / 03</span>
          <span>{active.lang} · {active.year}</span>
        </div>

        {/* Fine-art image viewport */}
        <div className="relative aspect-[420/290] w-full overflow-hidden rounded-[2px] bg-[#151624]">
          {PLATES.map((plate, idx) => (
            <div
              key={plate.id}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                idx === activeIdx ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
              aria-hidden={idx !== activeIdx}
            >
              <PlateArtwork kind={plate.kind} />
            </div>
          ))}
        </div>

        {/* Editorial print caption */}
        <div
          className="mt-4 flex items-baseline justify-between gap-4"
          aria-live="polite"
          aria-atomic="true"
        >
          <div>
            <h2 className="font-editorial text-[26px] sm:text-[30px] leading-none text-[#151624]">
              {active.title}
            </h2>
            <p className="text-[13px] text-[#4E4B5C] mt-1.5 italic font-editorial text-lg leading-tight">
              {active.excerpt}
            </p>
          </div>
          <span className="font-code text-[10px] tracking-[0.12em] text-[#A83C12] shrink-0 uppercase">
            {active.speaker}
          </span>
        </div>

        {/* Obsidian Analog Reel-to-Reel Deck docked beneath print */}
        <div className="mt-5 tape-deck-chassis rounded-[8px] px-4 py-3.5 text-[#F4EFE6]">
          <div className="flex items-center gap-3.5">
            <TapeReel spinning={isPlaying} />

            {/* Smooth fine-bar harmonic meter */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between font-code text-[9px] tracking-[0.14em] text-[#ABA8BA] mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full ${
                      isPlaying ? "bg-[#E56A32] breathe-dot" : "bg-[#C9963B]/70"
                    }`}
                  />
                  {isPlaying ? "PREVIEWING" : active.status.toUpperCase()}
                </span>
                <span className="text-[#E6BF70]">{active.duration}</span>
              </div>
              <div className="h-6 flex items-center gap-[3px]" aria-hidden="true">
                {METER_HEIGHTS.map((h, i) => (
                  <span
                    key={i}
                    className={`flex-1 rounded-full transition-opacity duration-300 ${
                      isPlaying ? "level-bar-playing opacity-100" : "opacity-35"
                    }`}
                    style={{
                      height: `${isPlaying ? h : Math.max(16, Math.round(h * 0.28))}%`,
                      backgroundColor: i % 5 === 0 ? "#E6BF70" : "#E56A32",
                      animationDelay: `${(i % 6) * 110}ms`,
                    }}
                  />
                ))}
              </div>
            </div>

            <TapeReel spinning={isPlaying} />
          </div>

          {/* Deck controls */}
          <div className="mt-3 pt-3 border-t border-[#F4EFE6]/10 flex items-center justify-between gap-3">
            {/* Folio selector dots */}
            <div className="flex items-center gap-2" role="tablist" aria-label="Select sample memory plate">
              {PLATES.map((p, idx) => {
                const selected = idx === activeIdx;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-label={`Show ${p.title}`}
                    onClick={() => handleSelectPlate(idx)}
                    className={`font-code text-[10px] px-2 py-1 rounded-full transition-colors cursor-pointer ${
                      selected
                        ? "bg-[#F4EFE6] text-[#121324] font-medium"
                        : "text-[#ABA8BA] hover:text-[#F4EFE6]"
                    }`}
                  >
                    {p.index}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleTogglePlay}
              aria-pressed={isPlaying}
              aria-label={isPlaying ? "Pause sample voice preview" : "Play sample voice preview"}
              className="inline-flex items-center gap-2 rounded-full bg-[#C94B1A] hover:bg-[#E56A32] text-[#FAF7F2] px-4 py-1.5 font-code text-[10.5px] tracking-[0.08em] uppercase transition-colors cursor-pointer"
            >
              <span aria-hidden="true">{isPlaying ? "❚❚" : "▶"}</span>
              <span>{isPlaying ? "Pause" : "Preview"}</span>
            </button>
          </div>
        </div>
      </div>

      <p className="mt-3 text-right font-code text-[10px] tracking-[0.08em] text-[#4E4B5C]">
        Sample voice preview (BN · EN · HI) · Tap Preview to listen
      </p>
    </div>
  );
}
