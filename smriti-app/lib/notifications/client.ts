"use client";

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

export async function ensureServiceWorkerReady(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    await navigator.serviceWorker.register("/sw.js");
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

export async function showPhoneNotification(opts: {
  title: string;
  body: string;
  tag?: string;
  url?: string;
}): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission !== "granted") return false;

  const reg = await ensureServiceWorkerReady();
  if (reg) {
    try {
      await reg.showNotification(opts.title, {
        body: opts.body,
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag: opts.tag || "smriti-alert",
        data: { url: opts.url || "/dashboard" },
      });
      return true;
    } catch {
      // fall through to window Notification
    }
  }

  try {
    new Notification(opts.title, {
      body: opts.body,
      icon: "/icons/icon-192.png",
      tag: opts.tag || "smriti-alert",
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncPushSubscription(
  familyId: string,
  lang: string
): Promise<boolean> {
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

    const reg = await ensureServiceWorkerReady();
    if (!reg) return false;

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
