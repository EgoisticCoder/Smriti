"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import {
  ArrowRight,
  BrainCircuit,
  Download,
  Eye,
  Headphones,
  HeartHandshake,
  Languages,
  Loader2,
  Mic,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import { launchDemoSandbox } from "@/lib/client/session";
import { BrandMark } from "./BrandMark";
import { FloatingNav } from "./FloatingNav";
import { MemoryBoxHero } from "./MemoryBoxHero";
import { SmoothScroll } from "./SmoothScroll";
import { WalkthroughSticky } from "./WalkthroughSticky";

const SARVAM_BENTO = [
  {
    name: "Dictate v2",
    role: "Speech-to-Text + Cleanup",
    desc: "Turns natural Indian English, Bengali, Hindi, and Hinglish into clean stories with degraded-mode inspection.",
    icon: Mic,
    span: "md:col-span-2",
  },
  {
    name: "Sarvam 105B",
    role: "Grounded Oral Historian",
    desc: "Extracts timestamped moments, trip titles, multi-speaker weaves, and strict Zod-validated answers.",
    icon: BrainCircuit,
    span: "md:col-span-1",
  },
  {
    name: "Gemma 4 31B",
    role: "Neutral Scene Captions",
    desc: "Describes light, setting, and objects — strictly forbidden from guessing human names or relationships.",
    icon: Eye,
    span: "md:col-span-1",
  },
  {
    name: "Mayura v1",
    role: "Warm Family Translation",
    desc: "Sentence-chunked (≤900 chars) colloquial translation across languages while keeping raw audio intact.",
    icon: Languages,
    span: "md:col-span-1",
  },
  {
    name: "Bulbul v4-Flash",
    role: "Cached Private Voice Cues",
    desc: "Synthesizes calm 1-line cues and translated summaries cached privately per family with full deletion cascade.",
    icon: Volume2,
    span: "md:col-span-1",
  },
  {
    name: "Sarvam Prism",
    role: "Opt-In Grounding Gate",
    desc: "Optional /v2/systemone probability check verifying drafted answers against cited transcripts (3.5s timeout).",
    icon: ShieldCheck,
    span: "md:col-span-3",
  },
] as const;

export function LandingClient() {
  const router = useRouter();
  const [sandboxBusy, setSandboxBusy] = useState(false);
  const [sandboxError, setSandboxError] = useState<string | null>(null);

  // Subtle mouse-parallax depth on hero Memory Box (reduced-motion CSS neutralizes transforms)
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springX = useSpring(mouseX, { stiffness: 120, damping: 24 });
  const springY = useSpring(mouseY, { stiffness: 120, damping: 24 });
  const rotateY = useTransform(springX, [-0.5, 0.5], [-4, 4]);
  const rotateX = useTransform(springY, [-0.5, 0.5], [3, -3]);

  const handleTrySandbox = async () => {
    setSandboxError(null);
    setSandboxBusy(true);
    try {
      await launchDemoSandbox();
      router.push("/listen?demo=1");
    } catch (err) {
      setSandboxError(
        err instanceof Error ? err.message : "Could not launch demo sandbox."
      );
    } finally {
      setSandboxBusy(false);
    }
  };

  return (
    <SmoothScroll>
      <div className="min-h-screen bg-[#FAF7F2] text-[#171A3D]">
        <FloatingNav tone="hero" />

        {/* DRAMATIC TWILIGHT INDIGO HERO */}
        <section
          className="film-grain relative overflow-hidden bg-gradient-to-b from-[#1B1E4B] via-[#161942] to-[#121436] pb-24 pt-32 text-[#FAF7F2] sm:pt-36 lg:pb-32"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
            mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
          }}
        >
          {/* Ambient warm glow accents */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-1/4 h-[420px] w-[420px] rounded-full bg-[#F26E22]/18 blur-[120px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 h-[340px] w-[340px] rounded-full bg-[#F5C451]/10 blur-[110px]"
          />

          <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-pixel-badge inline-flex items-center gap-1.5 rounded-full border border-[#F5C451]/40 bg-[#F5C451]/10 px-3 py-1 text-[10px] text-[#F5C451]">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  RESOLUTION 06 · CALL FAMILY MORE
                </span>
                <span className="font-bn rounded-full border border-white/15 bg-white/5 px-3 py-0.5 text-sm text-[#FAF7F2]/90">
                  স্মৃতি
                </span>
              </div>

              <h1 className="font-editorial mt-6 text-5xl font-semibold leading-[0.98] text-white sm:text-6xl lg:text-[68px]">
                Speak once.
                <br />
                <span className="text-[#F5C451]">Hear them</span> forever.
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-[#FAF7F2]/80 sm:text-lg">
                A voice-first living family memory archive, multi-perspective oral
                history, and relationship-aware calendar built for Indian families.
                Original voices always play first — zero voice cloning, full privacy,
                and an ultra-calm Listen Mode for elders.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={handleTrySandbox}
                  disabled={sandboxBusy}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[#F26E22] px-6 py-3 text-sm font-semibold text-white shadow-[0_14px_34px_-10px_rgba(242,110,34,0.85)] transition hover:-translate-y-0.5 hover:bg-[#FF8238] disabled:opacity-65"
                >
                  {sandboxBusy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Preparing sandbox…</span>
                    </>
                  ) : (
                    <>
                      <Headphones className="h-4 w-4" aria-hidden="true" />
                      <span>Try Demo Sandbox</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>

                <Link
                  href="/open"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-white/25 bg-white/5 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/15"
                >
                  <span>Open My Family</span>
                </Link>
              </div>

              {sandboxError ? (
                <p
                  role="alert"
                  className="mt-4 rounded-2xl border border-[#FF9966]/40 bg-[#F26E22]/15 px-4 py-3 text-xs text-[#FFE5D6]"
                >
                  {sandboxError}
                </p>
              ) : null}

              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#FAF7F2]/65">
                <span>48h isolated judge sandbox</span>
                <span>•</span>
                <span>EN / বাংলা / हिन्दी</span>
                <span>•</span>
                <span>Direct browser upload + EXIF stripped</span>
              </div>
            </motion.div>

            <motion.div
              style={{ rotateX, rotateY, transformPerspective: 1000 }}
              initial={{ opacity: 0, y: 26, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.75, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <MemoryBoxHero />
            </motion.div>
          </div>
        </section>

        {/* STICKY 3-STEP WALKTHROUGH */}
        <WalkthroughSticky />

        {/* SARVAM AI STACK BENTO GRID */}
        <section className="border-y border-[#171A3D]/10 bg-[#F2ECE3]/65 py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="font-pixel-badge inline-flex rounded-full border border-[#171A3D]/15 bg-white px-3 py-1 text-[10px] text-[#171A3D]">
                  SARVAM YEAR-END HACKATHON
                </span>
                <h2 className="font-editorial mt-4 text-4xl font-semibold text-[#171A3D]">
                  Every model given one honest job.
                </h2>
              </div>
              <p className="max-w-md text-sm text-[#525878]">
                Built around Sarvam&apos;s Indic voice stack with real API ceilings respected: 30s Dictate cap, 900-char Mayura chunks, private Bulbul MP3 cache, and strict DB grounding.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {SARVAM_BENTO.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.name}
                    className={`archival-card rounded-3xl p-6 ${card.span}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#171A3D] text-[#F5C451]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="text-[11px] font-medium uppercase tracking-wider text-[#F26E22]">
                        {card.role}
                      </span>
                    </div>
                    <h3 className="font-editorial mt-4 text-2xl font-semibold text-[#171A3D]">
                      {card.name}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#525878]">
                      {card.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* PRIVACY, ACCESSIBILITY & PORTABILITY */}
        <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-3">
            <div className="archival-card rounded-3xl p-7">
              <ShieldCheck className="h-7 w-7 text-[#F26E22]" aria-hidden="true" />
              <h3 className="font-editorial mt-4 text-2xl font-semibold">
                Hardened Family Privacy
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#525878]">
                GPS/EXIF bytes are stripped locally before upload. Private Supabase Storage buckets serve short-lived signed URLs only after server role verification. Zero client access to invite hashes or reply tokens.
              </p>
            </div>
            <div className="archival-card rounded-3xl p-7">
              <HeartHandshake className="h-7 w-7 text-[#F26E22]" aria-hidden="true" />
              <h3 className="font-editorial mt-4 text-2xl font-semibold">
                Built for Elders &amp; Low Vision
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#525878]">
                <code className="rounded bg-[#F2ECE3] px-1.5 py-0.5 text-xs">/listen</code> drops parallax, blur, grain, and pixel fonts completely — high-contrast buttons, Spacebar + hold/tap modes, synthesized earcons, and deceased-aware remembrance mode.
              </p>
            </div>
            <div className="archival-card rounded-3xl p-7">
              <Download className="h-7 w-7 text-[#F26E22]" aria-hidden="true" />
              <h3 className="font-editorial mt-4 text-2xl font-semibold">
                Zero Lock-In Archive
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#525878]">
                Deleted photos rest safely in 30-day Trash. Deleting a story purges every cached TTS MP3 linked via join table. Co-Admins can export all photos, raw voice files, transcripts, and metadata as a ZIP anytime.
              </p>
            </div>
          </div>

          <div className="mt-16 flex flex-col items-start justify-between gap-6 rounded-[32px] bg-[#1B1E4B] p-8 text-[#FAF7F2] sm:flex-row sm:items-center sm:p-12">
            <div>
              <h2 className="font-editorial text-3xl font-semibold sm:text-4xl">
                Ready to hear a story from home?
              </h2>
              <p className="mt-2 max-w-lg text-sm text-[#FAF7F2]/75">
                Start an isolated 48-hour sandbox with Dadu, Ma, a multi-perspective Puri trip, and jump-in railway station recall — or create your family&apos;s private archive.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/open"
                className="inline-flex min-h-[48px] items-center rounded-full bg-[#F26E22] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#FF8238]"
              >
                Open My Family
              </Link>
              <Link
                href="/calendar"
                className="inline-flex min-h-[48px] items-center rounded-full border border-white/25 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                View Calendar
              </Link>
            </div>
          </div>
        </section>

        <footer className="border-t border-[#171A3D]/10 bg-[#FAF7F2] py-10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#525878] sm:px-6">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-6 w-6" variant="dark" />
              <span className="font-editorial text-sm font-semibold text-[#171A3D]">
                Smriti
              </span>
              <span className="font-bn text-xs">স্মৃতি</span>
              <span>· Speak once. Hear them forever.</span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/open" className="hover:text-[#171A3D]">Onboarding</Link>
              <Link href="/listen" className="hover:text-[#171A3D]">Listen Mode</Link>
              <Link href="/calendar" className="hover:text-[#171A3D]">Calendar</Link>
              <Link href="/trips" className="hover:text-[#171A3D]">Trips</Link>
              <Link href="/settings" className="hover:text-[#171A3D]">Settings</Link>
            </div>
          </div>
        </footer>
      </div>
    </SmoothScroll>
  );
}
