"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellRing,
  Cake,
  CheckCheck,
  HelpCircle,
  PhoneCall,
  Star,
  UserPlus,
  X,
} from "lucide-react";
import { fetchSessionInfo, formatDateShort } from "@/lib/client/session";
import type { NotificationRow } from "@/lib/types";

interface SupportContact {
  name: string;
  phone: string;
}

export function NotificationBell({ tone = "editorial" }: { tone?: "hero" | "editorial" }) {
  const [open, setOpen] = useState(false);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [unread, setUnread] = useState(0);
  const [support, setSupport] = useState<SupportContact | null>(null);
  const [perm, setPerm] = useState<string>("default");
  const seenBrowserIds = useRef<Set<string>>(new Set());

  const loadNotifications = useCallback(async (fid: string, fireBrowserAlerts = false) => {
    try {
      const res = await fetch(`/api/notifications?family_id=${fid}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list = (data.notifications ?? []) as NotificationRow[];
      setItems(list);
      setUnread(data.unread_count ?? 0);
      setSupport(data.support_contact ?? null);

      // Fire native browser/PWA notifications for brand-new unread items!
      if (
        fireBrowserAlerts &&
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        for (const n of list) {
          if (!n.read_at && !seenBrowserIds.current.has(n.id)) {
            seenBrowserIds.current.add(n.id);
            try {
              if (navigator.serviceWorker?.controller) {
                navigator.serviceWorker.ready.then((reg) => {
                  reg.showNotification(n.title, {
                    body: n.body,
                    icon: "/icons/icon-192.png",
                    badge: "/icons/icon-192.png",
                    data: { url: n.action_url || "/dashboard" },
                  });
                });
              } else {
                new Notification(n.title, {
                  body: n.body,
                  icon: "/icons/icon-192.png",
                });
              }
            } catch {
              // ignore browser notification block
            }
          }
        }
      } else {
        list.forEach((n) => seenBrowserIds.current.add(n.id));
      }
    } catch {
      // silent background fail
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPerm(Notification.permission);
    }

    let timer: number | undefined;
    fetchSessionInfo()
      .then((info) => {
        if (!info?.activeFamilyId) return;
        setFamilyId(info.activeFamilyId);
        loadNotifications(info.activeFamilyId, false);
        // Periodic refresh every 45 seconds so new queries/joins appear right away
        timer = window.setInterval(() => {
          if (document.visibilityState === "visible") {
            loadNotifications(info.activeFamilyId!, true);
          }
        }, 45_000);
      })
      .catch(() => {});

    return () => {
      if (timer) window.clearInterval(timer);
    };
  }, [loadNotifications]);

  const markAllRead = async () => {
    if (!familyId) return;
    setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
    setUnread(0);
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ family_id: familyId, mark_all: true }),
    }).catch(() => {});
  };

  const enableAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const p = await Notification.requestPermission();
    setPerm(p);
    if (p === "granted" && familyId) {
      new Notification("Smriti reminders are on!", {
        body: "We'll alert you gently for birthdays, questions, and family updates.",
        icon: "/icons/icon-192.png",
      });
    }
  };

  const iconForKind = (kind: NotificationRow["kind"]) => {
    if (kind === "birthday") return <Cake className="h-4 w-4 text-[#C94B1A]" />;
    if (kind === "remembrance") return <Star className="h-4 w-4 fill-[#F5C451] text-[#C88E1A]" />;
    if (kind === "query_raised") return <HelpCircle className="h-4 w-4 text-[#C94B1A]" />;
    if (kind === "join_request") return <UserPlus className="h-4 w-4 text-emerald-700" />;
    if (kind === "support_info") return <PhoneCall className="h-4 w-4 text-[#171A3D]" />;
    return <BellRing className="h-4 w-4 text-[#C94B1A]" />;
  };

  const isHero = tone === "hero";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open && familyId) loadNotifications(familyId, false);
        }}
        aria-label={`Notifications (${unread} unread)`}
        className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
          isHero
            ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
            : "border-[#151624]/15 bg-white text-[#151624] hover:border-[#C94B1A]"
        }`}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C94B1A] px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="dialog-bloom fixed right-3 top-16 z-50 w-[calc(100vw-24px)] max-w-sm overflow-hidden rounded-3xl border border-[#151624]/15 bg-[#FAF7F2] text-[#151624] shadow-2xl sm:absolute sm:right-0 sm:top-12 sm:w-96">
            <div className="flex items-center justify-between border-b border-[#151624]/10 px-4 py-3.5">
              <div>
                <h2 className="font-editorial text-xl font-semibold leading-none">
                  Family Alerts
                </h2>
                <p className="mt-0.5 text-[11px] text-[#525878]">
                  Queries, joins, birthdays &amp; help line
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {unread > 0 ? (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1 rounded-full border border-[#151624]/12 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-[#151624] hover:text-white"
                  >
                    <CheckCheck className="h-3 w-3" />
                    Read all
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  className="rounded-full p-1 text-[#525878] hover:bg-[#151624]/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Admin support helpline pinned right inside notifications */}
            {support ? (
              <a
                href={`tel:${support.phone}`}
                className="flex items-center justify-between gap-2 border-b border-[#C94B1A]/20 bg-[#FFF5ED] px-4 py-2.5 text-xs text-[#8C310C] hover:bg-[#FFE9D6]"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <PhoneCall className="h-3.5 w-3.5" />
                  Need help? Call <strong>{support.name}</strong>
                </span>
                <span className="font-mono font-semibold">{support.phone}</span>
              </a>
            ) : null}

            {/* Enable device notifications prompt */}
            {perm !== "granted" ? (
              <div className="flex items-center justify-between gap-2 border-b border-[#151624]/10 bg-white px-4 py-2.5 text-[11px]">
                <span className="text-[#525878]">Turn on phone/browser alerts</span>
                <button
                  type="button"
                  onClick={enableAlerts}
                  className="shrink-0 rounded-full bg-[#C94B1A] px-3 py-1 font-semibold text-white"
                >
                  Enable
                </button>
              </div>
            ) : null}

            <div className="max-h-80 overflow-y-auto divide-y divide-[#151624]/8">
              {items.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-[#525878]">
                  All caught up! New family questions, join requests, and birthdays appear here.
                </div>
              ) : (
                items.map((n) => {
                  const isTel = n.action_url?.startsWith("tel:");
                  const content = (
                    <div
                      className={`flex items-start gap-3 px-4 py-3 text-left transition hover:bg-white ${
                        !n.read_at ? "bg-[#FFFBF4]" : ""
                      }`}
                    >
                      <span className="mt-0.5 shrink-0">{iconForKind(n.kind)}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-[#151624]">
                            {n.title}
                          </span>
                          {!n.read_at ? (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-[#C94B1A]" />
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#525878]">
                          {n.body}
                        </p>
                        <span className="mt-1 block text-[10px] text-[#7A7788]">
                          {formatDateShort(n.created_at)}
                        </span>
                      </div>
                    </div>
                  );

                  if (isTel && n.action_url) {
                    return (
                      <a key={n.id} href={n.action_url} onClick={() => setOpen(false)}>
                        {content}
                      </a>
                    );
                  }
                  return (
                    <Link
                      key={n.id}
                      href={n.action_url || "/dashboard"}
                      onClick={() => setOpen(false)}
                    >
                      {content}
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
