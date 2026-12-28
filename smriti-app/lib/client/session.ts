"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ALL_LANG_CODES, type FamilyRole, type StarterLang } from "@/lib/types";

const ACTIVE_FAMILY_KEY = "smriti_active_family_id";
const ACTIVE_LANG_KEY = "smriti_preferred_lang";

export interface ClientMembership {
  family_id: string;
  family_name: string;
  family_slug: string;
  is_sandbox: boolean;
  expires_at: string | null;
  role: FamilyRole;
  member_id: string;
  display_name: string;
  preferred_lang: string;
}

export interface SessionInfo {
  user: {
    id: string;
    email: string | null;
    is_anonymous: boolean;
  };
  memberships: ClientMembership[];
  activeFamilyId: string | null;
}

export function getStoredFamilyId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACTIVE_FAMILY_KEY);
  } catch {
    return null;
  }
}

export function setStoredFamilyId(familyId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACTIVE_FAMILY_KEY, familyId);
    window.dispatchEvent(new CustomEvent("smriti:family-change", { detail: familyId }));
  } catch {
    // ignore storage errors
  }
}

export function getStoredLang(): StarterLang {
  if (typeof window === "undefined") return "en-IN";
  try {
    const v = window.localStorage.getItem(ACTIVE_LANG_KEY);
    if (v && (ALL_LANG_CODES as readonly string[]).includes(v)) {
      return v as StarterLang;
    }
  } catch {
    // ignore
  }
  return "en-IN";
}

export function setStoredLang(lang: StarterLang): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACTIVE_LANG_KEY, lang);
  } catch {
    // ignore
  }
}

/**
 * Ensures the browser has a Supabase session (signs in anonymously if needed).
 * Requires Anonymous Sign-Ins enabled in Supabase Auth.
 */
export async function ensureAuthSession(): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) return;

  const { error } = await supabase.auth.signInAnonymously();
  if (error) {
    throw new Error(
      `Could not start anonymous session: ${error.message}. Make sure Anonymous Sign-Ins are enabled in Supabase Auth.`
    );
  }
}

let cachedSession: { data: SessionInfo | null; ts: number } | null = null;

export function clearSessionCache(): void {
  cachedSession = null;
}

export async function fetchSessionInfo(forceFresh = false): Promise<SessionInfo | null> {
  if (!forceFresh && cachedSession && Date.now() - cachedSession.ts < 30_000) {
    return cachedSession.data;
  }

  const res = await fetch("/api/families", { cache: "no-store" });
  if (res.status === 401) {
    cachedSession = { data: null, ts: Date.now() };
    return null;
  }
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error || "Could not load your family session.");
  }
  const data = (await res.json()) as {
    user: SessionInfo["user"];
    memberships: ClientMembership[];
  };

  const stored = getStoredFamilyId();
  const match = data.memberships.find((m) => m.family_id === stored);
  const activeFamilyId = match?.family_id ?? data.memberships[0]?.family_id ?? null;
  if (activeFamilyId) setStoredFamilyId(activeFamilyId);

  const info: SessionInfo = {
    user: data.user,
    memberships: data.memberships,
    activeFamilyId,
  };
  cachedSession = { data: info, ts: Date.now() };
  return info;
}

export async function launchDemoSandbox(): Promise<string> {
  await ensureAuthSession();
  const res = await fetch("/api/sandbox", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  const payload = (await res.json().catch(() => ({}))) as {
    family_id?: string;
    error?: string;
  };
  if (!res.ok || !payload.family_id) {
    throw new Error(payload.error || "Could not create demo sandbox.");
  }
  setStoredFamilyId(payload.family_id);
  return payload.family_id;
}

export function formatDurationMs(ms: number | null | undefined): string {
  const totalSec = Math.max(0, Math.round((ms ?? 0) / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatErrorMessage(err: unknown, fallback = "Something went wrong."): string {
  if (err instanceof Error) return err.message;
  return fallback;
}
