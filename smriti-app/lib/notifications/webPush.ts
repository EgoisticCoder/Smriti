import "server-only";
import * as webpush from "web-push";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { translateWithMayura } from "@/lib/sarvam/translate";

let vapidConfigured = false;
let warnedMissingVapid = false;

function ensureVapid(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || "";
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || "";
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:hello@smriti-sarvam.vercel.app";

  if (!publicKey || !privateKey) {
    if (!warnedMissingVapid) {
      warnedMissingVapid = true;
      console.warn(
        "[smriti:web-push] NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not set. Background closed-app push is paused until configured; in-app notifications still work."
      );
    }
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export interface FamilyPushMessage {
  familyId: string;
  targetRole?: "admin" | "contributor" | null;
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

/**
 * Sends real encrypted Web Push alerts to subscribed devices (works even when Smriti is closed).
 * Automatically translates title & body into each subscriber's preferred_lang via Sarvam Mayura
 * and removes stale 404/410 push endpoints automatically.
 */
export async function sendFamilyWebPush(msg: FamilyPushMessage): Promise<{
  sent: number;
  removed: number;
  skipped: boolean;
}> {
  if (!ensureVapid()) {
    return { sent: 0, removed: 0, skipped: true };
  }

  const admin = createSupabaseAdminClient();
  const { data: subs } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth_key, preferred_lang")
    .eq("family_id", msg.familyId)
    .eq("enabled", true);

  if (!subs || subs.length === 0) {
    return { sent: 0, removed: 0, skipped: false };
  }

  // Filter by role if requested (admins always receive contributor alerts too)
  let allowedUserIds: Set<string> | null = null;
  if (msg.targetRole) {
    const allowedRoles =
      msg.targetRole === "admin" ? ["admin"] : ["admin", "contributor"];
    const { data: members } = await admin
      .from("family_members")
      .select("user_id")
      .eq("family_id", msg.familyId)
      .in("role", allowedRoles);
    allowedUserIds = new Set((members ?? []).map((m) => m.user_id));
  }

  const translationCache = new Map<string, { title: string; body: string }>();
  translationCache.set("en-IN", { title: msg.title, body: msg.body });

  const getLocalized = async (lang: string) => {
    const code = lang || "en-IN";
    const cached = translationCache.get(code);
    if (cached) return cached;
    try {
      const [title, body] = await Promise.all([
        translateWithMayura({ text: msg.title, sourceLang: "en-IN", targetLang: code }),
        translateWithMayura({ text: msg.body, sourceLang: "en-IN", targetLang: code }),
      ]);
      const pair = { title: title || msg.title, body: body || msg.body };
      translationCache.set(code, pair);
      return pair;
    } catch {
      return { title: msg.title, body: msg.body };
    }
  };

  let sent = 0;
  const expiredIds: string[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      if (allowedUserIds && !allowedUserIds.has(sub.user_id)) return;
      const localized = await getLocalized(sub.preferred_lang);
      const payload = JSON.stringify({
        title: localized.title,
        body: localized.body,
        url: msg.url || "/dashboard",
        tag: msg.tag || `smriti-${msg.familyId}`,
      });
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth_key },
          },
          payload,
          { TTL: 86_400 }
        );
        sent += 1;
      } catch (err: unknown) {
        const status =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (status === 404 || status === 410) {
          expiredIds.push(sub.id);
        }
      }
    })
  );

  if (expiredIds.length > 0) {
    await admin.from("push_subscriptions").delete().in("id", expiredIds);
  }

  return { sent, removed: expiredIds.length, skipped: false };
}
