"use client";

import React from "react";
import { PlayCircle } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { RevealOnScroll } from "./RevealOnScroll";

export function DemoVideoSection() {
  const { t } = useLanguage();
  const chapters = [
    { time: "0:00", title: t("vidCh1Title"), desc: t("vidCh1Desc") },
    { time: "0:16", title: t("vidCh2Title"), desc: t("vidCh2Desc") },
    { time: "0:32", title: t("vidCh3Title"), desc: t("vidCh3Desc") },
    { time: "0:50", title: t("vidCh4Title"), desc: t("vidCh4Desc") },
    { time: "1:07", title: t("vidCh5Title"), desc: t("vidCh5Desc") },
    { time: "1:27", title: t("vidCh6Title"), desc: t("vidCh6Desc") },
  ];

  return (
    <section
      id="demo-video"
      aria-labelledby="demo-video-heading"
      className="relative w-full border-t border-[#151624]/10 bg-[#FAF7F2] py-20 text-[#151624] sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-6 sm:px-10 lg:px-14">
        <RevealOnScroll className="mx-auto mb-10 max-w-3xl text-center">
          <p className="font-code mb-3 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#A83C12]">
            <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("videoEyebrow")}</span>
          </p>
          <h2
            id="demo-video-heading"
            className="font-editorial text-4xl leading-[1.02] tracking-[-0.02em] sm:text-5xl lg:text-6xl"
          >
            {t("videoHeading")}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-[15.5px] leading-relaxed text-[#4E4B5C]">
            {t("videoCaption")}
          </p>
        </RevealOnScroll>

        <RevealOnScroll delayMs={80}>
          <figure className="overflow-hidden rounded-[24px] border border-[#151624]/14 bg-[#121324] shadow-[0_32px_80px_-28px_rgba(18,19,36,0.5)]">
            <div className="relative aspect-video w-full bg-[#0C0D1A]">
              <video
                controls
                playsInline
                preload="metadata"
                poster="/videos/smriti-demo-poster.jpg"
                className="h-full w-full object-cover"
              >
                <source src="/videos/smriti-demo.mp4" type="video/mp4" />
                Your browser does not support embedded video playback.
              </video>
            </div>
            <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-5 py-3.5 text-xs text-[#D0CBE0]">
              <span>
                <strong className="text-[#FAF7F2]">Smriti (স্মৃতি)</strong> — {t("vidFigCaption")}
              </span>
              <span className="font-code text-[10px] uppercase tracking-wider text-[#E6BF70]">
                {t("vidNoAutoplay")}
              </span>
            </figcaption>
          </figure>
        </RevealOnScroll>

        {/* Simple chapter index */}
        <RevealOnScroll delayMs={130}>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {chapters.map((ch) => (
              <div
                key={ch.time}
                className="rounded-2xl border border-[#151624]/10 bg-white px-4 py-3"
              >
                <div className="flex items-center gap-2">
                  <span className="font-code rounded-full bg-[#FFF5ED] px-2 py-0.5 text-[10px] font-bold text-[#A83C12]">
                    {ch.time}
                  </span>
                  <span className="text-sm font-semibold text-[#151624]">{ch.title}</span>
                </div>
                <p className="mt-1 text-xs text-[#4E4B5C]">{ch.desc}</p>
              </div>
            ))}
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
}
