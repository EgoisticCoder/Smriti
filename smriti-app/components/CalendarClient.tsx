"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Cake,
  ChevronLeft,
  ChevronRight,
  Compass,
  PhoneCall,
  Star,
  X,
} from "lucide-react";
import { fetchJsonWithCache } from "@/lib/client/cache";
import { fetchSessionInfo } from "@/lib/client/session";
import { EmptyFamilyState } from "./EmptyFamilyState";
import { FloatingNav } from "./FloatingNav";
import { SmoothScroll } from "./SmoothScroll";
import { DataLoading } from "./AppLoading";
import { useLanguage } from "./LanguageProvider";

interface CalendarEvent {
  id: string;
  day: number;
  type: "birthday" | "remembrance" | "trip" | "memory";
  title: string;
  subtitle: string | null;
  member_id?: string;
  trip_id?: string;
  can_call?: boolean;
  phone_number?: string | null;
  count?: number;
}

interface NudgeItem {
  id: string;
  nudge_type: string;
  title: string;
  body: string;
  can_call?: boolean;
  phone_number?: string | null;
}

export function CalendarClient() {
  const { t, lang } = useLanguage();
  const today = new Date();
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [year, setYear] = useState(today.getUTCFullYear());
  const [month, setMonth] = useState(today.getUTCMonth() + 1);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [nudges, setNudges] = useState<NudgeItem[]>([]);
  const [pendingDupes, setPendingDupes] = useState(0);
  const [loadedMonthKey, setLoadedMonthKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [noFamily, setNoFamily] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const activeMonthKey = `${year}-${month}`;

  const loadCalendar = useCallback(async (fid: string, y: number, m: number) => {
    const key = `${y}-${m}`;
    const calKey = `cal:${fid}:${y}:${m}`;
    const nudgeKey = `nudges:${fid}`;
    setLoading(true);
    try {
      const [calData, nData] = await Promise.all([
        fetchJsonWithCache<{
          events?: CalendarEvent[];
          pending_duplicates?: number;
        }>(calKey, `/api/calendar?family_id=${fid}&year=${y}&month=${m}`, (fresh) => {
          setEvents(fresh.events ?? []);
          setPendingDupes(fresh.pending_duplicates ?? 0);
          setLoadedMonthKey(key);
        }),
        fetchJsonWithCache<{ nudges?: NudgeItem[] }>(
          nudgeKey,
          `/api/nudges?family_id=${fid}`,
          (fresh) => setNudges(fresh.nudges ?? [])
        ),
      ]);
      setEvents(calData.events ?? []);
      setPendingDupes(calData.pending_duplicates ?? 0);
      setNudges(nData.nudges ?? []);
      setLoadedMonthKey(key);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessionInfo()
      .then((info) => {
        if (!info?.activeFamilyId) {
          setNoFamily(true);
          setLoading(false);
          return;
        }
        setFamilyId(info.activeFamilyId);
        void loadCalendar(info.activeFamilyId, year, month);
      })
      .catch(() => {
        setNoFamily(true);
        setLoading(false);
      });
  }, [loadCalendar, month, year]);

  const shiftMonth = (delta: number) => {
    let nextMonth = month + delta;
    let nextYear = year;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setYear(nextYear);
    setMonth(nextMonth);
    setEvents([]);
    setLoadedMonthKey(null);
    setLoading(true);
    setSelectedDay(null);
  };

  const dismissNudge = async (id: string) => {
    setNudges((prev) => prev.filter((n) => n.id !== id));
    await fetch(`/api/nudges/${encodeURIComponent(id)}/dismiss`, {
      method: "POST",
    }).catch(() => {});
  };

  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const dayEvents = selectedDay ? events.filter((e) => e.day === selectedDay) : events;
  const monthNames = Array.from({ length: 12 }, (_, index) =>
    new Intl.DateTimeFormat(lang, { month: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(2024, index, 1))
    )
  );
  const weekdayNames = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(
      new Date(Date.UTC(2023, 0, 1 + index))
    )
  );

  const eventTypeLabel = (type: CalendarEvent["type"]) => {
    if (type === "birthday") return t("calLegendBirthday");
    if (type === "remembrance") return t("calLegendRemembrance");
    if (type === "trip") return t("calLegendTrip");
    return t("calLegendMemories");
  };

  // Always show branded loader until the active month's real data resolves (fixes flash of empty calendar!)
  const showFullLoader = loading && loadedMonthKey !== activeMonthKey;

  return (
    <SmoothScroll>
      <div className="min-h-screen bg-[#FAF7F2] pb-28 text-[#171A3D] xl:pb-20">
        <FloatingNav tone="editorial" />
        <main className="mx-auto max-w-6xl px-4 pt-28 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="section-kicker">{t("calKicker")}</span>
              <h1 className="font-editorial mt-2 text-4xl font-semibold leading-[1.02] sm:text-6xl">
                {t("navCalendar")}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#525878] sm:text-base">
                {t("calSubtitle")}
              </p>
            </div>
            <div className="month-switcher flex items-center gap-2 rounded-full border border-[#171A3D]/10 bg-white/85 px-2 py-1.5 shadow-sm backdrop-blur">
              <button
                type="button"
                aria-label={t("calPrevMonth")}
                onClick={() => shiftMonth(-1)}
                className="cursor-pointer rounded-full p-2 hover:bg-[#F2ECE3]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[140px] text-center text-sm font-semibold tracking-tight">
                {monthNames[month - 1]} {year}
              </span>
              <button
                type="button"
                aria-label={t("calNextMonth")}
                onClick={() => shiftMonth(1)}
                className="cursor-pointer rounded-full p-2 hover:bg-[#F2ECE3]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {noFamily ? (
            <EmptyFamilyState />
          ) : showFullLoader ? (
            <DataLoading label={t("loadingCalendar")} />
          ) : (
            <>
              {loading && familyId ? (
                <div className="mt-6 flex items-center gap-2 text-xs font-medium text-[#6B6873]" role="status">
                  <span className="loading-orbit" aria-hidden="true" /> {t("calUpdating")}
                </div>
              ) : null}

              {pendingDupes > 0 ? (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F26E22]/35 bg-[#FFF5ED] px-5 py-4 text-sm">
                  <div className="flex items-center gap-2.5 font-medium text-[#9A3A06]">
                    <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>
                      {pendingDupes} {t("calDupAlert")}
                    </span>
                  </div>
                  <Link
                    href="/add?tab=duplicates"
                    className="rounded-full bg-[#F26E22] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#FF8238]"
                  >
                    {t("calReviewMerge")}
                  </Link>
                </div>
              ) : null}

              {nudges.length > 0 ? (
                <section className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {nudges.map((n) => {
                    const isRemembrance = n.nudge_type === "remembrance";
                    return (
                      <article
                        key={n.id}
                        className={`relative rounded-3xl border p-5 ${
                          isRemembrance
                            ? "border-[#F5C451]/60 bg-[#FFFBF0]"
                            : "border-[#171A3D]/12 bg-white shadow-sm"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => dismissNudge(n.id)}
                          aria-label={t("close")}
                          className="absolute right-3.5 top-3.5 cursor-pointer rounded-full p-1 text-[#525878] hover:bg-[#171A3D]/10"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#525878]">
                          {isRemembrance ? (
                            <>
                              <Star className="h-3.5 w-3.5 fill-[#F5C451] text-[#C88E1A]" aria-hidden="true" />
                              <span className="text-[#8A6200]">{t("calInLovingMemory")}</span>
                            </>
                          ) : n.nudge_type === "birthday" ? (
                            <>
                              <Cake className="h-3.5 w-3.5 text-[#F26E22]" aria-hidden="true" />
                              <span>{t("calUpcomingBirthday")}</span>
                            </>
                          ) : (
                            <span>{t("calGentleResurfacing")}</span>
                          )}
                        </div>
                        <h2 className="font-editorial mt-2 pr-5 text-lg font-semibold text-[#171A3D]">
                          {n.title}
                        </h2>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#525878]">
                          {n.body}
                        </p>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {isRemembrance ? (
                            <Link
                              href="/listen"
                              className="inline-flex items-center rounded-full bg-[#171A3D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#23275E]"
                            >
                              {t("calListenToMemory")}
                            </Link>
                          ) : n.can_call && n.phone_number ? (
                            <a
                              href={`tel:${n.phone_number}`}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#F26E22] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#FF8238]"
                            >
                              <PhoneCall className="h-3 w-3" aria-hidden="true" />
                              <span>{t("calCallNow")}</span>
                            </a>
                          ) : (
                            <Link
                              href="/trips"
                              className="inline-flex items-center rounded-full border border-[#171A3D]/15 px-3.5 py-1.5 text-xs font-semibold hover:bg-[#171A3D] hover:text-white"
                            >
                              {t("calOpenMemories")}
                            </Link>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </section>
              ) : null}

              <div
                className={`mt-8 grid gap-6 transition-opacity duration-300 lg:grid-cols-12 ${
                  loading ? "opacity-65" : "opacity-100"
                }`}
                aria-busy={loading}
              >
                <section className="calendar-panel archival-card overflow-hidden rounded-[28px] p-4 sm:p-6 lg:col-span-8">
                  <div className="grid grid-cols-7 gap-1 pb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[#525878]">
                    {weekdayNames.map((w) => (
                      <div key={w} className="py-1">
                        {w}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                    {cells.map((day, idx) => {
                      if (day === null) {
                        return <div key={`empty-${idx}`} className="min-h-[68px] sm:min-h-[82px]" />;
                      }
                      const list = events.filter((e) => e.day === day);
                      const isToday =
                        day === today.getUTCDate() &&
                        month === today.getUTCMonth() + 1 &&
                        year === today.getUTCFullYear();
                      const isSelected = selectedDay === day;

                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => setSelectedDay(isSelected ? null : day)}
                          className={`calendar-day flex min-h-[68px] cursor-pointer flex-col items-start rounded-2xl border p-2 text-left transition sm:min-h-[82px] ${
                            isSelected
                              ? "border-[#F26E22] bg-[#FFF5ED]"
                              : isToday
                                ? "border-[#171A3D]/40 bg-[#F2ECE3]/65"
                                : "border-[#171A3D]/8 bg-[#FAF7F2]/60 hover:bg-white"
                          }`}
                        >
                          <span
                            className={`text-xs font-semibold ${
                              isToday ? "text-[#F26E22]" : "text-[#171A3D]"
                            }`}
                          >
                            {day}
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {list.map((ev) => (
                              <span
                                key={ev.id}
                                title={ev.title}
                                className={`inline-flex h-2.5 w-2.5 rounded-full ${
                                  ev.type === "remembrance"
                                    ? "bg-[#F5C451]"
                                    : ev.type === "birthday"
                                      ? "bg-[#F26E22]"
                                      : ev.type === "trip"
                                        ? "bg-[#171A3D]"
                                        : "bg-emerald-600"
                                }`}
                              />
                            ))}
                          </div>
                          {list[0] ? (
                            <span className="mt-auto hidden w-full truncate text-[10px] text-[#525878] sm:block">
                              {list[0].title}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-4 border-t border-[#171A3D]/10 pt-3 text-[11px] text-[#525878]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#171A3D]" /> {t("calLegendTrip")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> {t("calLegendMemories")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#F26E22]" /> {t("calLegendBirthday")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#F5C451]" /> {t("calLegendRemembrance")}
                    </span>
                  </div>
                </section>

                <aside className="archival-card rounded-[28px] p-5 sm:p-6 lg:col-span-4">
                  <h2 className="font-editorial text-2xl font-semibold">
                    {selectedDay
                      ? `${monthNames[month - 1]} ${selectedDay}`
                      : `${t("calHighlights")} · ${monthNames[month - 1]}`}
                  </h2>
                  {dayEvents.length === 0 ? (
                    <p className="mt-3 text-sm text-[#525878]">{t("calEmpty")}</p>
                  ) : (
                    <ul className="mt-4 space-y-3">
                      {dayEvents.map((ev) => (
                        <li
                          key={ev.id}
                          className="rounded-2xl border border-[#171A3D]/10 bg-[#FAF7F2] p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-[#525878]">
                            <span>
                              {t("calDayLabel")} {ev.day} · {eventTypeLabel(ev.type)}
                            </span>
                            {ev.type === "remembrance" ? (
                              <Star className="h-3.5 w-3.5 fill-[#F5C451] text-[#C88E1A]" aria-hidden="true" />
                            ) : null}
                          </div>
                          <div className="mt-1 font-semibold text-[#171A3D]">{ev.title}</div>
                          {ev.subtitle ? (
                            <p className="mt-1 text-xs text-[#525878]">{ev.subtitle}</p>
                          ) : null}
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {ev.trip_id ? (
                              <Link
                                href={`/trips/${ev.trip_id}`}
                                className="inline-flex items-center gap-1 rounded-full bg-[#171A3D] px-3 py-1 text-[11px] font-semibold text-white"
                              >
                                <Compass className="h-3 w-3" aria-hidden="true" /> {t("calOpenTrip")}
                              </Link>
                            ) : null}
                            {ev.type === "birthday" && ev.can_call && ev.phone_number ? (
                              <a
                                href={`tel:${ev.phone_number}`}
                                className="inline-flex items-center gap-1 rounded-full bg-[#F26E22] px-3 py-1 text-[11px] font-semibold text-white"
                              >
                                <PhoneCall className="h-3 w-3" aria-hidden="true" /> {t("dashCall")}
                              </a>
                            ) : null}
                            {ev.type === "remembrance" ? (
                              <Link
                                href="/listen"
                                className="inline-flex items-center rounded-full bg-[#171A3D] px-3 py-1 text-[11px] font-semibold text-white"
                              >
                                {t("calListenRemembrance")}
                              </Link>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </aside>
              </div>
            </>
          )}
        </main>
      </div>
    </SmoothScroll>
  );
}
