"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArtPujaPrint } from "./FineArtArtwork";

interface ActMeta {
  num: string;
  label: string;
  title: string;
  summary: string;
  badge: string;
  progressPoint: number;
}

const ACTS: ActMeta[] = [
  {
    num: "01",
    label: "Capture",
    title: "Save a photograph and thirty seconds of voice.",
    summary:
      "Hidden location details are removed on your phone before upload. Smriti writes down your story, flags similar copies so albums stay tidy, and waits for you to confirm before sharing.",
    badge: "Private photo cleanup · Human-confirmed",
    progressPoint: 0.08,
  },
  {
    num: "02",
    label: "Ask by voice",
    title: "One calm button. Ask as if calling home.",
    summary:
      "Open Easy Listen Mode, tap one big button (or press Spacebar), and ask about a trip, song, or recipe in any of 11 Indian languages. No tiny menus to hunt through.",
    badge: "Tap or hold · 11 Indian languages",
    progressPoint: 0.48,
  },
  {
    num: "03",
    label: "3 Voices, 1 Photo",
    title: "Every relative's memory stays intact.",
    summary:
      "Dadu, Ma, and Riya can each attach a different story to the same Puri Trip photo. Never overwrite anyone — listen separately, or combine all 3 in one tap while keeping every clip safe.",
    badge: "Multi-voice · Zero overwrite · 48h reply link",
    progressPoint: 0.9,
  },
];

const WAVE_BARS = [
  24, 52, 78, 44, 92, 62, 98, 48, 84, 38, 72, 96, 54, 80, 42, 66, 88, 46, 74, 32, 60, 44, 28, 50,
];

function MiniReel({ spinning = true }: { spinning?: boolean }) {
  return (
    <svg
      width="38"
      height="38"
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className={spinning ? "reel-turn" : ""}
    >
      <circle cx="22" cy="22" r="20" stroke="#E8DFCF" strokeWidth="1" opacity="0.28" />
      <circle cx="22" cy="22" r="17" fill="#18192B" stroke="#C9963B" strokeWidth="1" opacity="0.75" />
      <path d="M 22 9 A 13 13 0 0 1 32 14.5 L 27.5 18 A 7 7 0 0 0 22 14.5 Z" fill="#0C0D18" stroke="#F4EFE6" strokeWidth="0.7" opacity="0.7" />
      <path d="M 33.2 28.5 A 13 13 0 0 1 22 35 L 22 29.5 A 7 7 0 0 0 28.2 25.5 Z" fill="#0C0D18" stroke="#F4EFE6" strokeWidth="0.7" opacity="0.7" />
      <path d="M 10.8 28.5 A 13 13 0 0 1 12 14.5 L 16.5 18 A 7 7 0 0 0 15.8 25.5 Z" fill="#0C0D18" stroke="#F4EFE6" strokeWidth="0.7" opacity="0.7" />
      <circle cx="22" cy="22" r="5" fill="#C9963B" />
      <circle cx="22" cy="22" r="2" fill="#121324" />
    </svg>
  );
}

/**
 * Museum-grade GSAP ScrollTrigger 3D pinned walkthrough theater.
 * - Desktop (≥1024px, motion allowed): Pinned scroll-scrubbed 3D camera across 3 multi-plane acts
 * - Mobile / reduced-motion: Crisp interactive 3D-styled chapter switcher with zero scroll locking
 */
export function EditorialWalkthrough() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stagePinRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const stRef = useRef<ScrollTrigger | null>(null);

  // Act 1 refs
  const act1Ref = useRef<HTMLDivElement | null>(null);
  const exifSweepRef = useRef<HTMLDivElement | null>(null);
  const exifStampRef = useRef<HTMLDivElement | null>(null);
  const captionSlipRef = useRef<HTMLDivElement | null>(null);
  const waveSlipRef = useRef<HTMLDivElement | null>(null);
  const waveFillRef = useRef<HTMLDivElement | null>(null);

  // Act 2 refs
  const act2Ref = useRef<HTMLDivElement | null>(null);
  const keycapRef = useRef<HTMLDivElement | null>(null);
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const langOrbitRef = useRef<HTMLDivElement | null>(null);

  // Act 3 refs
  const act3Ref = useRef<HTMLDivElement | null>(null);
  const matchCardRef = useRef<HTMLDivElement | null>(null);
  const inboxCardRef = useRef<HTMLDivElement | null>(null);
  const sealFlapRef = useRef<HTMLDivElement | null>(null);

  const [activeIdx, setActiveIdx] = useState(0);
  const [isPinnedMode, setIsPinnedMode] = useState(false);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia();

    mm.add(
      {
        desktop: "(min-width: 1024px)",
        motion: "(prefers-reduced-motion: no-preference)",
      },
      (context) => {
        const isDesktop = Boolean(context.conditions?.desktop);
        const allowMotion = Boolean(context.conditions?.motion);

        if (!isDesktop || !allowMotion || !stagePinRef.current) {
          setIsPinnedMode(false);
          return;
        }

        setIsPinnedMode(true);

        const tl = gsap.timeline({
          defaults: { ease: "power2.inOut" },
          scrollTrigger: {
            trigger: stagePinRef.current,
            start: "top top",
            end: "+=270%",
            pin: true,
            scrub: 0.65,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const p = self.progress;
              if (progressBarRef.current) {
                progressBarRef.current.style.transform = `scaleX(${p})`;
              }
              const next = p < 0.34 ? 0 : p < 0.72 ? 1 : 2;
              setActiveIdx((prev) => (prev === next ? prev : next));
            },
          },
        });

        stRef.current = tl.scrollTrigger ?? null;

        // Initial states for all 3D planes
        gsap.set(act1Ref.current, {
          opacity: 1,
          rotateY: -10,
          rotateX: 4,
          z: 0,
          scale: 1,
        });
        gsap.set(exifSweepRef.current, { yPercent: -10, opacity: 0.9 });
        gsap.set(exifStampRef.current, { opacity: 0, scale: 1.35, rotate: -14 });
        gsap.set(captionSlipRef.current, { x: -30, y: 26, z: 45, opacity: 0.35, rotateZ: -3 });
        gsap.set(waveSlipRef.current, { x: 34, y: 20, z: 65, opacity: 0.45, rotateZ: 2.5 });
        gsap.set(waveFillRef.current, { scaleX: 0.12, transformOrigin: "left center" });

        gsap.set(act2Ref.current, {
          opacity: 0,
          rotateY: 32,
          rotateX: -6,
          x: 110,
          z: -160,
          scale: 0.88,
          pointerEvents: "none",
        });
        gsap.set(keycapRef.current, { y: 0 });
        gsap.set(transcriptRef.current, { y: 34, opacity: 0, z: 58 });
        gsap.set(langOrbitRef.current, { y: -22, opacity: 0, rotateZ: -6 });

        gsap.set(act3Ref.current, {
          opacity: 0,
          scale: 0.9,
          z: -140,
          pointerEvents: "none",
        });
        gsap.set(matchCardRef.current, { x: -75, y: 20, rotateY: 22, rotateZ: -4, opacity: 0 });
        gsap.set(inboxCardRef.current, { x: 75, y: 28, rotateY: -22, rotateZ: 4, opacity: 0 });
        gsap.set(sealFlapRef.current, { rotateX: 0, transformOrigin: "top center" });

        // ─── ACT 01 (0.0 → 0.34): Capture Choreography ───
        tl.to(act1Ref.current, { rotateY: 4, rotateX: 1, scale: 1.02, duration: 0.16 }, 0.0)
          .to(exifSweepRef.current, { yPercent: 950, duration: 0.18, ease: "none" }, 0.01)
          .to(exifSweepRef.current, { opacity: 0, duration: 0.04 }, 0.18)
          .to(
            exifStampRef.current,
            { opacity: 1, scale: 1, rotate: -6, duration: 0.08, ease: "back.out(1.8)" },
            0.14
          )
          .to(
            captionSlipRef.current,
            { x: 0, y: 0, opacity: 1, rotateZ: -1.5, duration: 0.16 },
            0.05
          )
          .to(
            waveSlipRef.current,
            { x: 0, y: 0, opacity: 1, rotateZ: 1.2, duration: 0.16 },
            0.09
          )
          .to(waveFillRef.current, { scaleX: 0.82, duration: 0.18 }, 0.08)

          // Hold Act 1 briefly, then swing camera out in 3D space
          .to(
            act1Ref.current,
            {
              opacity: 0,
              rotateY: -34,
              rotateX: 8,
              x: -140,
              z: -220,
              scale: 0.82,
              pointerEvents: "none",
              duration: 0.13,
            },
            0.29
          )

          // ─── ACT 02 (0.34 → 0.72): Ask by Voice ───
          .to(
            act2Ref.current,
            {
              opacity: 1,
              rotateY: -6,
              rotateX: 3,
              x: 0,
              z: 20,
              scale: 1,
              pointerEvents: "auto",
              duration: 0.15,
            },
            0.31
          )
          .to(langOrbitRef.current, { y: 0, opacity: 1, rotateZ: 0, duration: 0.11 }, 0.4)
          .to(keycapRef.current, { y: 5, duration: 0.05 }, 0.44)
          .to(transcriptRef.current, { y: 0, opacity: 1, duration: 0.13 }, 0.46)
          .to(keycapRef.current, { y: 0, duration: 0.05 }, 0.56)
          .to(act2Ref.current, { rotateY: 6, rotateX: -2, duration: 0.1 }, 0.55)

          // Sweep Act 2 upward into depth
          .to(
            act2Ref.current,
            {
              opacity: 0,
              rotateX: 26,
              y: -90,
              z: -220,
              scale: 0.8,
              pointerEvents: "none",
              duration: 0.13,
            },
            0.66
          )

          // ─── ACT 03 (0.72 → 1.0): Split Dual-Outcome Fan Reveal ───
          .to(
            act3Ref.current,
            {
              opacity: 1,
              scale: 1,
              z: 0,
              pointerEvents: "auto",
              duration: 0.08,
            },
            0.7
          )
          .to(
            matchCardRef.current,
            { x: 0, y: 0, rotateY: 9, rotateZ: -1.5, opacity: 1, duration: 0.16 },
            0.72
          )
          .to(
            inboxCardRef.current,
            { x: 0, y: 0, rotateY: -9, rotateZ: 1.5, opacity: 1, duration: 0.16 },
            0.75
          )
          .to(sealFlapRef.current, { rotateX: -148, duration: 0.14 }, 0.86);

        return () => {
          stRef.current = null;
          tl.kill();
        };
      },
      sectionRef
    );

    return () => mm.revert();
  }, []);

  const jumpToAct = (idx: number) => {
    setActiveIdx(idx);
    const st = stRef.current;
    if (isPinnedMode && st) {
      const target = ACTS[idx] ?? ACTS[0]!;
      const targetY = st.start + (st.end - st.start) * target.progressPoint;
      window.scrollTo({ top: targetY, behavior: "smooth" });
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const cam = cameraRef.current;
    if (!cam) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    cam.style.setProperty("--tilt-y", `${px * 8}deg`);
    cam.style.setProperty("--tilt-x", `${-py * 6}deg`);
  };

  const handleStagePointerLeave = () => {
    const cam = cameraRef.current;
    if (!cam) return;
    cam.style.setProperty("--tilt-y", "0deg");
    cam.style.setProperty("--tilt-x", "0deg");
  };

  const currentAct = ACTS[activeIdx] ?? ACTS[0]!;

  return (
    <section
      id="walkthrough"
      ref={sectionRef}
      aria-labelledby="walkthrough-heading"
      className="relative w-full bg-[#F4EFE6] text-[#151624] overflow-x-clip"
    >
      {/* Anchor alias for navbar links */}
      <div id="how-it-works" className="scroll-mt-20" />

      {/* Pinned 3D Scroll Theater Container */}
      <div
        ref={stagePinRef}
        onPointerMove={handleStagePointerMove}
        onPointerLeave={handleStagePointerLeave}
        className="relative w-full lg:min-h-[100svh] flex flex-col justify-between py-20 lg:py-24"
      >
        {/* Warm ambient spotlight shifting delicately with each act */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-700"
          style={{
            background:
              activeIdx === 0
                ? "radial-gradient(ellipse 52% 58% at 68% 52%, rgba(201, 150, 59, 0.14) 0%, transparent 72%)"
                : activeIdx === 1
                ? "radial-gradient(ellipse 54% 58% at 68% 52%, rgba(201, 75, 26, 0.15) 0%, transparent 72%)"
                : "radial-gradient(ellipse 60% 54% at 66% 52%, rgba(21, 22, 36, 0.08) 0%, transparent 72%)",
          }}
        />

        <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 w-full flex-1 flex flex-col justify-center">
          {/* Top Minimal Header + Chapter Bar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end pb-8 mb-8 lg:mb-10 border-b border-[#151624]/14">
            <div className="lg:col-span-6">
              <p className="font-code text-[11px] tracking-[0.18em] text-[#A83C12] uppercase mb-3">
                Interactive 3D Walkthrough
              </p>
              <h2
                id="walkthrough-heading"
                className="font-editorial text-4xl sm:text-5xl lg:text-6xl leading-[0.98] tracking-[-0.02em] text-[#151624]"
              >
                How it works<span className="italic text-[#C94B1A]">.</span>
              </h2>
            </div>

            {/* Interactive Act Switcher */}
            <div className="lg:col-span-6 flex items-center lg:justify-end gap-5 sm:gap-7">
              {ACTS.map((act, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={act.num}
                    type="button"
                    onClick={() => jumpToAct(idx)}
                    aria-current={isActive ? "step" : undefined}
                    className={`group text-left transition-opacity duration-300 cursor-pointer ${
                      isActive ? "opacity-100" : "opacity-45 hover:opacity-80"
                    }`}
                  >
                    <span className="font-editorial italic text-2xl sm:text-3xl leading-none text-[#151624] block">
                      {act.num}
                    </span>
                    <span className="font-code text-[9.5px] tracking-[0.12em] uppercase text-[#4E4B5C] block mt-1">
                      {act.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main 12-Col Theater Split: Narrative + 3D Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left: Clean Kinetic Narrative Readout */}
            <div className="lg:col-span-5 space-y-5">
              <div className="flex items-center gap-3">
                <span className="font-editorial italic text-6xl sm:text-7xl leading-none text-[#C94B1A]">
                  {currentAct.num}
                </span>
                <span className="h-px w-10 bg-[#151624]/25" aria-hidden="true" />
                <span className="font-code text-[10.5px] tracking-[0.16em] uppercase text-[#4E4B5C]">
                  {currentAct.label}
                </span>
              </div>

              <h3 className="font-editorial text-3xl sm:text-4xl lg:text-[42px] leading-[1.08] tracking-[-0.02em] text-[#151624]">
                {currentAct.title}
              </h3>

              <p className="text-[15.5px] leading-[1.68] text-[#4E4B5C] max-w-md">
                {currentAct.summary}
              </p>

              <p className="font-code text-[10px] tracking-[0.14em] uppercase text-[#A83C12] pt-1">
                {currentAct.badge}
              </p>

              {/* Scroll cue / Prev-Next controls */}
              <div className="pt-4 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => jumpToAct(Math.max(0, activeIdx - 1))}
                  disabled={activeIdx === 0}
                  aria-label="Previous step"
                  className="w-10 h-10 rounded-full border border-[#151624]/20 text-[#151624] hover:border-[#C94B1A] hover:text-[#C94B1A] disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => jumpToAct(Math.min(ACTS.length - 1, activeIdx + 1))}
                  disabled={activeIdx === ACTS.length - 1}
                  aria-label="Next step"
                  className="w-10 h-10 rounded-full border border-[#151624]/20 text-[#151624] hover:border-[#C94B1A] hover:text-[#C94B1A] disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
                >
                  →
                </button>
                <span className="font-code text-[10px] tracking-[0.14em] uppercase text-[#4E4B5C]/80 hidden sm:inline">
                  {isPinnedMode ? "Scroll to scrub 3D stage" : "Tap chapters to explore"}
                </span>
              </div>
            </div>

            {/* Right: REAL 3D Perspective Multi-Plane Diorama */}
            <div className="lg:col-span-7 wt-perspective">
              <div
                ref={cameraRef}
                className="wt-camera relative w-full min-h-[430px] sm:min-h-[470px] flex items-center justify-center"
              >
                {/* Delicate architectural floor ring beneath floating 3D artifacts */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-[78%] h-14 rounded-full"
                  style={{
                    background:
                      "radial-gradient(ellipse at center, rgba(21, 22, 36, 0.16) 0%, transparent 72%)",
                    transform: "rotateX(75deg)",
                  }}
                />

                {/* ════════════ ACT 01: 3D CAPTURE ARTIFACTS ════════════ */}
                <div
                  ref={act1Ref}
                  className={`wt-plane absolute inset-0 flex items-center justify-center ${
                    !isPinnedMode && activeIdx !== 0
                      ? "opacity-0 pointer-events-none scale-95"
                      : "opacity-100"
                  } ${!isPinnedMode ? "transition-all duration-500" : ""}`}
                  aria-hidden={activeIdx !== 0}
                >
                  <div className="relative w-full max-w-[460px]">
                    {/* Main Floating Archival Photograph */}
                    <div className="relative bg-[#FCF9F3] p-3 pb-10 rounded-[3px] border border-[#151624]/12 wt-shadow-paper">
                      <div className="relative aspect-[420/290] w-full overflow-hidden rounded-[2px]">
                        <ArtPujaPrint className="w-full h-full object-cover" />
                        {/* Live Brass EXIF Strip Scan Line */}
                        <div
                          ref={exifSweepRef}
                          aria-hidden="true"
                          className="absolute inset-x-0 top-0 h-8 pointer-events-none"
                          style={{
                            background:
                              "linear-gradient(180deg, rgba(201, 150, 59, 0) 0%, rgba(230, 191, 112, 0.55) 85%, #F4EFE6 100%)",
                          }}
                        />
                        {/* Stamped Privacy Seal */}
                        <div
                          ref={exifStampRef}
                          className="absolute top-3.5 right-3.5 bg-[#121324]/92 text-[#E6BF70] border border-[#E6BF70]/70 px-3 py-1.5 rounded-[2px] font-code text-[9.5px] tracking-[0.16em] uppercase shadow-lg"
                        >
                          Location Data Removed ✓
                        </div>
                      </div>
                      <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between font-code text-[9.5px] text-[#4E4B5C] tracking-[0.12em]">
                        <span>PUJA_2018.JPG</span>
                        <span>READY FOR REVIEW</span>
                      </div>
                    </div>

                    {/* Floating Z-Plane Companion 1: Neutral Scene Draft Slip */}
                    <div
                      ref={captionSlipRef}
                      className="sm:absolute sm:-left-10 sm:-bottom-8 mt-3 sm:mt-0 sm:w-[255px] bg-[#FAF7F2] border border-[#151624]/14 rounded-[4px] p-4 wt-shadow-paper"
                    >
                      <p className="font-code text-[8.5px] tracking-[0.14em] text-[#A83C12] uppercase mb-1.5">
                        Neutral Scene Draft
                      </p>
                      <p className="font-editorial text-[19px] leading-tight text-[#151624]">
                        &ldquo;Warm brass lantern beneath an evening arch.&rdquo;
                      </p>
                      <p className="font-code text-[8px] text-[#4E4B5C] mt-2 uppercase">
                        No faces guessed
                      </p>
                    </div>

                    {/* Floating Z-Plane Companion 2: Voice Recording Card */}
                    <div
                      ref={waveSlipRef}
                      className="hidden sm:block absolute -right-8 top-6 w-[210px] bg-[#121324] text-[#F4EFE6] rounded-[6px] p-3.5 wt-shadow-night"
                    >
                      <div className="flex items-center justify-between font-code text-[8.5px] tracking-[0.12em] text-[#E6BF70] mb-2">
                        <span>BABA&apos;S VOICE</span>
                        <span>00:24 / 00:30</span>
                      </div>
                      <div className="flex items-center gap-[2.5px] h-7 mb-2" aria-hidden="true">
                        {WAVE_BARS.slice(0, 18).map((h, i) => (
                          <span
                            key={i}
                            className="flex-1 rounded-full bg-[#E56A32]"
                            style={{ height: `${h}%`, opacity: 0.35 + (i % 3) * 0.25 }}
                          />
                        ))}
                      </div>
                      <div className="h-[3px] w-full bg-[#F4EFE6]/15 rounded-full overflow-hidden">
                        <div ref={waveFillRef} className="h-full w-full bg-[#E6BF70]" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* ════════════ ACT 02: 3D OBSIDIAN /LISTEN SLAB ════════════ */}
                <div
                  ref={act2Ref}
                  className={`wt-plane absolute inset-0 flex items-center justify-center ${
                    !isPinnedMode && activeIdx !== 1
                      ? "opacity-0 pointer-events-none scale-95"
                      : !isPinnedMode
                      ? "opacity-100"
                      : ""
                  } ${!isPinnedMode ? "transition-all duration-500" : ""}`}
                  aria-hidden={activeIdx !== 1}
                >
                  <div className="relative w-full max-w-[380px]">
                    {/* Floating Language Orbit Pills */}
                    <div
                      ref={langOrbitRef}
                      className="hidden sm:flex items-center gap-2 absolute -top-7 -left-8 z-20"
                    >
                      {["English", "বাংলা", "हिन्दी"].map((l) => (
                        <span
                          key={l}
                          className="bg-[#FAF7F2] text-[#151624] border border-[#151624]/14 rounded-full px-3 py-1 text-[11px] font-medium shadow-md"
                        >
                          {l}
                        </span>
                      ))}
                    </div>

                    {/* Sleek Dark Easy Listen Mode Device */}
                    <div className="relative rounded-[22px] bg-[#121324] text-[#F4EFE6] p-7 sm:p-8 wt-shadow-night border border-[#F4EFE6]/14">
                      <div className="flex items-center justify-between font-code text-[9.5px] tracking-[0.14em] text-[#ABA8BA] uppercase mb-8">
                        <span>Easy Listen</span>
                        <span className="inline-flex items-center gap-1.5 text-[#E6BF70]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#E56A32] breathe-dot" />
                          Listening
                        </span>
                      </div>

                      {/* Tactile Raised 3D Voice Button with Concentric Ripples */}
                      <div className="relative flex flex-col items-center justify-center py-6">
                        <div className="relative flex items-center justify-center">
                          <span
                            aria-hidden="true"
                            className="acoustic-ring absolute w-28 h-28 rounded-full border border-[#E56A32]/75"
                          />
                          <span
                            aria-hidden="true"
                            className="acoustic-ring absolute w-28 h-28 rounded-full border border-[#E6BF70]/55"
                            style={{ animationDelay: "1.35s" }}
                          />
                          <div className="relative w-28 h-28 rounded-full bg-gradient-to-b from-[#E56A32] to-[#B84014] border border-[#E6BF70]/65 flex flex-col items-center justify-center shadow-[0_18px_42px_-10px_rgba(201,75,26,0.85),inset_0_2px_0_rgba(255,255,255,0.3)]">
                            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <rect x="9" y="3" width="6" height="11" rx="3" fill="#FAF7F2" />
                              <path d="M5 11a7 7 0 0 0 14 0" stroke="#FAF7F2" strokeWidth="1.7" strokeLinecap="round" />
                              <line x1="12" y1="18" x2="12" y2="21" stroke="#FAF7F2" strokeWidth="1.7" strokeLinecap="round" />
                            </svg>
                            <span className="font-code text-[8.5px] tracking-[0.16em] text-[#FAF7F2]/90 uppercase mt-1">
                              Hold
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Tactile Spacebar Keycap */}
                      <div className="mt-6 flex justify-center">
                        <div
                          ref={keycapRef}
                          className="wt-keycap rounded-[7px] px-10 py-2 font-code text-[10px] tracking-[0.22em] text-[#F4EFE6]/90 uppercase"
                        >
                          Space
                        </div>
                      </div>
                    </div>

                    {/* Floating 3D Transcript Ribbon emerging in Z-space */}
                    <div
                      ref={transcriptRef}
                      className="sm:absolute sm:-bottom-8 sm:-right-12 mt-3 sm:mt-0 sm:w-[300px] bg-[#FAF7F2] text-[#151624] border border-[#151624]/14 rounded-[6px] p-4 wt-shadow-paper"
                    >
                      <p className="font-code text-[8.5px] tracking-[0.14em] text-[#A83C12] uppercase mb-1">
                        Heard Question · Bengali
                      </p>
                      <p className="font-editorial italic text-[22px] leading-snug text-[#151624]">
                        &ldquo;Baba-r shei Durga Puja-r kotha ektu shonao na?&rdquo;
                      </p>
                    </div>
                  </div>
                </div>

                {/* ════════════ ACT 03: 3D DUAL-OUTCOME FAN REVEAL ════════════ */}
                <div
                  ref={act3Ref}
                  className={`wt-plane absolute inset-0 flex items-center justify-center ${
                    !isPinnedMode && activeIdx !== 2
                      ? "opacity-0 pointer-events-none scale-95"
                      : !isPinnedMode
                      ? "opacity-100"
                      : ""
                  } ${!isPinnedMode ? "transition-all duration-500" : ""}`}
                  aria-hidden={activeIdx !== 2}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6 w-full max-w-[600px] items-stretch">
                    {/* Left 3D Plate: MATCH FOUND (Original Cassette) */}
                    <div
                      ref={matchCardRef}
                      className="bg-[#121324] text-[#F4EFE6] rounded-[10px] p-5 sm:p-6 wt-shadow-night border border-[#E6BF70]/35 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between font-code text-[9px] tracking-[0.14em] text-[#E6BF70] uppercase mb-5">
                          <span>Match Found</span>
                          <span>00:24</span>
                        </div>
                        <div className="flex items-center justify-center gap-4 py-4 mb-4 rounded-[6px] bg-[#1A1B31] border border-[#F4EFE6]/10">
                          <MiniReel spinning />
                          <div className="w-8 h-px bg-[#E56A32]" aria-hidden="true" />
                          <MiniReel spinning />
                        </div>
                        <h4 className="font-editorial text-[24px] leading-tight text-[#F4EFE6] mb-2">
                          3 voices on 1 photo.
                        </h4>
                        <div className="space-y-2 text-[12px] text-[#E6E2F0]">
                          <div className="rounded-md bg-[#1A1B31] px-3 py-2 border border-[#F4EFE6]/10">
                            <span className="font-semibold text-[#E6BF70]">Dadu:</span> &ldquo;Howrah Express midnight chai in clay cups.&rdquo;
                          </div>
                          <div className="rounded-md bg-[#1A1B31] px-3 py-2 border border-[#F4EFE6]/10">
                            <span className="font-semibold text-[#E6BF70]">Ma:</span> &ldquo;Nearly dropped the muri packet laughing!&rdquo;
                          </div>
                          <div className="rounded-md bg-[#1A1B31] px-3 py-2 border border-[#F4EFE6]/10">
                            <span className="font-semibold text-[#E6BF70]">Riya:</span> &ldquo;Platform four glowing orange in the fog.&rdquo;
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 pt-3 border-t border-[#F4EFE6]/12 flex items-center justify-between font-code text-[9px] tracking-[0.12em] text-[#E56A32] uppercase">
                        <span>Combine 3 stories</span>
                        <span>● All kept</span>
                      </div>
                    </div>

                    {/* Right 3D Plate: NO MATCH (3D Wax-Sealed Envelope) */}
                    <div
                      ref={inboxCardRef}
                      className="relative bg-[#FAF7F2] text-[#151624] rounded-[10px] p-5 sm:p-6 wt-shadow-paper border border-[#151624]/14 flex flex-col justify-between overflow-hidden"
                    >
                      {/* Animated 3D Envelope Top Flap */}
                      <div
                        ref={sealFlapRef}
                        aria-hidden="true"
                        className="absolute top-0 left-0 right-0 h-16 bg-[#EDE5D6] border-b border-[#151624]/10 z-0"
                        style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
                      />
                      <div className="relative z-10">
                        <div className="flex items-center justify-between font-code text-[9px] tracking-[0.14em] text-[#A83C12] uppercase mb-5">
                          <span>No Match</span>
                          <span>48H Link</span>
                        </div>
                        <div className="flex items-center justify-center py-5 mb-4">
                          <div className="w-16 h-16 rounded-full bg-[#C94B1A] border-2 border-[#FAF7F2] shadow-lg flex items-center justify-center text-[#FAF7F2] font-editorial italic text-3xl">
                            ?
                          </div>
                        </div>
                        <h4 className="font-editorial text-[26px] leading-tight text-[#151624] mb-2">
                          Zero guessing.
                        </h4>
                        <p className="text-[13px] leading-relaxed text-[#4E4B5C]">
                          Refuses to invent an answer and routes the question quietly to your family inbox.
                        </p>
                      </div>
                      <div className="relative z-10 mt-5 pt-3 border-t border-[#151624]/12 font-code text-[9.5px] text-[#A83C12] flex items-center justify-between">
                        <span>Private voice reply link</span>
                        <span className="uppercase">One-time</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Continuous GSAP-driven Scroll Progress Line along bottom of pinned stage */}
        <div
          className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 w-full mt-8"
          aria-hidden="true"
        >
          <div className="h-[2px] w-full bg-[#151624]/12 rounded-full overflow-hidden">
            <div
              ref={progressBarRef}
              className="h-full w-full origin-left"
              style={{
                transform: isPinnedMode ? "scaleX(0)" : `scaleX(${(activeIdx + 1) / ACTS.length})`,
                background: "linear-gradient(90deg, #C94B1A 0%, #C9963B 100%)",
                transition: isPinnedMode ? "none" : "transform 400ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
