"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Headphones,
  KeyRound,
  Loader2,
  Mail,
  Plus,
  Share2,
  UserPlus,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  ensureAuthSession,
  fetchSessionInfo,
  launchDemoSandbox,
  setStoredFamilyId,
  type SessionInfo,
} from "@/lib/client/session";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { FloatingNav } from "./FloatingNav";

interface CreatedInvites {
  family_id: string;
  display_name: string;
  invites: {
    contributor: { code: string; share_message: string };
    listener: { code: string; share_message: string };
  };
}

export function OpenClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefilledCode = searchParams.get("code") ?? "";

  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [voiceGuideOn, setVoiceGuideOn] = useState(false);

  // Create Family state
  const [familyName, setFamilyName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [prefLang, setPrefLang] = useState<"en-IN" | "bn-IN" | "hi-IN">("en-IN");
  const [requireApproval, setRequireApproval] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createdResult, setCreatedResult] = useState<CreatedInvites | null>(null);

  // Join Family state
  const [inviteCode, setInviteCode] = useState(prefilledCode);
  const [joinName, setJoinName] = useState("");
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinMessage, setJoinMessage] = useState<string | null>(null);

  // Email backup state
  const [backupEmail, setBackupEmail] = useState("");
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  // Sandbox / global feedback
  const [sandboxBusy, setSandboxBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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

  // Gentle opt-in Web Speech voice guide (strictly on user click, never speaks codes/passwords!)
  const toggleVoiceGuide = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setVoiceGuideOn((v) => !v);
      return;
    }
    if (voiceGuideOn) {
      window.speechSynthesis.cancel();
      setVoiceGuideOn(false);
      return;
    }
    setVoiceGuideOn(true);
    const utter = new SpeechSynthesisUtterance(
      "Welcome to Smriti. You can create a new private family archive on the left, or join an existing family using an invite link or code on the right. Invite codes are never spoken aloud for your privacy."
    );
    utter.lang = "en-IN";
    utter.rate = 0.94;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCreateFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCreateBusy(true);
    try {
      await ensureAuthSession();
      const res = await fetch("/api/families", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: familyName,
          member_name: adminName,
          preferred_lang: prefLang,
          requires_approval: requireApproval,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || "Could not create family.");
      }
      setStoredFamilyId(payload.family_id);
      setCreatedResult(payload as CreatedInvites);
      const updated = await fetchSessionInfo();
      setSession(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not create family.");
    } finally {
      setCreateBusy(false);
    }
  };

  const handleJoinFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setJoinMessage(null);
    setJoinBusy(true);
    try {
      await ensureAuthSession();
      const res = await fetch("/api/family/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: inviteCode,
          display_name: joinName,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || "Could not join family.");
      }
      if (payload.status === "pending_approval") {
        setJoinMessage(
          payload.message || "Request sent! A Co-Admin will approve your entry shortly."
        );
      } else {
        if (payload.family_id) setStoredFamilyId(payload.family_id);
        setJoinMessage(
          payload.status === "already_member"
            ? "You are already part of this family! Opening your archive…"
            : "Welcome home! Opening your family archive…"
        );
        const updated = await fetchSessionInfo();
        setSession(updated);
        window.setTimeout(() => router.push("/listen"), 900);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not join family.");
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
      if (error) {
        throw new Error(error.message);
      }
      setBackupStatus(
        "Verification email sent! Confirm the link in your inbox to keep access across devices."
      );
      setBackupEmail("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not link email backup.");
    } finally {
      setBackupBusy(false);
    }
  };

  const handleSandbox = async () => {
    setErrorMsg(null);
    setSandboxBusy(true);
    try {
      await launchDemoSandbox();
      router.push("/listen?demo=1");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not start demo sandbox.");
    } finally {
      setSandboxBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-20 text-[#171A3D]">
      <FloatingNav tone="editorial" />

      <main className="mx-auto max-w-5xl px-4 pt-28 sm:px-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#F26E22]">
              Welcome to Smriti
            </span>
            <h1 className="font-editorial mt-2 text-4xl font-semibold sm:text-5xl">
              Open your family archive
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[#525878]">
              Start anonymously in seconds with zero passwords, or join via a private invite code shared by a Co-Admin.
            </p>
          </div>

          <button
            type="button"
            onClick={toggleVoiceGuide}
            aria-pressed={voiceGuideOn}
            className={`inline-flex min-h-[54px] shrink-0 items-center justify-center gap-2.5 rounded-full border-2 px-5 py-3 text-sm font-semibold transition ${
              voiceGuideOn
                ? "border-[#171A3D] bg-[#171A3D] text-white"
                : "border-[#F26E22] bg-[#FFF5ED] text-[#B94A0F] hover:bg-[#F26E22] hover:text-white"
            }`}
          >
            {voiceGuideOn ? (
              <>
                <VolumeX className="h-5 w-5" aria-hidden="true" />
                <span>Voice Guide On (Tap to Stop)</span>
              </>
            ) : (
              <>
                <Volume2 className="h-5 w-5" aria-hidden="true" />
                <span>Tap to Turn On Voice Guide</span>
              </>
            )}
          </button>
        </div>

        {/* Error banner */}
        {errorMsg ? (
          <div
            role="alert"
            className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            {errorMsg}
          </div>
        ) : null}

        {/* Existing memberships switcher */}
        {!loadingSession && session && session.memberships.length > 0 ? (
          <section className="archival-card mt-8 rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-xl font-semibold">Your family archives</h2>
              <span className="text-xs text-[#525878]">
                {session.user.is_anonymous ? "Anonymous session" : session.user.email}
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {session.memberships.map((m) => (
                <div
                  key={m.family_id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#171A3D]/10 bg-[#FAF7F2] p-4"
                >
                  <div>
                    <div className="font-semibold text-[#171A3D]">{m.family_name}</div>
                    <div className="mt-0.5 text-xs text-[#525878]">
                      Role: <span className="capitalize">{m.role}</span>
                      {m.is_sandbox ? " · 48h Demo Sandbox" : ""}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStoredFamilyId(m.family_id);
                        router.push("/calendar");
                      }}
                      className="rounded-full border border-[#171A3D]/15 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-[#171A3D] hover:text-white"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStoredFamilyId(m.family_id);
                        router.push("/listen");
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#F26E22] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#FF8238]"
                    >
                      <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                      Listen
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Two clear cards */}
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {/* Create Family Card */}
          <section className="archival-card rounded-[28px] p-6 sm:p-7">
            <div className="flex items-center gap-2.5 text-[#F26E22]">
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Create Family Archive
              </span>
            </div>
            <h2 className="font-editorial mt-2 text-2xl font-semibold">
              Start a new private vault
            </h2>
            <p className="mt-1 text-xs text-[#525878]">
              You become the founding Co-Admin. We&apos;ll generate separate invite codes for contributors and listen-only elders.
            </p>

            {createdResult ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                  <strong>{createdResult.display_name}</strong> is ready! Copy these one-time invite codes now — we only store SHA-256 hashes on the server.
                </div>

                {(["contributor", "listener"] as const).map((role) => {
                  const inv = createdResult.invites[role];
                  const waHref = `https://wa.me/?text=${encodeURIComponent(inv.share_message)}`;
                  return (
                    <div
                      key={role}
                      className="rounded-2xl border border-[#171A3D]/12 bg-[#FAF7F2] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#525878]">
                          {role} invite code
                        </span>
                        <code className="rounded-lg bg-[#171A3D] px-2.5 py-1 text-sm font-bold tracking-wider text-[#F5C451]">
                          {inv.code}
                        </code>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(inv.share_message, role)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#171A3D]/15 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-[#171A3D] hover:text-white"
                        >
                          {copiedKey === role ? (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{copiedKey === role ? "Copied!" : "Copy message"}</span>
                        </button>
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Share on WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  );
                })}

                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href="/add"
                    className="inline-flex items-center gap-2 rounded-full bg-[#F26E22] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#FF8238]"
                  >
                    <span>Add First Memory</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/calendar"
                    className="inline-flex items-center rounded-full border border-[#171A3D]/20 px-5 py-2.5 text-sm font-semibold hover:bg-[#171A3D] hover:text-white"
                  >
                    Go to Calendar
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateFamily} className="mt-5 space-y-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#525878]">Family name</span>
                  <input
                    required
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    placeholder="e.g., The Sen Family"
                    className="mt-1 w-full rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] px-4 py-3 text-sm focus:border-[#F26E22] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#525878]">Your display name</span>
                  <input
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="e.g., Riya (Didi)"
                    className="mt-1 w-full rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] px-4 py-3 text-sm focus:border-[#F26E22] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#525878]">Preferred language</span>
                  <select
                    value={prefLang}
                    onChange={(e) =>
                      setPrefLang(e.target.value as "en-IN" | "bn-IN" | "hi-IN")
                    }
                    className="mt-1 w-full rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] px-4 py-3 text-sm focus:border-[#F26E22] focus:outline-none"
                  >
                    <option value="en-IN">English (India)</option>
                    <option value="bn-IN">বাংলা (Bengali)</option>
                    <option value="hi-IN">हिन्दी (Hindi)</option>
                  </select>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-[#525878]">
                  <input
                    type="checkbox"
                    checked={requireApproval}
                    onChange={(e) => setRequireApproval(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#F26E22]"
                  />
                  <span>Require Co-Admin approval before new members enter</span>
                </label>

                <button
                  type="submit"
                  disabled={createBusy}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#171A3D] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#23275E] disabled:opacity-60"
                >
                  {createBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Create Private Archive</span>
                </button>
              </form>
            )}

            <div className="mt-5 border-t border-[#171A3D]/10 pt-4">
              <button
                type="button"
                onClick={handleSandbox}
                disabled={sandboxBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#F26E22]/35 bg-[#FFF5ED] px-4 py-2.5 text-xs font-semibold text-[#B94A0F] transition hover:bg-[#F26E22] hover:text-white disabled:opacity-60"
              >
                {sandboxBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Or launch 48-hour Demo Sandbox</span>
              </button>
            </div>
          </section>

          {/* Join Family Card */}
          <section className="archival-card rounded-[28px] p-6 sm:p-7">
            <div className="flex items-center gap-2.5 text-[#171A3D]">
              <UserPlus className="h-5 w-5 text-[#F26E22]" aria-hidden="true" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Join Existing Family
              </span>
            </div>
            <h2 className="font-editorial mt-2 text-2xl font-semibold">
              Enter your invite code
            </h2>
            <p className="mt-1 text-xs text-[#525878]">
              Received a WhatsApp link or code from a relative? Paste it below. We keep invite codes silent when Voice Guide is on.
            </p>

            <form onSubmit={handleJoinFamily} className="mt-5 space-y-4">
              <label className="block">
                <span className="text-xs font-medium text-[#525878]">Invite code</span>
                <div className="relative mt-1">
                  <KeyRound
                    className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#525878]"
                    aria-hidden="true"
                  />
                  <input
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="XXXXX-XXXXX"
                    className="w-full rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] py-3 pl-10 pr-4 font-mono text-sm uppercase tracking-wider focus:border-[#F26E22] focus:outline-none"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#525878]">
                  How should family see your name?
                </span>
                <input
                  required
                  value={joinName}
                  onChange={(e) => setJoinName(e.target.value)}
                  placeholder="e.g., Baba, Mejo Kakima, Arjun"
                  className="mt-1 w-full rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] px-4 py-3 text-sm focus:border-[#F26E22] focus:outline-none"
                />
              </label>

              <button
                type="submit"
                disabled={joinBusy}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#F26E22] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#FF8238] disabled:opacity-60"
              >
                {joinBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Join Family Archive</span>
              </button>
            </form>

            {joinMessage ? (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-950">
                {joinMessage}
              </div>
            ) : null}
          </section>
        </div>

        {/* Email Backup Prompt Banner for Anonymous Contributors */}
        {!loadingSession && session?.user.is_anonymous ? (
          <section className="mt-8 rounded-3xl border border-[#F5C451]/60 bg-[#FFFBF0] p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#8A6200]">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  <span>Optional Email Backup</span>
                </div>
                <h3 className="font-editorial mt-1.5 text-2xl font-semibold text-[#171A3D]">
                  Protect your anonymous archive session
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#525878]">
                  Clearing browser storage removes an anonymous session. Linking an email keeps your family role safe across devices.{" "}
                  <strong>Important:</strong> entering an email already tied to another account swaps you into that account.
                </p>
              </div>
              <form onSubmit={handleBackupEmail} className="flex w-full max-w-md flex-col gap-2 sm:flex-row">
                <label className="relative flex-1">
                  <span className="sr-only">Email address for backup</span>
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#525878]"
                    aria-hidden="true"
                  />
                  <input
                    type="email"
                    required
                    value={backupEmail}
                    onChange={(e) => setBackupEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-full border border-[#171A3D]/20 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-[#F26E22] focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  disabled={backupBusy}
                  className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#171A3D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#23275E] disabled:opacity-60"
                >
                  {backupBusy ? "Sending…" : "Link Email"}
                </button>
              </form>
            </div>
            {backupStatus ? (
              <p className="mt-3 text-xs font-medium text-emerald-800">{backupStatus}</p>
            ) : null}
          </section>
        ) : null}
      </main>
    </div>
  );
}
