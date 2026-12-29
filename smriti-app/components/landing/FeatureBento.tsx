"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Headphones,
  Heart,
  Loader2,
  Mic,
  QrCode,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { launchDemoSandbox } from "@/lib/client/session";
import { RevealOnScroll } from "./RevealOnScroll";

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
  const { t } = useLanguage();
  const router = useRouter();
  const [voiceIdx, setVoiceIdx] = useState(0);
  const [largePreview, setLargePreview] = useState(false);
  const [openingPuri, setOpeningPuri] = useState(false);

  const openPuriTrip = async () => {
    if (openingPuri) return;
    setOpeningPuri(true);
    try {
      const famId = await launchDemoSandbox();
      const res = await fetch(`/api/memories?family_id=${encodeURIComponent(famId)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          trips?: Array<{ id: string; title: string }>;
        };
        const puri = data.trips?.find((tr) => tr.title.toLowerCase().includes("puri"));
        if (puri) {
          router.push(`/trips/${puri.id}`);
          return;
        }
      }
      router.push("/trips");
    } catch {
      router.push("/trips");
    } finally {
      setOpeningPuri(false);
    }
  };
  const VOICES = [
    { id: "dadu", name: "Dadu (Subir)", tag: t("tlDay3Title"), color: "#E6BF70", quote: t("fbDaduQuote") },
    { id: "ma", name: "Ma (Ananya)", tag: t("bentoMultiTitle"), color: "#E56A32", quote: t("fbMaQuote") },
    { id: "riya", name: "Riya", tag: t("fbMultiBadge"), color: "#34D399", quote: t("fbRiyaQuote") },
  ];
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
              {t("bentoEyebrow")}
            </p>
            <h2
              id="bento-heading"
              className="font-editorial text-4xl leading-[0.98] tracking-[-0.025em] sm:text-5xl lg:text-6xl"
            >
              {t("bentoHeading")}
            </h2>
          </div>
          <p className="max-w-sm text-[15px] leading-relaxed text-[#4E4B5C]">
            {t("fbSubhead")}
          </p>
        </RevealOnScroll>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* Card 1: Interactive 3 Voices, 1 Photo (7 cols) — clicking navigates directly to Puri Trip */}
          <RevealOnScroll className="md:col-span-7" delayMs={20}>
            <div
              role="link"
              tabIndex={0}
              onClick={openPuriTrip}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openPuriTrip();
                }
              }}
              aria-label="Open Puri Winter Trip album"
              className="flex h-full cursor-pointer flex-col justify-between rounded-[28px] bg-[#121324] p-7 text-[#FAF7F2] shadow-[0_28px_70px_-28px_rgba(12,13,24,0.6)] ring-1 ring-white/10 transition hover:ring-[#E6BF70]/55 sm:p-8"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="font-code inline-flex items-center gap-1.5 rounded-full border border-[#E6BF70]/35 bg-[#E6BF70]/10 px-3 py-1 text-[10px] uppercase tracking-wider text-[#E6BF70]">
                    <Mic className="h-3 w-3" /> {t("fbMultiBadge")}
                  </span>
                  <span className="text-xs text-[#ABA8BA]">{t("fbMultiTrip")}</span>
                </div>

                <h3 className="font-editorial mt-5 text-3xl leading-tight sm:text-4xl">
                  {t("bentoMultiTitle")}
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
                        onClick={(e) => {
                          e.stopPropagation();
                          setVoiceIdx(i);
                        }}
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
                <span>{t("fbMultiFoot")}</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#E6BF70]">
                  {openingPuri ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  {openingPuri ? "Opening Puri Trip…" : t("fbExploreTrips")}
                </span>
              </div>
            </div>
          </RevealOnScroll>

          {/* Card 2: Printable A5 QR Postcard (5 cols) */}
          <RevealOnScroll className="md:col-span-5" delayMs={80}>
            <div className="archival-print flex h-full flex-col justify-between rounded-[28px] border border-[#151624]/12 p-7 sm:p-8">
              <div>
                <span className="font-code inline-flex items-center gap-1.5 rounded-full bg-[#FFF5ED] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#A83C12]">
                  <QrCode className="h-3 w-3" /> {t("fbQrBadge")}
                </span>
                <h3 className="font-editorial mt-4 text-3xl leading-tight">
                  {t("bentoQrTitle")}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#4E4B5C]">
                  {t("bentoQrBody")}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-[#151624]/12 bg-[#FAF7F2] p-4">
                <div className="space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#151624]">
                    {t("fbQrSingleLabel")}
                  </div>
                  <div className="text-[11px] text-[#4E4B5C]">
                    {t("fbQrSingleSub")}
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
                  {t("bentoListenTitle")}
                </h3>
                <div className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-[#FF7A2F] py-4 text-sm font-extrabold text-[#0E1126]">
                  <Volume2 className="h-5 w-5" />
                  <span>{t("fbListenAskBtn")}</span>
                </div>
              </div>
              <Link
                href="/listen"
                className="mt-5 inline-flex text-xs font-semibold text-[#F5C451] hover:underline"
              >
                {t("fbOpenListen")}
              </Link>
            </div>
          </RevealOnScroll>

          {/* Card 4: 1 Gentle Follow-Up Question (4 cols) */}
          <RevealOnScroll className="md:col-span-4" delayMs={140}>
            <div className="flex h-full flex-col justify-between rounded-[28px] border border-[#E6BF70] bg-[#FFFBF0] p-7 text-[#151624]">
              <div>
                <span className="font-code inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8A6200]">
                  <Sparkles className="h-3.5 w-3.5" /> {t("fbBlankMicBadge")}
                </span>
                <h3 className="font-editorial mt-3 text-2xl leading-snug sm:text-3xl">
                  &ldquo;{t("fbFollowUpSample")}&rdquo;
                </h3>
                <p className="mt-3 text-xs leading-relaxed text-[#4E4B5C]">
                  {t("fbFollowUpSub")}
                </p>
              </div>
              <Link
                href="/add"
                className="mt-5 inline-flex text-xs font-semibold text-[#A83C12] hover:underline"
              >
                {t("fbTryStudio")}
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
                    <div className="text-sm font-bold">{t("bentoDignityTitle")}</div>
                    <p className="text-xs leading-relaxed text-[#4E4B5C]">
                      {t("bentoDignityBody")}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 border-t border-[#151624]/8 pt-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold">{t("bentoSecurityTitle")}</div>
                    <p className="text-xs leading-relaxed text-[#4E4B5C]">
                      {t("bentoSecurityBody")}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-5 flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{t("fbZeroBadge")}</span>
              </div>
            </div>
          </RevealOnScroll>
        </div>
      </div>
    </section>
  );
}
