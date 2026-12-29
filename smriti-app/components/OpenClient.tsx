"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Headphones,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Mail,
  Mic,
  Plus,
  UserPlus,
} from "lucide-react";
import {
  clearSessionCache,
  ensureAuthSession,
  fetchSessionInfo,
  launchDemoSandbox,
  setStoredFamilyId,
  type SessionInfo,
} from "@/lib/client/session";
import { getLanguageConfig } from "@/lib/languages";
import { useSiteLang } from "@/lib/i18n/useSiteLang";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { StarterLang } from "@/lib/types";
import { buildInviteShareData } from "@/lib/share/whatsapp";
import { ShareActionCard } from "./ShareActionCard";
import { triggerNotificationsRefresh } from "./NotificationBell";
import { useToast } from "./ToastProvider";
import { FloatingNav } from "./FloatingNav";
import { VoiceOnboardingGuide } from "./VoiceOnboardingGuide";

interface CreatedInvites {
  family_id: string;
  display_name: string;
  invites: {
    contributor: { code: string; share_message: string };
    listener: { code: string; share_message: string };
  };
}

export function OpenClient() {
  const { lang } = useSiteLang();
  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefilledCode = searchParams.get("code") ?? "";

  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);

  // Create Family state
  const [familyName, setFamilyName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [prefLang, setPrefLang] = useState<StarterLang>(lang);
  const [requireApproval, setRequireApproval] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createdResult, setCreatedResult] = useState<CreatedInvites | null>(null);

  // Join Family state
  const [inviteCode, setInviteCode] = useState(prefilledCode);
  const [joinName, setJoinName] = useState("");
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinMessage, setJoinMessage] = useState<string | null>(null);
  const [inviteModalOpen, setInviteModalOpen] = useState(Boolean(prefilledCode));
  const [modalListening, setModalListening] = useState(false);

  // Email backup
  const [backupEmail, setBackupEmail] = useState("");
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  const [sandboxBusy, setSandboxBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => setPrefLang(lang), [lang]);

  useEffect(() => {
    let active = true;
    fetchSessionInfo()
      .then((info) => {
        if (active) setSession(info);
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setLoadingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const submitCreate = async (vals: {
    familyName: string;
    yourName: string;
    phone: string;
  }) => {
    setErrorMsg(null);
    setCreateBusy(true);
    try {
      await ensureAuthSession();
      const res = await fetch("/api/families", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: vals.familyName,
          member_name: vals.yourName,
          preferred_lang: prefLang,
          requires_approval: requireApproval,
          admin_support_phone: vals.phone.trim() || undefined,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "Could not create your family.");
      clearSessionCache();
      setStoredFamilyId(payload.family_id);
      setCreatedResult(payload as CreatedInvites);
      showToast("Family album created!", { tone: "success", body: payload.display_name });
      triggerNotificationsRefresh();
      const updated = await fetchSessionInfo(true);
      setSession(updated);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not create your family.";
      setErrorMsg(msg);
      throw err;
    } finally {
      setCreateBusy(false);
    }
  };

  const submitJoin = async (vals: { yourName: string; inviteCode: string }) => {
    setErrorMsg(null);
    setJoinMessage(null);
    setJoinBusy(true);
    try {
      await ensureAuthSession();
      const res = await fetch("/api/family/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: vals.inviteCode,
          display_name: vals.yourName,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "Could not join family.");
      clearSessionCache();
      if (payload.status === "pending_approval") {
        setJoinMessage("Request sent! Your family admin will approve you soon.");
        setInviteModalOpen(false);
      } else {
        if (payload.family_id) setStoredFamilyId(payload.family_id);
        const targetRole = payload.invited_role || payload.role || "contributor";
        // Safe single-phone judge flow: if an Admin clicks a Contributor/Listener invite link,
        // preview that role WITHOUT demoting their real DB admin permissions!
        if (typeof window !== "undefined") {
          if (payload.can_return_to_admin && targetRole !== "admin") {
            window.sessionStorage.setItem("smriti_preview_role", targetRole);
          } else {
            window.sessionStorage.removeItem("smriti_preview_role");
          }
        }
        setInviteModalOpen(false);
        setJoinMessage(payload.message || "Welcome home! Opening your dashboard…");
        const updated = await fetchSessionInfo(true);
        setSession(updated);
        const dest =
          targetRole === "listener"
            ? "/listen"
            : targetRole === "contributor"
              ? "/dashboard?role_view=contributor"
              : "/dashboard";
        window.setTimeout(() => router.push(dest), 350);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not join family.";
      setErrorMsg(msg);
      throw err;
    } finally {
      setJoinBusy(false);
    }
  };

  const handleBackupEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setBackupStatus(null);
    setErrorMsg(null);
    setBackupBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ email: backupEmail.trim() });
      if (error) throw new Error(error.message);
      setBackupStatus("Check your email inbox to confirm and keep your family access safe.");
      setBackupEmail("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save backup email.");
    } finally {
      setBackupBusy(false);
    }
  };

  const handleSandbox = async () => {
    setErrorMsg(null);
    setSandboxBusy(true);
    try {
      await launchDemoSandbox();
      clearSessionCache();
      router.push("/dashboard");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not start demo.");
    } finally {
      setSandboxBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4EFE6] pb-28 text-[#151624] xl:pb-20">
      <FloatingNav tone="editorial" />

      {/* Focused instant top-level dialog when clicking an invite link (?code=...) — ZERO scrolling! */}
      {inviteModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-quick-join-title"
          className="fixed inset-0 z-[9995] flex items-center justify-center bg-[#121324]/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] border border-[#151624]/15 bg-[#FCF9F3] p-6 text-[#151624] shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block rounded-full bg-[#FFF5ED] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#C94B1A]">
                  Family Invite Ready
                </span>
                <h2 id="invite-quick-join-title" className="font-editorial mt-2 text-3xl font-semibold">
                  Join with one tap
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInviteModalOpen(false)}
                className="cursor-pointer rounded-full border border-[#151624]/20 px-3 py-1 text-xs font-semibold"
              >
                ×
              </button>
            </div>
            <p className="mt-2 text-xs text-[#4E4B5C]">
              Your invite code is safely loaded (kept hidden for privacy). Enter or speak your name to open your assigned dashboard right away.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitJoin({ yourName: joinName, inviteCode }).catch(() => {});
              }}
              className="mt-4 space-y-3"
            >
              <div className="flex gap-2">
                <input
                  required
                  autoFocus
                  value={joinName}
                  onChange={(e) => setJoinName(e.target.value)}
                  placeholder="Your name (e.g., Arjun)"
                  className="min-w-0 flex-1 rounded-2xl border border-[#151624]/20 bg-white px-4 py-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    const win = window as unknown as {
                      SpeechRecognition?: new () => { lang: string; onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; start: () => void };
                      webkitSpeechRecognition?: new () => { lang: string; onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; start: () => void };
                    };
                    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
                    if (!Rec) return;
                    const r = new Rec();
                    r.lang = lang;
                    setModalListening(true);
                    r.onresult = (ev) => {
                      const heard = ev.results?.[0]?.[0]?.transcript?.trim() ?? "";
                      if (heard) setJoinName(heard.replace(/^(my name is|i am|call me)\s+/i, "").trim());
                    };
                    r.onend = () => setModalListening(false);
                    r.start();
                  }}
                  aria-label="Speak your name"
                  className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-2xl border px-3.5 text-xs font-semibold ${
                    modalListening ? "border-red-500 bg-red-600 text-white" : "border-[#C94B1A]/35 bg-[#FFF5ED] text-[#C94B1A]"
                  }`}
                >
                  <Mic className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <button
                type="submit"
                disabled={joinBusy}
                className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#C94B1A] px-5 py-3 text-sm font-bold text-white hover:bg-[#B84014] disabled:opacity-60"
              >
                {joinBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                <span>Join Family Now</span>
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <main className="mx-auto max-w-5xl px-4 pt-24 sm:px-6 sm:pt-28">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-[#C94B1A]">
            Get Started
          </span>
          <h1 className="font-editorial mt-1.5 text-4xl font-semibold sm:text-5xl">
            Open your family album
          </h1>
          <p className="mt-2 max-w-xl text-sm text-[#4E4B5C]">
            Start in seconds with no password needed — type below OR let our interactive voice helper fill it out for you.
          </p>
        </div>

        {/* REAL CONVERSATIONAL VOICE SETUP */}
        <div className="mt-6">
          <VoiceOnboardingGuide
            lang={lang}
            prefilledCode={prefilledCode}
            onFillCreate={({ familyName: fn, yourName, phone }) => {
              if (fn !== undefined) setFamilyName(fn);
              if (yourName !== undefined) setAdminName(yourName);
              if (phone !== undefined) setAdminPhone(phone);
            }}
            onSubmitCreate={submitCreate}
            onFillJoin={({ yourName, inviteCode: ic }) => {
              if (yourName !== undefined) setJoinName(yourName);
              if (ic !== undefined) setInviteCode(ic);
            }}
            onSubmitJoin={submitJoin}
          />
        </div>

        {errorMsg ? (
          <div role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            {errorMsg}
          </div>
        ) : null}

        {/* Existing Families Switcher */}
        {!loadingSession && session && session.memberships.length > 0 ? (
          <section className="archival-card mt-7 rounded-3xl p-5 sm:p-6">
            <h2 className="font-editorial text-2xl font-semibold">Your Families</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {session.memberships.map((m) => (
                <div
                  key={m.family_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#151624]/10 bg-[#FAF7F2] p-4"
                >
                  <div>
                    <div className="font-semibold">{m.family_name}</div>
                    <div className="mt-0.5 text-xs capitalize text-[#4E4B5C]">
                      {m.role}
                      {m.is_sandbox ? " · Demo Sandbox" : ""}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStoredFamilyId(m.family_id);
                        clearSessionCache();
                        router.push("/dashboard");
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#151624] px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      Dashboard
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStoredFamilyId(m.family_id);
                        clearSessionCache();
                        router.push("/listen");
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#C94B1A] px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      <Headphones className="h-3.5 w-3.5" />
                      Listen
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <div className="mt-7 grid gap-6 lg:grid-cols-2">
          {/* Create Family Card */}
          <section className="archival-card rounded-[28px] p-6 sm:p-7">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C94B1A]">
              <Plus className="h-4 w-4" />
              <span>Create a New Family</span>
            </div>
            <h2 className="font-editorial mt-2 text-3xl font-semibold">
              Start a private album
            </h2>

            {createdResult ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                  <strong>{createdResult.display_name}</strong> is ready! Share these invite codes with your family on WhatsApp.
                </div>

                {(["contributor", "listener"] as const).map((role) => {
                  const inv = createdResult.invites[role];
                  const share = buildInviteShareData({
                    familyName: createdResult.display_name,
                    code: inv.code,
                    role,
                  });
                  return (
                    <ShareActionCard
                      key={role}
                      compact
                      eyebrow={share.eyebrow}
                      title={share.title}
                      code={share.code}
                      link={share.link}
                      message={share.message}
                      whatsappUrl={share.whatsappUrl}
                    />
                  );
                })}

                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-2 rounded-full bg-[#C94B1A] px-6 py-3 text-sm font-semibold text-white"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Go to My Dashboard
                  </Link>
                  <Link
                    href="/add"
                    className="inline-flex items-center rounded-full border border-[#151624]/20 px-5 py-3 text-sm font-semibold"
                  >
                    Add First Story
                  </Link>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitCreate({
                    familyName,
                    yourName: adminName,
                    phone: adminPhone,
                  }).catch(() => {});
                }}
                className="mt-5 space-y-4"
              >
                <label className="block">
                  <span className="text-xs font-medium text-[#4E4B5C]">Family name</span>
                  <input
                    required
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    placeholder="e.g., The Sen Family"
                    className="mt-1 w-full rounded-2xl border border-[#151624]/15 bg-[#FAF7F2] px-4 py-3 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#4E4B5C]">Your name</span>
                  <input
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="e.g., Riya"
                    className="mt-1 w-full rounded-2xl border border-[#151624]/15 bg-[#FAF7F2] px-4 py-3 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#4E4B5C]">
                    Your phone number (optional — shown as the family help line)
                  </span>
                  <input
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="mt-1 w-full rounded-2xl border border-[#151624]/15 bg-[#FAF7F2] px-4 py-3 text-sm"
                  />
                </label>
                <p className="text-xs text-[#4E4B5C]">Your family voice language: <strong>{getLanguageConfig(prefLang).nativeName}</strong> · follows the navbar setting.</p>
                <label className="flex items-center gap-2.5 text-xs text-[#4E4B5C]">
                  <input
                    type="checkbox"
                    checked={requireApproval}
                    onChange={(e) => setRequireApproval(e.target.checked)}
                    className="h-4 w-4 accent-[#C94B1A]"
                  />
                  <span>Approve new members before they enter</span>
                </label>

                <button
                  type="submit"
                  disabled={createBusy}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#151624] px-5 py-3 text-sm font-semibold text-white hover:bg-[#C94B1A] disabled:opacity-60"
                >
                  {createBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  <span>Create Family Album</span>
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={handleSandbox}
              disabled={sandboxBusy}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#C94B1A]/35 bg-[#FFF5ED] py-2.5 text-xs font-semibold text-[#A83C12] hover:bg-[#C94B1A] hover:text-white"
            >
              {sandboxBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Headphones className="h-3.5 w-3.5" />}
              <span>Or try the demo family (opens Dashboard)</span>
            </button>
          </section>

          {/* Join Family Card */}
          <section className="archival-card rounded-[28px] p-6 sm:p-7">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#151624]">
              <UserPlus className="h-4 w-4 text-[#C94B1A]" />
              <span>Join a Family</span>
            </div>
            <h2 className="font-editorial mt-2 text-3xl font-semibold">
              Use an invite code
            </h2>
            <p className="mt-1 text-xs text-[#4E4B5C]">
              Paste the code from your WhatsApp invite. We never read codes aloud for privacy.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitJoin({ yourName: joinName, inviteCode }).catch(() => {});
              }}
              className="mt-5 space-y-4"
            >
              <label className="block">
                <span className="text-xs font-medium text-[#4E4B5C]">Invite code</span>
                <div className="relative mt-1">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#4E4B5C]" />
                  <input
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="XXXXX-XXXXX"
                    className="w-full rounded-2xl border border-[#151624]/15 bg-[#FAF7F2] py-3 pl-10 pr-4 font-mono text-sm uppercase tracking-wider"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#4E4B5C]">Your name</span>
                <input
                  required
                  value={joinName}
                  onChange={(e) => setJoinName(e.target.value)}
                  placeholder="e.g., Baba, Arjun, Masi"
                  className="mt-1 w-full rounded-2xl border border-[#151624]/15 bg-[#FAF7F2] px-4 py-3 text-sm"
                />
              </label>

              <button
                type="submit"
                disabled={joinBusy}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#C94B1A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#B84014] disabled:opacity-60"
              >
                {joinBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                <span>Accept Invite &amp; Join</span>
              </button>
            </form>

            {joinMessage ? (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-950">
                {joinMessage}
              </div>
            ) : null}
          </section>
        </div>

        {/* Email backup banner */}
        {!loadingSession && session?.user.is_anonymous ? (
          <section className="mt-7 rounded-3xl border border-[#E6BF70] bg-[#FFFBF0] p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-[#8A6200]">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Keep Your Access Safe</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#4E4B5C]">
                  Add an email so you don&apos;t lose your family album if you clear your browser. (If that email already belongs to another account, it will switch to that account.)
                </p>
              </div>
              <form onSubmit={handleBackupEmail} className="flex w-full max-w-md gap-2">
                <label className="relative flex-1">
                  <span className="sr-only">Backup email</span>
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#4E4B5C]" />
                  <input
                    type="email"
                    required
                    value={backupEmail}
                    onChange={(e) => setBackupEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-full border border-[#151624]/20 bg-white py-2.5 pl-10 pr-4 text-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={backupBusy}
                  className="shrink-0 rounded-full bg-[#151624] px-5 py-2.5 text-xs font-semibold text-white"
                >
                  {backupBusy ? "Saving…" : "Save"}
                </button>
              </form>
            </div>
            {backupStatus ? <p className="mt-2 text-xs font-medium text-emerald-800">{backupStatus}</p> : null}
          </section>
        ) : null}
      </main>
    </div>
  );
}
