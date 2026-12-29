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
import { fetchSessionInfo, formatDateShort, getStoredFamilyId } from "@/lib/client/session";
import type { NotificationRow } from "@/lib/types";
import { useLanguage } from "./LanguageProvider";
import { useToast } from "./ToastProvider";

interface SupportContact {
  name: string;
  phone: string;
}

const SEEN_STORAGE_KEY = "smriti_seen_alerts_v5";

function readSeenIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as unknown;
    return Array.isArray(arr) ? new Set(arr.filter((v): v is string => typeof v === "string")) : new Set();
  } catch {
    return new Set();
  }
}

function writeSeenIds(set: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify([...set].slice(-150)));
  } catch {
    // ignore quota issues
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function syncPushSubscription(familyId: string, lang: string): Promise<boolean> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return false;
  }
  try {
    const keyRes = await fetch("/api/notifications/vapid-key", { cache: "no-store" });
    if (!keyRes.ok) return false;
    const keyJson = (await keyRes.json()) as { enabled?: boolean; publicKey?: string | null };
    if (!keyJson.enabled || !keyJson.publicKey) return false;

    const reg = await navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey),
      });
    }
    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return false;

    const saveRes = await fetch("/api/notifications/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        family_id: familyId,
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth_key: json.keys.auth,
        preferred_lang: lang,
        reminder_hour: 10,
      }),
    });
    return saveRes.ok;
  } catch {
    return false;
  }
}

export function triggerNotificationsRefresh() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("smriti:refresh-notifications"));
  }
}

export function NotificationBell({ tone = "editorial" }: { tone?: "hero" | "editorial" }) {
  const [open, setOpen] = useState(false);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [unread, setUnread] = useState(0);
  const [support, setSupport] = useState<SupportContact | null>(null);
  const [perm, setPerm] = useState<string>("default");
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const requestId = useRef(0);
  const hasHydratedRef = useRef(false);
  const { lang, t, translateDynamic } = useLanguage();
  const { showToast } = useToast();
  const [translatedMap, setTranslatedMap] = useState<
    Record<string, { title: string; body: string }>
  >({});

  const loadNotifications = useCallback(
    async (fid: string, announceNew = false) => {
      const currentRequest = ++requestId.current;
      try {
        const res = await fetch(`/api/notifications?family_id=${encodeURIComponent(fid)}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Could not load alerts");
        const data = await res.json();
        if (currentRequest !== requestId.current) return;
        const list = (data.notifications ?? []) as NotificationRow[];
        setItems(list);
        setUnread(data.unread_count ?? 0);
        setSupport(data.support_contact ?? null);
        setLoadFailed(false);

        const seen = readSeenIds();
        const brandNew = list.filter((n) => !n.read_at && !seen.has(n.id));
        if (announceNew && hasHydratedRef.current && brandNew.length > 0) {
          const newest = brandNew[0]!;
          const [tTitle, tBody] =
            lang !== "en-IN"
              ? await Promise.all([
                  translateDynamic(newest.title, "en-IN"),
                  translateDynamic(newest.body, "en-IN"),
                ])
              : [newest.title, newest.body];
          // Always show a calm spring-animated in-app toast in the active language
          showToast(tTitle, { tone: "info", body: tBody });

          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            for (const n of brandNew.slice(0, 2)) {
              const nTitle = n.id === newest.id ? tTitle : n.title;
              const nBody = n.id === newest.id ? tBody : n.body;
              try {
                if ("serviceWorker" in navigator) {
                  navigator.serviceWorker.ready
                    .then((reg) =>
                      reg.showNotification(nTitle, {
                        body: nBody,
                        icon: "/icons/icon-192.png",
                        badge: "/icons/icon-192.png",
                        tag: `smriti-${n.id}`,
                        data: { url: n.action_url || "/dashboard" },
                      })
                    )
                    .catch(() => {
                      try {
                        new Notification(nTitle, { body: nBody, icon: "/icons/icon-192.png" });
                      } catch {
                        // ignore on mobile browsers requiring SW
                      }
                    });
                } else {
                  new Notification(nTitle, { body: nBody, icon: "/icons/icon-192.png" });
                }
              } catch {
                // ignore browser notification block
              }
            }
          }
        }
        list.forEach((n) => seen.add(n.id));
        writeSeenIds(seen);
        hasHydratedRef.current = true;
      } catch {
        if (currentRequest === requestId.current) setLoadFailed(true);
      } finally {
        if (currentRequest === requestId.current) setLoading(false);
      }
    },
    [lang, showToast, translateDynamic]
  );

  // Translate stored notification rows live when language switches and bell is open
  useEffect(() => {
    if (!open || lang === "en-IN" || items.length === 0) return;
    let cancelled = false;
    const pending = items.slice(0, 12).filter((n) => !translatedMap[`${lang}:${n.id}`]);
    if (pending.length === 0) return;
    Promise.all(
      pending.map(async (n) => {
        const [title, body] = await Promise.all([
          translateDynamic(n.title, "en-IN"),
          translateDynamic(n.body, "en-IN"),
        ]);
        return [`${lang}:${n.id}`, { title, body }] as const;
      })
    )
      .then((entries) => {
        if (cancelled) return;
        setTranslatedMap((prev) => {
          const next = { ...prev };
          for (const [k, v] of entries) next[k] = v;
          return next;
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [items, lang, open, translateDynamic, translatedMap]);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPerm(Notification.permission);
    }

    let timer: number | undefined;
    let activeId: string | null = null;
    const refresh = (announce = true) => {
      if (activeId && document.visibilityState === "visible") {
        loadNotifications(activeId, announce);
      }
    };
    const changeFamily = (nextId: string | null) => {
      activeId = nextId;
      requestId.current += 1;
      hasHydratedRef.current = false;
      setFamilyId(nextId);
      setItems([]);
      setUnread(0);
      if (nextId) loadNotifications(nextId, false);
      else setLoading(false);
    };
    const onFamilyChange = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      changeFamily(detail || getStoredFamilyId());
    };
    const onExplicitRefresh = () => refresh(true);
    const onStorage = (event: StorageEvent) => {
      if (event.key === "smriti_active_family_id") changeFamily(getStoredFamilyId());
    };

    fetchSessionInfo()
      .then((info) => {
        if (!info?.activeFamilyId) {
          setLoading(false);
          return;
        }
        activeId = info.activeFamilyId;
        setFamilyId(info.activeFamilyId);
        loadNotifications(info.activeFamilyId, false);
        // Gentle 45s visibility-aware polling (stops wasting battery/bandwidth in background tabs)
        timer = window.setInterval(() => refresh(true), 45_000);
      })
      .catch(() => {
        setLoadFailed(true);
        setLoading(false);
      });

    window.addEventListener("focus", onExplicitRefresh);
    window.addEventListener("online", onExplicitRefresh);
    window.addEventListener("smriti:refresh-notifications", onExplicitRefresh);
    document.addEventListener("visibilitychange", onExplicitRefresh);
    window.addEventListener("smriti:family-change", onFamilyChange);
    window.addEventListener("storage", onStorage);

    return () => {
      if (timer) window.clearInterval(timer);
      requestId.current += 1;
      window.removeEventListener("focus", onExplicitRefresh);
      window.removeEventListener("online", onExplicitRefresh);
      window.removeEventListener("smriti:refresh-notifications", onExplicitRefresh);
      document.removeEventListener("visibilitychange", onExplicitRefresh);
      window.removeEventListener("smriti:family-change", onFamilyChange);
      window.removeEventListener("storage", onStorage);
    };
  }, [loadNotifications]);

  const markAllRead = async () => {
    if (!familyId) return;
    setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
    setUnread(0);
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ family_id: familyId, mark_all: true }),
    }).catch(() => null);
    if (!res?.ok) loadNotifications(familyId, false);
    else showToast("All alerts marked read", { tone: "success" });
  };

  const markRead = async (id: string) => {
    if (!familyId || items.find((item) => item.id === id)?.read_at) return;
    setItems((previous) =>
      previous.map((item) => (item.id === id ? { ...item, read_at: new Date().toISOString() } : item))
    );
    setUnread((value) => Math.max(0, value - 1));
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ family_id: familyId, id }),
    }).catch(() => loadNotifications(familyId, false));
  };

  const enableAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const p = await Notification.requestPermission();
    setPerm(p);
    if (p === "granted") {
      const pushed = familyId ? await syncPushSubscription(familyId, lang) : false;
      showToast(
        pushed ? "Background phone alerts turned on!" : "Phone alerts turned on!",
        {
          tone: "success",
          body: pushed
            ? "Alerts will arrive in your language even when Smriti is closed."
            : "We'll gently notify you for birthdays, questions, and join requests.",
        }
      );
      // Android Chrome REQUIRES ServiceWorkerRegistration.showNotification() — new Notification() fails on phones!
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker
          .register("/sw.js")
          .then(() => navigator.serviceWorker.ready)
          .then((reg) =>
            reg.showNotification("Smriti reminders are on!", {
              body: "You'll get timely phone alerts for birthdays, questions, and family updates.",
              icon: "/icons/icon-192.png",
              badge: "/icons/icon-192.png",
              tag: "smriti-welcome",
            })
          )
          .catch(() => {
            try {
              new Notification("Smriti reminders are on!", {
                body: "You'll get timely alerts for birthdays, questions, and family updates.",
                icon: "/icons/icon-192.png",
              });
            } catch {
              // ignore
            }
          });
      }
    }
  };

  const sendTestPhoneAlert = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showToast("This browser doesn't support phone alerts.", { tone: "error" });
      return;
    }
    if (Notification.permission !== "granted") {
      await enableAlerts();
      return;
    }
    try {
      const reg = await navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);
      await reg.showNotification("Smriti test phone alert", {
        body: "Notifications are working on this phone! Tap to open your family album.",
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag: `smriti-test-${Date.now()}`,
        data: { url: "/dashboard" },
      });
      showToast("Test alert sent to your phone!", { tone: "success" });
    } catch {
      showToast("Check browser notification settings for this site.", { tone: "error" });
    }
  };

  // Keep background Web Push subscription language synced whenever user switches global language
  useEffect(() => {
    if (familyId && perm === "granted") {
      syncPushSubscription(familyId, lang).catch(() => {});
    }
  }, [familyId, lang, perm]);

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
        aria-label={`${t("navNotifications")} (${unread} unread)`}
        className={`relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition ${
          isHero
            ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
            : "border-[#151624]/15 bg-white/90 text-[#151624] hover:border-[#C94B1A]"
        }`}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C94B1A] px-1 text-[10px] font-bold text-white shadow">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="dialog-bloom fixed right-3 top-16 z-50 w-[calc(100vw-24px)] max-w-sm overflow-hidden rounded-3xl border border-[#151624]/15 bg-[#FAF7F2] text-[#151624] shadow-2xl sm:absolute sm:right-0 sm:top-12 sm:w-96">
            <div className="flex items-center justify-between border-b border-[#151624]/10 px-4 py-3.5">
              <div>
                <h2 className="font-editorial text-xl font-semibold leading-none">
                  {t("navNotifications")}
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
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#151624]/12 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-[#151624] hover:text-white"
                  >
                    <CheckCheck className="h-3 w-3" />
                    {t("readAll")}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  className="cursor-pointer rounded-full p-1 text-[#525878] hover:bg-[#151624]/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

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

            {perm !== "granted" ? (
              <div className="flex items-center justify-between gap-2 border-b border-[#151624]/10 bg-white px-4 py-2.5 text-[11px]">
                <span className="text-[#525878]">
                  {perm === "denied" ? "Blocked in browser settings" : t("turnOnAlerts")}
                </span>
                {perm !== "denied" ? (
                  <button
                    type="button"
                    onClick={enableAlerts}
                    className="shrink-0 cursor-pointer rounded-full bg-[#C94B1A] px-3 py-1 font-semibold text-white"
                  >
                    {t("enable")}
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 border-b border-[#151624]/10 bg-emerald-50/70 px-4 py-2 text-[11px] text-emerald-900">
                <span>Phone alerts enabled ✓</span>
                <button
                  type="button"
                  onClick={sendTestPhoneAlert}
                  className="shrink-0 cursor-pointer rounded-full border border-emerald-700/30 bg-white px-2.5 py-1 font-semibold text-emerald-900 hover:bg-emerald-700 hover:text-white"
                >
                  Send test alert
                </button>
              </div>
            )}

            <div className="max-h-[min(60vh,24rem)] divide-y divide-[#151624]/8 overflow-y-auto">
              {loading && items.length === 0 ? (
                <div className="space-y-3 px-4 py-5" role="status">
                  <span className="flex items-center gap-2 text-xs text-[#6B6873]">
                    <span className="loading-orbit" /> Checking family alerts…
                  </span>
                  {[0, 1].map((key) => (
                    <div key={key} className="skeleton-shimmer h-12 rounded-xl" />
                  ))}
                </div>
              ) : loadFailed && items.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-[#8C310C]" role="alert">
                  Couldn&apos;t refresh alerts.{" "}
                  <button
                    type="button"
                    onClick={() => familyId && loadNotifications(familyId, false)}
                    className="font-semibold underline"
                  >
                    Retry
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-[#525878]">
                  {t("alertsEmpty")}
                </div>
              ) : (
                items.map((n) => {
                  const isTel = n.action_url?.startsWith("tel:");
                  const tr = lang !== "en-IN" ? translatedMap[`${lang}:${n.id}`] : undefined;
                  const displayTitle = tr?.title || n.title;
                  const displayBody = tr?.body || n.body;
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
                            {displayTitle}
                          </span>
                          {!n.read_at ? (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-[#C94B1A]" />
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#525878]">
                          {displayBody}
                        </p>
                        <span className="mt-1 block text-[10px] text-[#7A7788]">
                          {formatDateShort(n.created_at)}
                        </span>
                      </div>
                    </div>
                  );

                  if (isTel && n.action_url) {
                    return (
                      <a
                        key={n.id}
                        href={n.action_url}
                        onClick={() => {
                          markRead(n.id);
                          setOpen(false);
                        }}
                      >
                        {content}
                      </a>
                    );
                  }
                  return (
                    <Link
                      key={n.id}
                      href={n.action_url || "/dashboard"}
                      onClick={() => {
                        markRead(n.id);
                        setOpen(false);
                      }}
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
