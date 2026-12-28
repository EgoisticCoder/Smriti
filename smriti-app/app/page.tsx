import React from "react";
import Link from "next/link";
import { Accessibility } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { HeroArchiveStage } from "@/components/landing/HeroArchiveStage";
import { CraftIndex } from "@/components/landing/CraftIndex";
import { DemoVideoSection } from "@/components/landing/DemoVideoSection";
import { EditorialWalkthrough } from "@/components/landing/EditorialWalkthrough";
import { FeatureBento } from "@/components/landing/FeatureBento";
import { TimelineCalendarShowcase } from "@/components/landing/TimelineCalendarShowcase";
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

function TrustEmblem({ kind }: { kind: "voice" | "lock" | "vision" }) {
  if (kind === "voice") return <EmblemVoice />;
  if (kind === "lock") return <EmblemLock />;
  return <EmblemVision />;
}

export default function HomePage() {
  return (
    <div className="landing-root relative flex min-h-screen flex-col bg-[#F4EFE6] text-[#151624]">
      {/* 1. Liquid-Glass Floating Navbar — ONLY ONE global language switcher */}
      <header className="pointer-events-none fixed inset-x-0 top-3 z-40 px-3 sm:top-5 sm:px-6">
        <nav
          aria-label="Primary navigation"
          className="liquid-glass pointer-events-auto mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-full px-3.5 sm:h-[62px] sm:px-5"
        >
          <Link
            href="/"
            className="group inline-flex shrink-0 items-center gap-2.5"
            aria-label="Smriti home"
          >
            <BrandMark className="h-8 w-8 sm:h-9 sm:w-9" variant="dark" />
            <span className="inline-flex items-baseline gap-2">
              <span className="font-editorial text-[26px] leading-none tracking-[-0.02em] text-[#151624] transition-colors group-hover:text-[#C94B1A] sm:text-[29px]">
                smriti
              </span>
              <span lang="bn" className="font-bangla hidden text-[13px] text-[#4E4B5C] sm:inline">
                স্মৃতি
              </span>
            </span>
          </Link>

          <div className="hidden items-center gap-5 text-[13px] font-medium text-[#4E4B5C] lg:flex">
            <a href="#walkthrough" className="transition-colors hover:text-[#151624]">
              <LandingText k="navHowItWorks" fallback="How it works" />
            </a>
            <a href="#timeline" className="transition-colors hover:text-[#151624]">
              <LandingText k="navTimeline" fallback="Timeline" />
            </a>
            <a href="#modes" className="transition-colors hover:text-[#151624]">
              <LandingText k="navTwoViews" fallback="Three views" />
            </a>
            <a href="#demo-video" className="transition-colors hover:text-[#151624]">
              <LandingText k="navDemoVideo" fallback="Demo video" />
            </a>
            <a href="#privacy" className="transition-colors hover:text-[#151624]">
              <LandingText k="navPrivacy" fallback="Privacy" />
            </a>
            <Link
              href="/dashboard"
              className="font-semibold text-[#151624] transition-colors hover:text-[#C94B1A]"
            >
              <LandingText k="navDashboard" fallback="Dashboard" />
            </Link>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <SiteLangSwitcher tone="editorial" />
            <Link
              href="/senior"
              aria-label="Open Senior Mode"
              title="Senior Mode"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#151624]/15 bg-white text-[#151624] transition hover:border-[#C94B1A] hover:text-[#C94B1A]"
            >
              <Accessibility className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center rounded-full border border-[#151624]/18 bg-white/90 px-3 py-1.5 text-[11px] font-semibold text-[#151624] lg:hidden"
            >
              <LandingText k="navDashboard" fallback="Dashboard" />
            </Link>
            <SandboxTrigger className="hidden shrink-0 cursor-pointer items-center gap-2 rounded-full bg-[#151624] px-4 py-2 text-[12px] font-semibold text-[#FAF7F2] transition-colors hover:bg-[#C94B1A] sm:inline-flex">
              <span
                className="breathe-dot inline-block h-1.5 w-1.5 rounded-full bg-[#E56A32]"
                aria-hidden="true"
              />
              <LandingText k="navTryDemo" fallback="Try Demo" />
            </SandboxTrigger>
          </div>
        </nav>
      </header>

      <ScrollProgressRail />

      <main className="flex-1">
        {/* 2. Monumental Opening Hero — Smooth 60fps Ivory Editorial */}
        <section
          aria-labelledby="hero-heading"
          className="hero-landing hero-ivory-wash relative flex min-h-[100svh] w-full items-center overflow-hidden pb-12 pt-24 sm:pb-16 sm:pt-28"
        >
          <span
            aria-hidden="true"
            lang="bn"
            className="font-bangla pointer-events-none absolute -bottom-14 -left-4 select-none text-[10rem] leading-none text-[#151624]/[0.025] sm:left-6 sm:text-[17rem]"
          >
            স্মৃতি
          </span>

          <div className="relative z-10 mx-auto w-full max-w-7xl px-5 sm:px-10 lg:px-14">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10 xl:gap-14">
              <div className="space-y-7 lg:col-span-6 xl:space-y-8">
                <div className="hero-rise space-y-5" style={{ animationDelay: "40ms" }}>
                  <div className="inline-flex items-center gap-3">
                    <img
                      src="/brand/smriti-mark.png"
                      alt="Smriti family tree logo"
                      className="h-9 w-9 rounded-full bg-[#F8F5EF] object-cover ring-1 ring-[#151624]/12 shadow-sm"
                    />
                    <p className="font-code text-[11px] uppercase tracking-[0.18em] text-[#A83C12]">
                      <LandingText k="heroEyebrow" fallback="Call Family More · Voice Archive" />
                    </p>
                  </div>

                  <h1
                    id="hero-heading"
                    className="font-editorial text-[clamp(3rem,6.5vw,5.8rem)] leading-[0.94] tracking-[-0.04em] text-[#151624]"
                  >
                    <LandingText
                      k="heroHeadline"
                      fallback="Memories should never fade with sight."
                    />
                  </h1>

                  <p className="font-editorial pt-1 text-2xl italic text-[#C94B1A] sm:text-3xl">
                    <LandingText k="heroTagline" fallback="Speak once. Hear them forever." />
                  </p>
                </div>

                <p
                  className="hero-rise max-w-[490px] text-[15px] leading-[1.75] text-[#4E4B5C] sm:text-[17px]"
                  style={{ animationDelay: "120ms" }}
                >
                  <LandingText
                    k="heroBody"
                    fallback="A voice-first family memory album built with Sarvam AI. Relatives preserve stories in thirty seconds; elders ask about old days by voice and hear real recordings back."
                  />
                </p>

                <div className="hero-rise pt-1" style={{ animationDelay: "200ms" }}>
                  <HeroActions />
                </div>

                <div
                  className="hero-rise mt-2 grid max-w-lg grid-cols-3 gap-4 border-t border-[#151624]/14 pt-5 sm:gap-6"
                  style={{ animationDelay: "260ms" }}
                  role="group"
                  aria-label="Key specifications"
                >
                  <div>
                    <div className="font-editorial text-3xl leading-none text-[#151624] sm:text-4xl">
                      30<span className="italic text-[#C94B1A]">s</span>
                    </div>
                    <div className="font-code mt-1.5 text-[9.5px] uppercase tracking-[0.14em] text-[#4E4B5C]">
                      <LandingText k="statClip" fallback="Max voice clip" />
                    </div>
                  </div>
                  <div>
                    <div className="font-editorial text-3xl leading-none text-[#151624] sm:text-4xl">
                      11
                    </div>
                    <div className="font-code mt-1.5 text-[9.5px] uppercase tracking-[0.14em] text-[#4E4B5C]">
                      <LandingText k="statLangs" fallback="Indian languages" />
                    </div>
                  </div>
                  <div>
                    <div className="font-editorial text-3xl leading-none text-[#151624] sm:text-4xl">
                      0
                    </div>
                    <div className="font-code mt-1.5 text-[9.5px] uppercase tracking-[0.14em] text-[#4E4B5C]">
                      <LandingText k="statGuessing" fallback="Made-up answers" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="hero-rise lg:col-span-6" style={{ animationDelay: "180ms" }}>
                <HeroArchiveStage />
              </div>
            </div>
          </div>
        </section>

        {/* 3. Nocturnal Poetic Interlude */}
        <section
          aria-label="Core philosophy"
          className="night-velvet relative w-full overflow-hidden py-24 text-[#F4EFE6] sm:py-28"
        >
          <div className="mx-auto max-w-5xl space-y-6 px-6 text-center sm:px-10">
            <RevealOnScroll>
              <p className="font-code mb-6 text-[10.5px] uppercase tracking-[0.2em] text-[#E6BF70]">
                <LandingText
                  k="interludeEyebrow"
                  fallback="Original voices first · No voice cloning"
                />
              </p>
              <blockquote className="font-editorial text-[clamp(2.2rem,5vw,4.3rem)] leading-[1.06] tracking-[-0.02em] text-[#F4EFE6]">
                &ldquo;
                <LandingText
                  k="interludeQuote"
                  fallback="A voice holds things a photograph forgets."
                />
                &rdquo;
              </blockquote>
              <p className="mt-6 text-[14px] tracking-wide text-[#ABA8BA]">
                <span lang="bn" className="font-bangla mr-2 text-lg text-[#E6BF70]">
                  স্মৃতি
                </span>
                — <em><LandingText k="interludeSanskrit" fallback="that which is remembered" /></em>
              </p>
            </RevealOnScroll>
          </div>
        </section>

        {/* 4. Interactive 3-Step Chapter Theater (Zero scroll lock!) */}
        <EditorialWalkthrough />

        {/* 4.15. Interactive Story Timeline & Living Family Calendar */}
        <TimelineCalendarShowcase />

        {/* 4.25. Interactive Feature Bento Showcase */}
        <FeatureBento />

        {/* 4.5. Three Calm Views for Every Generation */}
        <section
          id="modes"
          aria-labelledby="modes-heading"
          className="relative w-full border-t border-[#151624]/10 bg-[#EFE8DA] py-20 text-[#151624] sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-14">
            <RevealOnScroll className="mb-12 max-w-3xl">
              <p className="font-code mb-3 text-[11px] uppercase tracking-[0.18em] text-[#A83C12]">
                <LandingText k="modesEyebrow" fallback="Built for the whole family" />
              </p>
              <h2
                id="modes-heading"
                className="font-editorial text-4xl leading-[1.0] tracking-[-0.02em] sm:text-5xl lg:text-6xl"
              >
                <LandingText k="modesHeading" fallback="Three calm views. One living album." />
              </h2>
            </RevealOnScroll>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <RevealOnScroll delayMs={30}>
                <div className="archival-print flex h-full flex-col justify-between rounded-[24px] border border-[#151624]/12 p-7">
                  <div>
                    <span className="inline-block rounded-full bg-[#151624] px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#E6BF70]">
                      <LandingText k="modeAdminBadge" fallback="Admins & Family" />
                    </span>
                    <h3 className="font-editorial mt-4 text-3xl">
                      <LandingText k="dashboardCardTitle" fallback="Family Dashboard & Studio" />
                    </h3>
                    <p className="mt-3 text-[14.5px] leading-relaxed text-[#4E4B5C]">
                      <LandingText
                        k="dashboardCardBody"
                        fallback="See everyone in your group, rename your family or members, approve join requests, answer questions, merge similar photos, and combine voices."
                      />
                    </p>
                  </div>
                  <Link
                    href="/dashboard"
                    className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-[#151624] px-6 py-3 text-sm font-semibold text-[#FAF7F2] transition-colors hover:bg-[#C94B1A]"
                  >
                    <LandingText k="dashboardBtn" fallback="Open Family Dashboard" /> →
                  </Link>
                </div>
              </RevealOnScroll>

              <RevealOnScroll delayMs={80}>
                <div className="flex h-full flex-col justify-between rounded-[24px] border border-[#E6BF70]/35 bg-[#121324] p-7 text-[#FAF7F2] shadow-[0_24px_60px_-24px_rgba(18,19,36,0.5)]">
                  <div>
                    <span className="inline-block rounded-full bg-[#FF7A2F] px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#0E1126]">
                      <LandingText k="modeVoiceBadge" fallback="Voice Q&A" />
                    </span>
                    <h3 className="font-editorial mt-4 text-3xl">
                      <LandingText k="listenCardTitle" fallback="Easy Listen Mode" />
                    </h3>
                    <p className="mt-3 text-[14.5px] leading-relaxed text-[#D0CBE0]">
                      <LandingText
                        k="listenCardBody"
                        fallback="Oversized high-contrast buttons and instant jump-in recall across eleven Indian languages."
                      />
                    </p>
                  </div>
                  <Link
                    href="/listen"
                    className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-[#FF7A2F] px-6 py-3 text-sm font-semibold text-[#0E1126] transition-colors hover:bg-[#FF9254]"
                  >
                    <LandingText k="listenBtn" fallback="Open Easy Listen" /> →
                  </Link>
                </div>
              </RevealOnScroll>

              <RevealOnScroll delayMs={130}>
                <div className="flex h-full flex-col justify-between rounded-[24px] border border-[#3D6657]/25 bg-[#F4F7F2] p-7 text-[#182840]">
                  <div>
                    <span className="inline-block rounded-full bg-[#244237] px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#D4E1CB]">
                      <LandingText k="modeZeroNavBadge" fallback="Zero Navigation" />
                    </span>
                    <h3 className="font-editorial mt-4 text-3xl">
                      <LandingText k="seniorCardTitle" fallback="Senior Mode" />
                    </h3>
                    <p className="mt-3 text-[14.5px] leading-relaxed text-[#46574F]">
                      <LandingText
                        k="seniorCardBody"
                        fallback="Zero menus and zero clutter. Just speak, listen to today's memory, or call your family helper."
                      />
                    </p>
                  </div>
                  <Link
                    href="/senior"
                    className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-[#244237] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#193028]"
                  >
                    <LandingText k="seniorBtn" fallback="Open Senior Mode" /> →
                  </Link>
                </div>
              </RevealOnScroll>
            </div>
          </div>
        </section>

        {/* 5. Nocturnal Craft Index — Sarvam Stack */}
        <CraftIndex />

        {/* 5.25. Embedded Remotion Demo Video */}
        <DemoVideoSection />

        {/* 5.5. Installable App */}
        <div id="install">
          <LandingInstallSection />
        </div>

        {/* 6. Trust & Dignity Ledger */}
        <section
          id="privacy"
          aria-labelledby="privacy-heading"
          className="relative w-full bg-[#F4EFE6] py-24 text-[#151624] sm:py-28"
        >
          <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-14">
            <RevealOnScroll className="mb-16 max-w-3xl">
              <p className="font-code mb-4 text-[11px] uppercase tracking-[0.18em] text-[#A83C12]">
                <LandingText k="trustEyebrow" fallback="Trust and dignity" />
              </p>
              <h2
                id="privacy-heading"
                className="font-editorial text-5xl leading-[1.0] tracking-[-0.02em] text-[#151624] sm:text-6xl"
              >
                <LandingText
                  k="trustHeading"
                  fallback="Designed like a family heirloom, not a chatbot."
                />
              </h2>
            </RevealOnScroll>

            <div className="grid grid-cols-1 gap-12 md:grid-cols-3 lg:gap-14">
              {[
                { roman: "I.", titleKey: "trust1Title" as const, bodyKey: "trust1Body" as const, kind: "voice" as const },
                { roman: "II.", titleKey: "trust2Title" as const, bodyKey: "trust2Body" as const, kind: "lock" as const },
                { roman: "III.", titleKey: "trust3Title" as const, bodyKey: "trust3Body" as const, kind: "vision" as const },
              ].map((item, i) => (
                <RevealOnScroll key={item.roman} delayMs={i * 70}>
                  <article className="flex h-full flex-col justify-between border-t border-[#151624]/18 pt-8">
                    <div>
                      <div className="mb-8 flex items-center justify-between">
                        <TrustEmblem kind={item.kind} />
                        <span className="font-editorial text-3xl italic text-[#151624]/30">
                          {item.roman}
                        </span>
                      </div>
                      <h3 className="font-editorial mb-3 text-3xl text-[#151624]">
                        <LandingText k={item.titleKey} fallback={item.roman} />
                      </h3>
                      <p className="text-[15.5px] leading-relaxed text-[#4E4B5C]">
                        <LandingText k={item.bodyKey} fallback="" />
                      </p>
                    </div>
                  </article>
                </RevealOnScroll>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Dramatic Closing Invitation */}
        <section
          aria-labelledby="final-cta-heading"
          className="night-velvet relative w-full overflow-hidden py-28 text-[#F4EFE6] sm:py-32"
        >
          <RevealOnScroll className="relative z-10 mx-auto max-w-4xl space-y-7 px-6 text-center sm:px-10">
            <img
              src="/brand/smriti-mark.png"
              alt="Smriti"
              className="mx-auto h-16 w-16 rounded-full bg-[#F8F5EF] object-cover ring-2 ring-[#E6BF70]/60 shadow-xl"
            />
            <p className="font-code text-[11px] uppercase tracking-[0.2em] text-[#E6BF70]">
              <LandingText k="finalEyebrow" fallback="Ready to listen" />
            </p>
            <h2
              id="final-cta-heading"
              className="font-editorial text-[clamp(2.8rem,6.5vw,5.6rem)] leading-[0.98] tracking-[-0.025em] text-[#F4EFE6]"
            >
              <LandingText k="finalHeading" fallback="Keep one story alive tonight." />
            </h2>
            <p className="mx-auto max-w-lg text-[16px] leading-relaxed text-[#ABA8BA]">
              <LandingText
                k="finalBody"
                fallback="Step into the isolated demo family and hear how Smriti keeps real voices safe."
              />
            </p>
            <div className="flex flex-wrap justify-center gap-4 pt-2">
              <SandboxTrigger className="cta-pill inline-flex cursor-pointer items-center gap-3 rounded-full bg-[#C94B1A] px-9 py-4 text-[15px] font-medium text-[#FAF7F2] hover:bg-[#E56A32]">
                <LandingText k="ctaSandbox" fallback="Try Demo Sandbox" />
                <span aria-hidden="true">→</span>
              </SandboxTrigger>
              <Link
                href="/open"
                className="inline-flex items-center gap-2 rounded-full border border-[#F4EFE6]/30 px-7 py-4 text-[15px] font-medium text-[#F4EFE6] transition-colors hover:border-[#F4EFE6]"
              >
                <LandingText k="ctaOpenFamily" fallback="Open My Family" />
              </Link>
            </div>
          </RevealOnScroll>
        </section>
      </main>

      {/* Architectural 1-Row Footer */}
      <footer className="w-full border-t border-[#F4EFE6]/10 bg-[#0C0D1A] py-9 text-[#ABA8BA]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-[13px] sm:flex-row sm:px-10 lg:px-14">
          <div className="flex items-center gap-3">
            <BrandMark className="h-7 w-7" variant="light" />
            <p>
              <span className="font-editorial mr-1.5 text-lg text-[#F4EFE6]">smriti</span>
              <span lang="bn" className="font-bangla mr-2 text-[#E6BF70]">
                (স্মৃতি)
              </span>
              · Call Family More
            </p>
          </div>
          <div className="font-code flex flex-wrap items-center justify-center gap-4 text-[10.5px] uppercase tracking-[0.14em]">
            <a
              href="/pitch-deck.html"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-[#E6BF70]/50 bg-[#E6BF70]/10 px-3.5 py-1.5 text-[#E6BF70] transition-colors hover:bg-[#E6BF70] hover:text-[#121324]"
            >
              <LandingText k="footerPitchDeck" fallback="Pitch Deck" />
            </a>
            <a href="#demo-video" className="transition-colors hover:text-[#F4EFE6]">
              <LandingText k="navDemoVideo" fallback="Demo video" />
            </a>
            <Link href="/dashboard" className="transition-colors hover:text-[#F4EFE6]">
              <LandingText k="navDashboard" fallback="Dashboard" />
            </Link>
            <Link href="/calendar" className="transition-colors hover:text-[#F4EFE6]">
              <LandingText k="navCalendar" fallback="Calendar" />
            </Link>
            <Link href="/listen" className="transition-colors hover:text-[#F4EFE6]">
              <LandingText k="navListen" fallback="Listen" />
            </Link>
            <Link href="/senior" className="transition-colors hover:text-[#F4EFE6]">
              <LandingText k="navSeniorMode" fallback="Senior Mode" />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
