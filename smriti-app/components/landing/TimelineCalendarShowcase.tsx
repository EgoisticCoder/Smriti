"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Cake, CalendarDays, Compass, Mic, PhoneCall, Star } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

const TIMELINE_EVENTS = [
  {
    id: "dec-18",
    date: "DEC 18, 2023",
    title: "Puri Winter Trip · Howrah Express",
    speakers: "Dadu · Ma · Riya",
    voices: 3,
    kind: "trip" as const,
    snippet: "Ginger chai in clay cups near the station bookstall at midnight.",
  },
  {
    id: "oct-21",
    date: "OCT 21, 2018",
    title: "Durga Puja Evening Lamps",
    speakers: "Ma (Bengali)",
    voices: 2,
    kind: "memory" as const,
    snippet: "When the veranda lights came on and dhak drums carried across the lane.",
  },
  {
    id: "dec-24",
    date: "DEC 24 · EVERY YEAR",
    title: "Dadu (Subir) — In Loving Memory",
    speakers: "Remembrance mode",
    voices: 1,
    kind: "remembrance" as const,
    snippet: "No call prompts. Listen to his favorite train story instead.",
  },
];

const CALENDAR_DAYS = [
  { d: 1 }, { d: 2 }, { d: 3 }, { d: 4 }, { d: 5 }, { d: 6 }, { d: 7 },
  { d: 8 }, { d: 9 }, { d: 10 }, { d: 11 }, { d: 12 }, { d: 13 }, { d: 14 },
  { d: 15 }, { d: 16 }, { d: 17 },
  { d: 18, kind: "trip" as const, title: "Puri Trip", note: "3 voices on Howrah Express photo" },
  { d: 19, kind: "trip" as const, title: "Puri Beach", note: "Morning walk recording" },
  { d: 20 }, { d: 21 },
  { d: 22, kind: "birthday" as const, title: "Ma's Birthday", note: "Ask about her favorite song from 1998" },
  { d: 23 },
  { d: 24, kind: "remembrance" as const, title: "Dadu (Subir)", note: "In Loving Memory · listen to his train story" },
  { d: 25 }, { d: 26 }, { d: 27 }, { d: 28 }, { d: 29 }, { d: 30 }, { d: 31 },
];

export function TimelineCalendarShowcase() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<"timeline" | "calendar">("calendar");
  const [selectedDay, setSelectedDay] = useState(18);

  const activeDay =
    CALENDAR_DAYS.find((item) => item.d === selectedDay) ?? CALENDAR_DAYS[17]!;

  return (
    <section
      id="timeline"
      aria-labelledby="timeline-heading"
      className="relative w-full border-t border-[#151624]/10 bg-[#FCF9F3] py-20 text-[#151624] sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-14">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="font-code mb-3 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#A83C12]">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("tlEyebrow")}</span>
            </p>
            <h2
              id="timeline-heading"
              className="font-editorial text-4xl leading-[0.98] tracking-[-0.025em] sm:text-5xl lg:text-6xl"
            >
              {t("tlHeading")}
            </h2>
            <p className="mt-4 max-w-xl text-[15.5px] leading-relaxed text-[#4E4B5C]">
              {t("tlBody")}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Preview view"
            className="inline-flex w-fit rounded-full border border-[#151624]/12 bg-[#F2ECE3] p-1"
          >
            {(["calendar", "timeline"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={tab === mode}
                onClick={() => setTab(mode)}
                className={`relative cursor-pointer rounded-full px-5 py-2 text-xs font-semibold transition ${
                  tab === mode ? "text-[#FAF7F2]" : "text-[#4E4B5C] hover:text-[#151624]"
                }`}
              >
                {tab === mode ? (
                  <motion.span
                    layoutId="tl-tab-pill"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#151624]"
                  />
                ) : null}
                <span className="relative z-10">
                  {mode === "calendar" ? t("tlTabCalendar") : t("tlTabTimeline")}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10">
          <AnimatePresence mode="wait">
            {tab === "calendar" ? (
              <motion.div
                key="calendar"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="grid gap-6 lg:grid-cols-12"
              >
                {/* Living Month Grid */}
                <div className="rounded-[28px] border border-[#151624]/12 bg-white p-5 shadow-[0_24px_56px_-34px_rgba(21,22,36,0.28)] sm:p-7 lg:col-span-8">
                  <div className="mb-5 flex items-center justify-between">
                    <div>
                      <span className="font-code text-[10px] uppercase tracking-[0.14em] text-[#A83C12]">
                        Interactive preview
                      </span>
                      <h3 className="font-editorial text-3xl leading-none">December</h3>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px] text-[#4E4B5C]">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#C94B1A]" /> Trip
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Birthday
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3 fill-[#F5C451] text-[#C88E1A]" /> Memory
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold uppercase tracking-wider text-[#7A7788] sm:gap-2">
                    {["S", "M", "T", "W", "T", "F", "S"].map((w, i) => (
                      <div key={i} className="pb-1">
                        {w}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                    {CALENDAR_DAYS.map((item) => {
                      const isSelected = selectedDay === item.d;
                      const dotColor =
                        item.kind === "trip"
                          ? "bg-[#C94B1A]"
                          : item.kind === "birthday"
                            ? "bg-emerald-600"
                            : item.kind === "remembrance"
                              ? "bg-[#E6BF70]"
                              : "";
                      return (
                        <motion.button
                          key={item.d}
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => setSelectedDay(item.d)}
                          className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-2xl border text-xs font-semibold transition sm:text-sm ${
                            isSelected
                              ? "border-[#151624] bg-[#151624] text-white shadow-md"
                              : item.kind
                                ? "border-[#C94B1A]/25 bg-[#FFF7F0] text-[#151624] hover:border-[#C94B1A]"
                                : "border-[#151624]/8 bg-[#FAF7F2] text-[#4E4B5C] hover:bg-white"
                          }`}
                        >
                          <span>{item.d}</span>
                          {dotColor ? (
                            <span
                              className={`mt-1 h-1.5 w-1.5 rounded-full ${dotColor}`}
                              aria-hidden="true"
                            />
                          ) : null}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Day Spotlight */}
                <div className="flex flex-col justify-between rounded-[28px] bg-gradient-to-br from-[#1B1E4B] to-[#121436] p-6 text-[#FAF7F2] shadow-[0_28px_60px_-28px_rgba(12,14,36,0.58)] sm:p-7 lg:col-span-4">
                  <div>
                    <div className="font-code text-[10px] uppercase tracking-[0.16em] text-[#E6BF70]">
                      Dec {activeDay.d}
                    </div>
                    <div className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
                      {activeDay.kind === "birthday" ? (
                        <Cake className="h-6 w-6 text-[#34D399]" />
                      ) : activeDay.kind === "remembrance" ? (
                        <Star className="h-6 w-6 fill-[#F5C451] text-[#F5C451]" />
                      ) : (
                        <Compass className="h-6 w-6 text-[#FF7A2F]" />
                      )}
                    </div>
                    <h3 className="font-editorial mt-4 text-3xl leading-tight">
                      {activeDay.title || "Quiet archive day"}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#D0CBE0]">
                      {activeDay.kind === "birthday"
                        ? t("tlBirthdayNote")
                        : activeDay.kind === "remembrance"
                          ? t("tlRemembranceNote")
                          : activeDay.note || "Tap Dec 18, 19, 22, or 24 to preview trip stories, birthdays, and remembrance days."}
                    </p>
                  </div>

                  <div className="mt-6 space-y-2 border-t border-white/12 pt-5">
                    {activeDay.kind === "birthday" ? (
                      <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3.5 py-2 text-xs font-semibold text-emerald-200">
                        <PhoneCall className="h-3.5 w-3.5" />
                        <span>Gentle call reminder ready</span>
                      </div>
                    ) : null}
                    <Link
                      href="/calendar"
                      className="flex w-full items-center justify-center rounded-full bg-[#FF7A2F] py-3 text-xs font-bold text-[#0E1126] transition hover:bg-[#FF9254]"
                    >
                      Open {t("navCalendar")} →
                    </Link>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="timeline"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="relative space-y-4 border-l-2 border-[#C94B1A]/30 pl-6 sm:pl-8"
              >
                {TIMELINE_EVENTS.map((ev) => (
                  <div
                    key={ev.id}
                    className="relative rounded-[24px] border border-[#151624]/12 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-6"
                  >
                    <span
                      className={`absolute -left-[33px] top-6 h-4 w-4 rounded-full border-4 border-[#FCF9F3] sm:-left-[41px] ${
                        ev.kind === "remembrance" ? "bg-[#E6BF70]" : "bg-[#C94B1A]"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-code text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#A83C12]">
                        {ev.date}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] px-3 py-1 text-[11px] font-semibold text-[#4E4B5C]">
                        <Mic className="h-3 w-3 text-[#C94B1A]" />
                        {ev.voices} {ev.voices === 1 ? "voice" : "voices"} · {ev.speakers}
                      </span>
                    </div>
                    <h3 className="font-editorial mt-2 text-2xl sm:text-3xl">{ev.title}</h3>
                    <p className="mt-1.5 text-sm text-[#4E4B5C]">{ev.snippet}</p>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
