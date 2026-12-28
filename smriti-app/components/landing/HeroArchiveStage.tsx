"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, AudioLines, Pause, Play, Radio, Volume2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { ArtInboxPrint, ArtPujaPrint, ArtPuriPrint } from "./FineArtArtwork";

export function HeroArchiveStage() {
  const { t } = useLanguage();
  const moments = [
    { id: "puri", title: t("hsMoment1Title"), person: t("hsMoment1Person"), date: "DEC 18, 2023", lang: "EN", audio: "/audio/preview-puri.mp3", kind: "puri" },
    { id: "puja", title: t("hsMoment2Title"), person: t("hsMoment2Person"), date: "OCT 21, 2018", lang: "BN", audio: "/audio/preview-puja.mp3", kind: "puja" },
    { id: "inbox", title: t("hsMoment3Title"), person: t("hsMoment3Person"), date: "LIVE", lang: "HI", audio: "/audio/preview-inbox.mp3", kind: "inbox" },
  ] as const;
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const pointerRef = useRef<HTMLDivElement>(null);
  const moment = moments[active] ?? moments[0]!;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const ended = () => setPlaying(false);
    audio.addEventListener("ended", ended);
    return () => audio.removeEventListener("ended", ended);
  }, [active]);

  const chooseMoment = (index: number) => {
    audioRef.current?.pause();
    setPlaying(false);
    setActive(index);
  };

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      try {
        await audio.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    }
  };

  const moveStage = (event: React.PointerEvent<HTMLDivElement>) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    pointerRef.current?.style.setProperty("--stage-x", `${x * 4}deg`);
    pointerRef.current?.style.setProperty("--stage-y", `${y * -4}deg`);
  };

  const resetStage = () => {
    pointerRef.current?.style.setProperty("--stage-x", "0deg");
    pointerRef.current?.style.setProperty("--stage-y", "0deg");
  };

  return (
    <div className="hero-stage-wrap" onPointerMove={moveStage} onPointerLeave={resetStage}>
      <div className="hero-stage" ref={pointerRef}>
        <div className="hero-stage-top">
          <span className="inline-flex items-center gap-2 uppercase">
            <img
              src="/brand/smriti-mark.png"
              alt="Smriti"
              className="h-5 w-5 rounded-full bg-[#F8F5EF] object-cover ring-1 ring-white/25"
            />
            {t("heroStageBadge")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="hero-live-dot" />
            <span>{t("hsBadgeMeta")}</span>
          </span>
        </div>

        <div className="hero-stage-content">
          <div className="hero-stage-art">
            <div className="hero-art-caption">
              <span>{t("hsMemNo")}</span>
              <span>{moment.date}</span>
            </div>
            <div className="hero-artwork" key={moment.id}>
              {moment.kind === "puri" ? (
                <ArtPuriPrint className="h-full w-full object-cover" />
              ) : moment.kind === "puja" ? (
                <ArtPujaPrint className="h-full w-full object-cover" />
              ) : (
                <ArtInboxPrint className="h-full w-full object-cover" />
              )}
            </div>
            <div className="hero-art-title">
              <span>{moment.person}</span>
              <h2>{moment.title}</h2>
            </div>
            <span className="hero-art-index">
              0{active + 1}
              <i />
              03
            </span>
          </div>

          <div className="hero-stage-player">
            <button
              type="button"
              onClick={togglePlayback}
              aria-label={playing ? t("heroPauseLabel") : t("heroPlayLabel")}
              className="hero-play cursor-pointer"
            >
              {playing ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-3">
                <span className="hero-player-name">{t("heroTagline")}</span>
                <span className="hero-player-lang">
                  <Radio className="h-3 w-3" /> {moment.lang}
                </span>
              </div>
              <div className={`hero-wave ${playing ? "is-playing" : ""}`} aria-hidden="true">
                {[18, 31, 23, 44, 28, 50, 34, 57, 37, 48, 24, 40, 29, 53, 34, 44, 22, 37, 27, 47, 31, 55, 24, 40].map(
                  (height, i) => (
                    <i
                      key={i}
                      style={{ "--bar-height": `${height}%`, animationDelay: `${i * 35}ms` } as React.CSSProperties}
                    />
                  )
                )}
              </div>
            </div>
            <Volume2 className="h-4 w-4 text-white/50" />
          </div>
          <audio ref={audioRef} src={moment.audio} preload="none" />
        </div>

        <div className="hero-stage-footer">
          <span className="hero-stage-foot-label uppercase">{t("heroRecentlyLabel")}</span>
          <div className="hero-moment-list">
            {moments.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => chooseMoment(index)}
                aria-pressed={active === index}
                className={`hero-moment cursor-pointer ${active === index ? "is-active" : ""}`}
              >
                <span className="hero-moment-number">0{index + 1}</span>
                <span className="hero-moment-copy">
                  <strong>{item.title}</strong>
                  <small>{item.person}</small>
                </span>
                <ArrowUpRight className="hero-moment-arrow h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="hero-stage-float">
        <AudioLines className="h-4 w-4" />
        <span>{t("heroStageFloat")}</span>
      </div>
    </div>
  );
}
