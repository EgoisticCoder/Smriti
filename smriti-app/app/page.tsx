import React from "react";
import Link from "next/link";
import { AnalogMemoryDeck } from "@/components/landing/AnalogMemoryDeck";
import { CraftIndex } from "@/components/landing/CraftIndex";
import { DemoVideoSection } from "@/components/landing/DemoVideoSection";
import { EditorialWalkthrough } from "@/components/landing/EditorialWalkthrough";
import { FeatureBento } from "@/components/landing/FeatureBento";
import {
  EmblemLock,
  EmblemVision,
  EmblemVoice,
} from "@/components/landing/FineArtArtwork";
import { HeroActions } from "@/components/landing/HeroActions";
import { LandingInstallSection } from "@/components/landing/LandingInstallSection";
import { LandingText } from "@/components/landing/LandingText";
import {
  RevealOnScroll,
  ScrollProgressRail,
} from "@/components/landing/RevealOnScroll";
import { SandboxTrigger } from "@/components/landing/SandboxTrigger";
import { SiteLangSwitcher } from "@/components/SiteLangSwitcher";

const TRUST_ITEMS = [
  {
    roman: "I.",
    title: "Real Voices First",
    body: "When a relative uploads a recording in your language, you always hear their real voice first. If AI translates a summary or speaks a demo sample, we label it clearly.",
    kind: "voice" as const,
  },
  {
    roman: "II.",
    title: "Private & Family-Only",
    body: "Every family space is completely separate. Hidden photo location data is removed on your phone before upload, links expire automatically, and you can download everything anytime.",
    kind: "lock" as const,
  },
  {
    roman: "III.",
    title: "Built for Low Vision",
    body: "Easy Listen Mode swaps small menus for huge, high-contrast buttons, spoken status updates, one-tap or Spacebar talking, and gentle audio chimes before playback.",
    kind: "vision" as const,
  },
];

function TrustEmblem({ kind }: { kind: "voice" | "lock" | "vision" }) {
  if (kind === "voice") return <EmblemVoice />;
  if (kind === "lock") return <EmblemLock />;
  return <EmblemVision />;
}

export default function HomePage() {
  return (
    <div className="landing-root relative min-h-screen flex flex-col bg-[#F4EFE6] text-[#151624]">
      <div className="paper-grain" aria-hidden="true" />

      {/* 1. Minimalist Floating Header */}
      <header className="sticky top-0 z-40 w-full bg-[#F4EFE6]/86 backdrop-blur-md border-b border-[#151624]/10">
        <nav
          aria-label="Primary navigation"
          className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 h-16 flex items-center justify-between gap-4"
        >
          <Link
            href="/"
            className="inline-flex items-baseline gap-2.5 group shrink-0"
            aria-label="Smriti home"
          >
            <span className="font-editorial text-[29px] leading-none tracking-[-0.02em] text-[#151624] group-hover:text-[#C94B1A] transition-colors">
              smriti
            </span>
            <span lang="bn" className="font-bangla text-[14px] text-[#4E4B5C]">
              স্মৃতি
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-6 text-[13.5px] font-medium text-[#4E4B5C]">
            <a href="#walkthrough" className="hover:text-[#151624] transition-colors">
              <LandingText k="navHowItWorks" fallback="How it works" />
            </a>
            <a href="#modes" className="hover:text-[#151624] transition-colors">
              <LandingText k="navTwoViews" fallback="Two views" />
            </a>
            <a href="#demo-video" className="hover:text-[#151624] transition-colors">
              <LandingText k="navDemoVideo" fallback="Demo video" />
            </a>
            <a href="#install" className="hover:text-[#151624] transition-colors">
              <LandingText k="navInstall" fallback="Install app" />
            </a>
            <a href="#privacy" className="hover:text-[#151624] transition-colors">
              <LandingText k="navPrivacy" fallback="Privacy" />
            </a>
            <Link href="/dashboard" className="font-semibold text-[#151624] hover:text-[#C94B1A] transition-colors">
              <LandingText k="navDashboard" fallback="Dashboard" />
            </Link>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <SiteLangSwitcher tone="editorial" />
            <Link
              href="/dashboard"
              className="md:hidden inline-flex items-center rounded-full border border-[#151624]/20 px-3 py-1.5 text-[12px] font-semibold text-[#151624]"
            >
              <LandingText k="navDashboard" fallback="Dashboard" />
            </Link>
            <SandboxTrigger
              className="hidden sm:inline-flex items-center gap-2 rounded-full bg-[#151624] hover:bg-[#C94B1A] px-4 py-1.5 text-[12px] font-medium text-[#FAF7F2] transition-colors shrink-0 cursor-pointer"
            >
              <span
                className="breathe-dot inline-block w-1.5 h-1.5 rounded-full bg-[#E56A32]"
                aria-hidden="true"
              />
              <LandingText k="navTryDemo" fallback="Try Demo" />
            </SandboxTrigger>
          </div>
        </nav>
      </header>

      <ScrollProgressRail />

      <main className="flex-1">
        {/* 2. Monumental Opening Hero — Warm Archival Ivory */}
        <section
          aria-labelledby="hero-heading"
          className="hero-ivory-wash relative w-full min-h-[calc(100svh-4rem)] flex items-center py-14 sm:py-20 lg:py-24 overflow-hidden"
        >
          <span
            aria-hidden="true"
            lang="bn"
            className="pointer-events-none select-none font-bangla absolute -bottom-10 -left-4 sm:left-6 text-[11rem] sm:text-[18rem] lg:text-[22rem] leading-none text-[#151624]/[0.028]"
          >
            স্মৃতি
          </span>

          <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 w-full">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-8">
                <div className="hero-rise space-y-5" style={{ animationDelay: "40ms" }}>
                  <p className="font-code text-[11px] tracking-[0.18em] text-[#A83C12] uppercase inline-flex items-center gap-3">
                    <span className="inline-block w-6 h-px bg-[#C94B1A]" aria-hidden="true" />
                    <LandingText k="heroEyebrow" fallback="Call Family More · Voice Archive" />
                  </p>

                  <h1
                    id="hero-heading"
                    className="font-editorial text-[clamp(3.35rem,7.8vw,6.8rem)] leading-[0.93] tracking-[-0.03em] text-[#151624]"
                  >
                    <LandingText k="heroLine1" fallback="Memories shouldn't" />
                    <br />
                    <LandingText k="heroLine2" fallback="fade with" />{" "}
                    <LandingText
                      k="heroLine2Accent"
                      fallback="sight."
                      className="italic text-[#C94B1A]"
                    />
                  </h1>

                  <p className="font-editorial italic text-2xl sm:text-3xl text-[#4E4B5C] pt-1">
                    <LandingText k="heroTagline" fallback="Speak once. Hear them forever." />
                  </p>
                </div>

                <p
                  className="hero-rise text-[16px] sm:text-[17.5px] leading-[1.65] text-[#4E4B5C] max-w-[520px]"
                  style={{ animationDelay: "150ms" }}
                >
                  <LandingText
                    k="heroBody"
                    fallback="A voice-first family memory album built with Sarvam AI. Relatives preserve stories in thirty seconds; elders ask about half-remembered days by voice and hear the real recording back."
                  />
                </p>

                <div className="hero-rise pt-1" style={{ animationDelay: "250ms" }}>
                  <HeroActions />
                </div>

                <div
                  className="hero-rise pt-6 border-t border-[#151624]/14 grid grid-cols-3 gap-6 max-w-lg"
                  style={{ animationDelay: "340ms" }}
                  role="group"
                  aria-label="Key specifications"
                >
                  <div>
                    <div className="font-editorial text-3xl sm:text-4xl leading-none text-[#151624]">
                      30<span className="italic text-[#C94B1A]">s</span>
                    </div>
                    <div className="font-code text-[9.5px] tracking-[0.14em] text-[#4E4B5C] uppercase mt-1.5">
                      Max voice clip
                    </div>
                  </div>
                  <div>
                    <div className="font-editorial text-3xl sm:text-4xl leading-none text-[#151624]">
                      11
                    </div>
                    <div className="font-code text-[9.5px] tracking-[0.14em] text-[#4E4B5C] uppercase mt-1.5">
                      Indian languages
                    </div>
                  </div>
                  <div>
                    <div className="font-editorial text-3xl sm:text-4xl leading-none text-[#151624]">
                      0
                    </div>
                    <div className="font-code text-[9.5px] tracking-[0.14em] text-[#4E4B5C] uppercase mt-1.5">
                      Made-up answers
                    </div>
                  </div>
                </div>
              </div>

              <div className="hero-rise lg:col-span-5" style={{ animationDelay: "220ms" }}>
                <AnalogMemoryDeck />
              </div>
            </div>
          </div>
        </section>

        {/* 3. Nocturnal Poetic Interlude */}
        <section
          aria-label="Core philosophy"
          className="relative w-full py-24 sm:py-32 night-velvet text-[#F4EFE6] overflow-hidden"
        >
          <div className="max-w-5xl mx-auto px-6 sm:px-10 text-center space-y-6">
            <RevealOnScroll>
              <p className="font-code text-[10.5px] tracking-[0.2em] text-[#E6BF70] uppercase mb-6">
                Original Voices First · Zero Cloning
              </p>
              <blockquote className="font-editorial text-[clamp(2.35rem,5.2vw,4.5rem)] leading-[1.06] tracking-[-0.02em] text-[#F4EFE6]">
                &ldquo;A voice holds things{" "}
                <span className="italic text-[#E56A32]">a photograph forgets.</span>&rdquo;
              </blockquote>
              <p className="mt-6 text-[14px] text-[#ABA8BA] tracking-wide">
                <span lang="bn" className="font-bangla text-[#E6BF70] text-lg mr-2">
                  স্মৃতি
                </span>
                — Sans. <em>that which is remembered</em>
              </p>
            </RevealOnScroll>
          </div>

          <div className="relative w-full overflow-hidden mt-14 h-16 opacity-65" aria-hidden="true">
            <div className="wave-glide flex w-[200%] h-full">
              {[0, 1].map((dup) => (
                <svg
                  key={dup}
                  viewBox="0 0 1200 64"
                  preserveAspectRatio="none"
                  className="w-1/2 h-full shrink-0"
                  fill="none"
                >
                  <path
                    d="M0 32 Q 75 6 150 32 T 300 32 T 450 32 T 600 32 T 750 32 T 900 32 T 1050 32 T 1200 32"
                    stroke="#E56A32"
                    strokeWidth="1.2"
                    opacity="0.7"
                  />
                  <path
                    d="M0 32 Q 100 56 200 32 T 400 32 T 600 32 T 800 32 T 1000 32 T 1200 32"
                    stroke="#E6BF70"
                    strokeWidth="0.9"
                    opacity="0.5"
                  />
                  <path
                    d="M0 32 Q 50 18 100 32 T 200 32 T 300 32 T 400 32 T 500 32 T 600 32 T 700 32 T 800 32 T 900 32 T 1000 32 T 1100 32 T 1200 32"
                    stroke="#F4EFE6"
                    strokeWidth="0.6"
                    opacity="0.28"
                  />
                </svg>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Pinned 3D GSAP Walkthrough */}
        <EditorialWalkthrough />

        {/* 4.25. Interactive Feature Bento Showcase */}
        <FeatureBento />

        {/* 4.5. Two Views Designed for Every Generation */}
        <section
          id="modes"
          aria-labelledby="modes-heading"
          className="relative w-full py-20 sm:py-24 bg-[#EFE8DA] text-[#151624] border-t border-[#151624]/10"
        >
          <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14">
            <RevealOnScroll className="max-w-3xl mb-12">
              <p className="font-code text-[11px] tracking-[0.18em] text-[#A83C12] uppercase mb-3">
                Built for the whole family
              </p>
              <h2
                id="modes-heading"
                className="font-editorial text-4xl sm:text-5xl lg:text-6xl leading-[1.0] tracking-[-0.02em]"
              >
                Two calm views.{" "}
                <span className="italic text-[#C94B1A]">One living album.</span>
              </h2>
            </RevealOnScroll>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <RevealOnScroll delayMs={40}>
                <div className="archival-print h-full rounded-[24px] border border-[#151624]/12 p-7 sm:p-9 flex flex-col justify-between">
                  <div>
                    <span className="inline-block rounded-full bg-[#151624] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#E6BF70]">
                      For Admins &amp; Contributors
                    </span>
                    <h3 className="font-editorial mt-4 text-3xl sm:text-4xl">
                      Family Dashboard &amp; Studio
                    </h3>
                    <p className="mt-3 text-[15px] leading-relaxed text-[#4E4B5C]">
                      One simple hub where you see everyone in the family, approve join requests, answer raised questions, add a help phone number, merge similar photos, combine two people&apos;s stories on one picture, and manage the birthday calendar.
                    </p>
                  </div>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center gap-2 rounded-full bg-[#151624] hover:bg-[#C94B1A] px-6 py-3 text-sm font-semibold text-[#FAF7F2] transition-colors"
                    >
                      Open Family Dashboard →
                    </Link>
                    <Link
                      href="/calendar"
                      className="inline-flex items-center gap-2 rounded-full border border-[#151624]/20 px-5 py-3 text-sm font-semibold hover:border-[#C94B1A] transition-colors"
                    >
                      See Calendar
                    </Link>
                  </div>
                </div>
              </RevealOnScroll>

              <RevealOnScroll delayMs={120}>
                <div className="h-full rounded-[24px] bg-[#121324] text-[#FAF7F2] border border-[#E6BF70]/30 p-7 sm:p-9 flex flex-col justify-between shadow-[0_24px_60px_-24px_rgba(18,19,36,0.5)]">
                  <div>
                    <span className="inline-block rounded-full bg-[#FF7A2F] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#0E1126]">
                      For Elders &amp; Low Vision
                    </span>
                    <h3 className="font-editorial mt-4 text-3xl sm:text-4xl">
                      Easy Listen Mode
                    </h3>
                    <p className="mt-3 text-[15px] leading-relaxed text-[#D0CBE0]">
                      One giant microphone button, high-contrast colors, and all 11 Indian languages. Ask about a trip or recipe and hear just the part you asked for — plus a one-tap button to call a living relative or ask the family admin for help.
                    </p>
                  </div>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      href="/listen"
                      className="inline-flex items-center gap-2 rounded-full bg-[#FF7A2F] hover:bg-[#E56A32] px-6 py-3 text-sm font-semibold text-[#0E1126] transition-colors"
                    >
                      Try Easy Listen Mode →
                    </Link>
                    <Link
                      href="/open"
                      className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-semibold text-white hover:border-white transition-colors"
                    >
                      Voice-Guided Setup
                    </Link>
                  </div>
                </div>
              </RevealOnScroll>
            </div>
          </div>
        </section>

        {/* 5. Nocturnal Craft Index — Sarvam Stack */}
        <CraftIndex />

        {/* 5.25. Embedded Remotion Demo & Product Showcase Video */}
        <DemoVideoSection />

        {/* 5.5. Installable App & Gentle Notifications */}
        <div id="install">
          <LandingInstallSection />
        </div>

        {/* 6. Dignity & Privacy Ledger */}
        <section
          id="privacy"
          aria-labelledby="privacy-heading"
          className="relative w-full py-24 sm:py-32 bg-[#F4EFE6] text-[#151624]"
        >
          <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14">
            <RevealOnScroll className="max-w-3xl mb-16">
              <p className="font-code text-[11px] tracking-[0.18em] text-[#A83C12] uppercase mb-4">
                Trust &amp; Dignity
              </p>
              <h2
                id="privacy-heading"
                className="font-editorial text-5xl sm:text-6xl leading-[1.0] tracking-[-0.02em] text-[#151624]"
              >
                Designed like a family heirloom,{" "}
                <span className="italic text-[#A83C12]">not a chatbot.</span>
              </h2>
            </RevealOnScroll>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-14">
              {TRUST_ITEMS.map((item, i) => (
                <RevealOnScroll key={item.roman} delayMs={i * 90}>
                  <article className="pt-8 border-t border-[#151624]/18 flex flex-col justify-between h-full">
                    <div>
                      <div className="flex items-center justify-between mb-8">
                        <TrustEmblem kind={item.kind} />
                        <span className="font-editorial italic text-3xl text-[#151624]/30">
                          {item.roman}
                        </span>
                      </div>
                      <h3 className="font-editorial text-3xl text-[#151624] mb-3">
                        {item.title}
                      </h3>
                      <p className="text-[15.5px] leading-relaxed text-[#4E4B5C]">
                        {item.body}
                      </p>
                    </div>
                  </article>
                </RevealOnScroll>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Dramatic Nocturnal Closing Invitation */}
        <section
          aria-labelledby="final-cta-heading"
          className="relative w-full py-28 sm:py-36 night-velvet text-[#F4EFE6] overflow-hidden"
        >
          <span
            aria-hidden="true"
            lang="bn"
            className="pointer-events-none select-none font-bangla absolute left-1/2 -translate-x-1/2 -bottom-8 text-[12rem] sm:text-[20rem] leading-none text-[#F4EFE6]/[0.028]"
          >
            স্মৃতি
          </span>

          <RevealOnScroll className="relative z-10 max-w-4xl mx-auto px-6 sm:px-10 text-center space-y-8">
            <p className="font-code text-[11px] tracking-[0.2em] text-[#E6BF70] uppercase">
              Ready to listen
            </p>
            <h2
              id="final-cta-heading"
              className="font-editorial text-[clamp(3.1rem,7vw,6.2rem)] leading-[0.96] tracking-[-0.025em] text-[#F4EFE6]"
            >
              Keep one story alive{" "}
              <span className="italic text-[#E56A32]">tonight.</span>
            </h2>
            <p className="text-[16px] sm:text-[17px] text-[#ABA8BA] max-w-lg mx-auto leading-relaxed">
              Step into the isolated demo sandbox and experience how Smriti puts real family voices first.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-4">
              <SandboxTrigger className="cta-pill inline-flex items-center gap-3 rounded-full bg-[#C94B1A] hover:bg-[#E56A32] px-9 py-4 text-[15px] font-medium text-[#FAF7F2] cursor-pointer">
                <span>Try Demo Sandbox</span>
                <span aria-hidden="true">→</span>
              </SandboxTrigger>
              <Link
                href="/open"
                className="inline-flex items-center gap-2 rounded-full border border-[#F4EFE6]/30 hover:border-[#F4EFE6] px-7 py-4 text-[15px] font-medium text-[#F4EFE6] transition-colors"
              >
                Open My Family
              </Link>
            </div>
          </RevealOnScroll>
        </section>
      </main>

      {/* Architectural 1-Row Footer */}
      <footer className="w-full bg-[#0C0D1A] border-t border-[#F4EFE6]/10 py-9 text-[#ABA8BA]">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px]">
          <p className="text-center sm:text-left">
            <span className="font-editorial text-lg text-[#F4EFE6] mr-1.5">smriti</span>
            <span lang="bn" className="font-bangla text-[#E6BF70] mr-2">(স্মৃতি)</span>
            · Call Family More · Sarvam Year-End Hackathon
          </p>
          <div className="flex flex-wrap items-center gap-5 font-code text-[10.5px] tracking-[0.14em] uppercase">
            <a
              href="/pitch-deck.html"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-[#E6BF70]/50 bg-[#E6BF70]/10 px-3.5 py-1.5 text-[#E6BF70] hover:bg-[#E6BF70] hover:text-[#121324] transition-colors"
            >
              <LandingText k="footerPitchDeck" fallback="Pitch Deck" />
            </a>
            <a href="#demo-video" className="hover:text-[#F4EFE6] transition-colors">
              Demo Video
            </a>
            <Link href="/dashboard" className="hover:text-[#F4EFE6] transition-colors">
              Dashboard
            </Link>
            <Link href="/open" className="hover:text-[#F4EFE6] transition-colors">
              Join / Setup
            </Link>
            <Link href="/calendar" className="hover:text-[#F4EFE6] transition-colors">
              Calendar
            </Link>
            <Link href="/trips" className="hover:text-[#F4EFE6] transition-colors">
              Trips
            </Link>
            <Link href="/listen" className="hover:text-[#F4EFE6] transition-colors">
              Easy Listen
            </Link>
            <Link href="/settings" className="hover:text-[#F4EFE6] transition-colors">
              Settings
            </Link>
          </div>
        </div>
      </footer>

      <SandboxTrigger
        ariaLabel="Try Smriti demo sandbox"
        className="cta-pill fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 rounded-full bg-[#151624] hover:bg-[#C94B1A] px-5 py-2.5 text-[13px] font-medium text-[#FAF7F2] border border-[#F4EFE6]/18 shadow-[0_12px_30px_-10px_rgba(18,19,36,0.55)] cursor-pointer"
      >
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#E56A32]" aria-hidden="true" />
        <span>Try demo</span>
      </SandboxTrigger>
    </div>
  );
}
