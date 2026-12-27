"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  Compass,
  Copy,
  Download,
  Headphones,
  HelpCircle,
  KeyRound,
  Loader2,
  Mic,
  PhoneCall,
  Plus,
  QrCode,
  Share2,
  Sparkles,
  Star,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from "lucide-react";
import { fetchJsonWithCache, invalidateCachePrefix } from "@/lib/client/cache";
import {
  clearSessionCache,
  formatDateShort,
  getStoredFamilyId,
  setStoredFamilyId,
} from "@/lib/client/session";
import type {
  FamilyRow,
  JoinRequestRow,
  MaskedFamilyMember,
  NotificationRow,
  TripRow,
} from "@/lib/types";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";
import { EmptyFamilyState } from "./EmptyFamilyState";
import { FloatingNav } from "./FloatingNav";
import { PwaGuideModal, usePwaInstall } from "./PwaManager";

interface DashboardResponse {
  family: FamilyRow;
  viewer_member: MaskedFamilyMember;
  all_memberships: Array<{
    family_id: string;
    family_name: string;
    is_sandbox: boolean;
    role: string;
  }>;
  stats: {
    photos: number;
    stories: number;
    drafts: number;
    members: number;
    trips: number;
    open_queries: number;
    pending_joins: number;
    duplicates: number;
  };
  members: MaskedFamilyMember[];
  trips: TripRow[];
  recent_photos: Array<{
    id: string;
    occasion: string | null;
    coarse_location: string | null;
    signed_url: string | null;
    story_count: number;
    first_story_id?: string | null;
    has_combined: boolean;
    combined_text: string | null;
  }>;
  questions: Array<{
    id: string;
    question_text: string | null;
    status: "open" | "answered";
    asker_name: string;
    target_name: string | null;
    created_at: string;
  }>;
  join_requests: JoinRequestRow[];
  notifications: NotificationRow[];
  unread_notifications: number;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function DashboardClient() {
  const searchParams = useSearchParams();
  const highlightTab = searchParams.get("tab") ?? "overview";
  const pwa = usePwaInstall();

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [noFamily, setNoFamily] = useState(false);

  const [supportName, setSupportName] = useState("");
  const [supportPhone, setSupportPhone] = useState("");
  const [savingSupport, setSavingSupport] = useState(false);

  const [myPhone, setMyPhone] = useState("");
  const [savingMyPhone, setSavingMyPhone] = useState(false);

  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [joining, setJoining] = useState(false);

  const [freshCode, setFreshCode] = useState<{
    code: string;
    link: string;
    shareMessage: string;
    waUrl: string;
  } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState<"code" | "msg" | null>(null);

  const [combiningId, setCombiningId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const loadDashboard = useCallback(async (fid?: string | null) => {
    const query = fid ? `?family_id=${encodeURIComponent(fid)}` : "";
    const cacheKey = `dashboard:${fid ?? "default"}`;

    try {
      const result = await fetchJsonWithCache<DashboardResponse>(
        cacheKey,
        `/api/dashboard${query}`,
        (fresh) => {
          setData(fresh);
          setStoredFamilyId(fresh.family.id);
          setSupportName(fresh.family.admin_support_name ?? fresh.viewer_member.display_name);
          setSupportPhone(fresh.family.admin_support_phone ?? "");
          setMyPhone(fresh.viewer_member.phone_number ?? "");
          setJoinName((p) => p || fresh.viewer_member.display_name);
        }
      );
      setData(result);
      setStoredFamilyId(result.family.id);
      setSupportName(result.family.admin_support_name ?? result.viewer_member.display_name);
      setSupportPhone(result.family.admin_support_phone ?? "");
      setMyPhone(result.viewer_member.phone_number ?? "");
      setJoinName((p) => p || result.viewer_member.display_name);
      setNoFamily(false);
    } catch {
      setNoFamily(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(getStoredFamilyId());
  }, [loadDashboard]);

  const switchFamily = (fid: string) => {
    setStoredFamilyId(fid);
    clearSessionCache();
    setLoading(true);
    loadDashboard(fid);
  };

  const handleSaveSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setSavingSupport(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/family/support", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          family_id: data.family.id,
          admin_support_name: supportName,
          admin_support_phone: supportPhone,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save helpline.");
      invalidateCachePrefix("dashboard:");
      setStatusMsg("Saved! Every family member now sees this helpline inside alerts and Easy Listen Mode.");
      await loadDashboard(data.family.id);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not save helpline.");
    } finally {
      setSavingSupport(false);
    }
  };

  const handleSaveMyPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setSavingMyPhone(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/family/members/${data.viewer_member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone_number: myPhone.trim() || null }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save phone number.");
      invalidateCachePrefix("dashboard:");
      setStatusMsg("Your phone number is updated so family can call you in one tap.");
      await loadDashboard(data.family.id);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not save phone number.");
    } finally {
      setSavingMyPhone(false);
    }
  };

  const handleDecideJoin = async (id: string, decision: "approve" | "reject") => {
    if (!data) return;
    const res = await fetch(`/api/join-requests/${id}/decide`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      invalidateCachePrefix("dashboard:");
      setStatusMsg(decision === "approve" ? "Welcome! Member added to your family." : "Request declined.");
      await loadDashboard(data.family.id);
    }
  };

  const handleQuickInvite = async (role: "contributor" | "listener") => {
    if (!data) return;
    const res = await fetch("/api/invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        family_id: data.family.id,
        role,
        requires_approval: false,
        max_uses: 20,
        expires_in_days: 30,
      }),
    });
    const json = await res.json();
    if (res.ok && json.code) {
      const link = `https://smriti-sarvam.vercel.app/open?code=${encodeURIComponent(json.code)}`;
      setFreshCode({
        code: json.code,
        link,
        shareMessage: json.share_message,
        waUrl: `https://wa.me/?text=${encodeURIComponent(json.share_message)}`,
      });
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoining(true);
    setErrMsg(null);
    try {
      const res = await fetch("/api/family/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: joinCode, display_name: joinName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not join family.");
      setJoinCode("");
      if (json.status === "pending_approval") {
        setStatusMsg("Request sent! The family admin will approve you soon.");
      } else if (json.family_id) {
        invalidateCachePrefix("dashboard:");
        clearSessionCache();
        setStatusMsg("You joined the family!");
        switchFamily(json.family_id);
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not join family.");
    } finally {
      setJoining(false);
    }
  };

  const handleCombine = async (photoId: string) => {
    if (!data) return;
    setCombiningId(photoId);
    setErrMsg(null);
    try {
      const res = await fetch(`/api/photos/${photoId}/combine`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not combine stories.");
      invalidateCachePrefix("dashboard:");
      setStatusMsg("Stories combined smoothly with every speaker credited!");
      await loadDashboard(data.family.id);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not combine stories.");
    } finally {
      setCombiningId(null);
    }
  };

  const isAdmin = data?.viewer_member.role === "admin";
  const isEditor = isAdmin || data?.viewer_member.role === "contributor";

  return (
    <div className="min-h-screen bg-[#F4EFE6] pb-28 text-[#151624] lg:pb-20">
      <FloatingNav tone="editorial" />

      <main className="mx-auto max-w-6xl px-4 pt-24 sm:px-6 sm:pt-28">
        {loading && !data ? (
          <div className="space-y-6">
            <div className="skeleton-shimmer h-56 w-full rounded-[32px]" />
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="skeleton-shimmer h-80 rounded-[28px] lg:col-span-7" />
              <div className="skeleton-shimmer h-80 rounded-[28px] lg:col-span-5" />
            </div>
          </div>
        ) : noFamily || !data ? (
          <div className="space-y-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4E4B5C] hover:text-[#C94B1A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Welcome Page
            </Link>
            <EmptyFamilyState
              title="Start or join your family"
              description="Create a private family album, accept an invite code, or try the demo sandbox with sample stories."
            />
          </div>
        ) : (
          <div className="space-y-8">
            {/* ── MIDNIGHT-TWILIGHT FAMILY COMMAND HERO ── */}
            <section className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#1B1E4B] via-[#121436] to-[#0C0E24] p-6 text-[#FAF7F2] shadow-[0_32px_70px_-28px_rgba(12,14,36,0.65)] sm:p-9">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#C94B1A]/25 blur-3xl"
              />
              <div className="relative z-10 flex flex-col gap-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href="/"
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#FAF7F2] transition hover:bg-white/20"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Welcome Page
                    </Link>
                    <span className="rounded-full bg-[#E6BF70]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#E6BF70]">
                      {isAdmin ? "Family Admin" : isEditor ? "Contributor" : "Listener"}
                    </span>
                    {data.family.is_sandbox ? (
                      <span className="rounded-full bg-[#FF7A2F]/20 px-3 py-1 text-[11px] font-semibold text-[#FFD1BA]">
                        Demo Sandbox · 48h
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {data.all_memberships.length > 1 ? (
                      <select
                        aria-label="Switch family"
                        value={data.family.id}
                        onChange={(e) => switchFamily(e.target.value)}
                        className="rounded-full border border-white/25 bg-[#1B1E4B] px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        {data.all_memberships.map((m) => (
                          <option key={m.family_id} value={m.family_id}>
                            {m.family_name} ({m.role})
                          </option>
                        ))}
                      </select>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => pwa.setGuideOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                    >
                      <Download className="h-3.5 w-3.5 text-[#E6BF70]" />
                      {pwa.isInstalled ? "App Guide" : "Install App"}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h1 className="font-editorial text-4xl font-semibold leading-[1.02] tracking-tight sm:text-5xl lg:text-6xl">
                      {data.family.display_name}
                    </h1>
                    <p className="mt-2.5 text-sm text-[#D0CBE0] sm:text-base">
                      Welcome back, <strong className="text-white">{data.viewer_member.display_name}</strong>. Your photos, voice stories, questions, and reminders all live here.
                    </p>
                  </div>

                  {/* Primary Action Dock */}
                  <div className="flex flex-wrap gap-2.5">
                    <Link
                      href="/listen"
                      className="inline-flex items-center gap-2 rounded-full bg-[#FF7A2F] px-5 py-3 text-sm font-bold text-[#0E1126] shadow-lg transition hover:bg-[#FF9254]"
                    >
                      <Headphones className="h-4 w-4" />
                      Easy Listen Mode
                    </Link>
                    <Link
                      href="/add"
                      className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
                    >
                      <Mic className="h-4 w-4 text-[#E6BF70]" />
                      Record Story
                    </Link>
                  </div>
                </div>

                {/* Translucent KPI Stat Tiles */}
                <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
                  {[
                    { label: "Saved Photos", val: data.stats.photos, href: "/trips", icon: Compass },
                    { label: "Voice Stories", val: data.stats.stories, href: "/listen", icon: Headphones },
                    { label: "Family Members", val: data.stats.members, href: "/people", icon: Users },
                    { label: "Open Questions", val: data.stats.open_queries, href: "#queries-section", icon: HelpCircle },
                  ].map((s) => {
                    const Icon = s.icon;
                    return (
                      <Link
                        key={s.label}
                        href={s.href}
                        className="group rounded-2xl border border-white/12 bg-white/[0.06] p-4 transition hover:bg-white/[0.11]"
                      >
                        <div className="flex items-center justify-between text-[#D0CBE0]">
                          <span className="text-xs font-medium">{s.label}</span>
                          <Icon className="h-4 w-4 text-[#E6BF70] transition group-hover:scale-110" />
                        </div>
                        <div className="font-editorial mt-2 text-3xl font-semibold text-white sm:text-4xl">
                          {s.val}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Quick Nav Shortcuts */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { href: "/calendar", label: "Calendar & Birthdays", icon: CalendarDays },
                { href: "/trips", label: "Trips & Albums", icon: Compass },
                { href: "/people", label: "Family Directory", icon: Users },
                { href: "/add", label: "Upload & Follow-Ups", icon: Plus },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center justify-center gap-2 rounded-2xl border border-[#151624]/12 bg-white px-4 py-3.5 text-xs font-semibold text-[#151624] shadow-sm transition hover:-translate-y-0.5 hover:border-[#C94B1A] sm:text-sm"
                  >
                    <Icon className="h-4 w-4 text-[#C94B1A]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>

            {statusMsg ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm font-medium text-emerald-950">
                {statusMsg}
              </div>
            ) : null}
            {errMsg ? (
              <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-900">
                {errMsg}
              </div>
            ) : null}

            {/* Actionable Alerts */}
            {data.stats.open_queries > 0 || data.stats.pending_joins > 0 || data.stats.duplicates > 0 ? (
              <div className="grid gap-3 md:grid-cols-3">
                {data.stats.open_queries > 0 ? (
                  <a
                    href="#queries-section"
                    className="flex items-center gap-3 rounded-2xl border border-[#C94B1A]/35 bg-[#FFF5ED] p-4 text-sm font-medium text-[#8C310C] transition hover:bg-[#FFEBD9]"
                  >
                    <HelpCircle className="h-5 w-5 shrink-0" />
                    <span>
                      <strong>{data.stats.open_queries}</strong> family{" "}
                      {data.stats.open_queries === 1 ? "question waiting" : "questions waiting"}
                    </span>
                  </a>
                ) : null}
                {isAdmin && data.stats.pending_joins > 0 ? (
                  <a
                    href="#joins-section"
                    className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-medium text-emerald-950"
                  >
                    <UserPlus className="h-5 w-5 shrink-0" />
                    <span>
                      <strong>{data.stats.pending_joins}</strong> waiting to join
                    </span>
                  </a>
                ) : null}
                {isAdmin && data.stats.duplicates > 0 ? (
                  <Link
                    href="/add?tab=duplicates"
                    className="flex items-center gap-3 rounded-2xl border border-[#E6BF70] bg-[#FFFBF0] p-4 text-sm font-medium text-[#8A6200]"
                  >
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    <span>
                      <strong>{data.stats.duplicates}</strong> similar{" "}
                      {data.stats.duplicates === 1 ? "photo to review" : "photos to review"}
                    </span>
                  </Link>
                ) : null}
              </div>
            ) : null}

            {/* ── MAIN TWO-COLUMN WORKSPACE ── */}
            <div className="grid gap-7 lg:grid-cols-12">
              <div className="space-y-7 lg:col-span-7">
                {isAdmin && data.join_requests.length > 0 ? (
                  <section
                    id="joins-section"
                    className={`archival-card rounded-[28px] p-6 sm:p-7 ${
                      highlightTab === "joins" ? "ring-2 ring-[#C94B1A]" : ""
                    }`}
                  >
                    <h2 className="font-editorial text-2xl font-semibold">
                      People Waiting to Join
                    </h2>
                    <ul className="mt-4 space-y-2.5">
                      {data.join_requests.map((r) => (
                        <li
                          key={r.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#151624]/10 bg-[#FAF7F2] px-4 py-3 text-sm"
                        >
                          <div>
                            <div className="font-semibold">{r.requested_name}</div>
                            <div className="text-xs capitalize text-[#4E4B5C]">
                              Asking to join as {r.requested_role}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleDecideJoin(r.id, "approve")}
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white"
                            >
                              <UserCheck className="h-3.5 w-3.5" /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDecideJoin(r.id, "reject")}
                              className="inline-flex items-center gap-1 rounded-full border border-red-200 px-3.5 py-1.5 text-xs font-semibold text-red-700"
                            >
                              <UserX className="h-3.5 w-3.5" /> Decline
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {/* Recent Photos, Multi-Voice Combine & Printable QR Postcard */}
                <section className="archival-card rounded-[28px] p-6 sm:p-7">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-editorial text-3xl font-semibold">
                        Recent Family Moments
                      </h2>
                      <p className="text-xs text-[#4E4B5C]">
                        Combine multiple voices on one picture or print a QR postcard.
                      </p>
                    </div>
                    <Link href="/trips" className="shrink-0 text-xs font-semibold text-[#C94B1A] hover:underline">
                      All albums →
                    </Link>
                  </div>

                  {data.recent_photos.length === 0 ? (
                    <div className="mt-5 rounded-2xl border border-dashed border-[#151624]/20 bg-[#FAF7F2] p-8 text-center">
                      <p className="text-sm text-[#4E4B5C]">
                        Upload your first photo and 30-second voice story in Add Story.
                      </p>
                      <Link
                        href="/add"
                        className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#C94B1A] px-5 py-2.5 text-xs font-semibold text-white"
                      >
                        <Mic className="h-3.5 w-3.5" /> Add First Story
                      </Link>
                    </div>
                  ) : (
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      {data.recent_photos.map((p) => (
                        <div
                          key={p.id}
                          className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#151624]/10 bg-[#FAF7F2]"
                        >
                          <div>
                            <div className="relative aspect-[16/10] w-full overflow-hidden">
                              {p.signed_url ? (
                                <img
                                  src={p.signed_url}
                                  alt={p.occasion ?? "Family photo"}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <ArchivalPlaceholder hint={p.occasion ?? p.coarse_location} />
                              )}
                              <span className="absolute right-2.5 top-2.5 rounded-full bg-[#121436]/85 px-2.5 py-1 text-[10px] font-bold text-[#E6BF70]">
                                {p.story_count} {p.story_count === 1 ? "voice" : "voices"}
                              </span>
                            </div>
                            <div className="p-4">
                              <div className="font-editorial text-xl font-semibold leading-tight">
                                {p.occasion ?? p.coarse_location ?? "Family Memory"}
                              </div>
                              {p.coarse_location && p.occasion ? (
                                <div className="mt-0.5 text-[11px] text-[#4E4B5C]">
                                  {p.coarse_location}
                                </div>
                              ) : null}
                              {p.combined_text ? (
                                <p className="mt-2.5 line-clamp-3 rounded-xl border border-[#E6BF70]/50 bg-[#FFFBF0] p-2.5 text-[11px] leading-relaxed text-[#4E4B5C]">
                                  <strong className="text-[#8A6200]">Combined story:</strong>{" "}
                                  {p.combined_text}
                                </p>
                              ) : null}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 px-4 pb-4">
                            {isEditor && p.story_count >= 2 ? (
                              <button
                                type="button"
                                onClick={() => handleCombine(p.id)}
                                disabled={combiningId === p.id}
                                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#151624] px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-[#C94B1A] disabled:opacity-60"
                              >
                                {combiningId === p.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Sparkles className="h-3 w-3 text-[#E6BF70]" />
                                )}
                                {p.has_combined ? "Refresh Combined" : `Combine ${p.story_count} Voices`}
                              </button>
                            ) : null}
                            {p.first_story_id ? (
                              <Link
                                href={`/memory/${p.first_story_id}/card`}
                                className="inline-flex items-center justify-center gap-1 rounded-full border border-[#151624]/18 bg-white px-3 py-2 text-[11px] font-semibold text-[#151624] hover:border-[#C94B1A]"
                              >
                                <QrCode className="h-3.5 w-3.5 text-[#C94B1A]" />
                                QR Postcard
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Family Questions Inbox */}
                <section
                  id="queries-section"
                  className={`archival-card rounded-[28px] p-6 sm:p-7 ${
                    highlightTab === "queries" ? "ring-2 ring-[#C94B1A]" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-editorial text-2xl font-semibold">
                      Family Questions Inbox
                    </h2>
                    <Link
                      href="/add?tab=questions"
                      className="text-xs font-semibold text-[#C94B1A] hover:underline"
                    >
                      Ask / Share link →
                    </Link>
                  </div>
                  {data.questions.length === 0 ? (
                    <p className="mt-3 text-sm text-[#4E4B5C]">
                      No questions yet. Whenever an elder asks something Smriti doesn&apos;t know yet, it shows up here with alerts!
                    </p>
                  ) : (
                    <ul className="mt-4 space-y-3">
                      {data.questions.map((q) => (
                        <li
                          key={q.id}
                          className="rounded-2xl border border-[#151624]/10 bg-[#FAF7F2] p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                q.status === "answered"
                                  ? "bg-emerald-100 text-emerald-900"
                                  : "bg-[#FFF5ED] text-[#C94B1A]"
                              }`}
                            >
                              {q.status === "answered" ? "Answered" : "Waiting"}
                            </span>
                            <span className="text-[11px] text-[#4E4B5C]">
                              {formatDateShort(q.created_at)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm font-semibold">
                            {q.question_text ?? "Spoken voice question"}
                          </p>
                          <p className="mt-1 text-xs text-[#4E4B5C]">
                            Asked by {q.asker_name}
                            {q.target_name ? ` · For ${q.target_name}` : ""}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              {/* Right 5 columns */}
              <div className="space-y-7 lg:col-span-5">
                {/* Family Members with Initials Avatars */}
                <section className="archival-card rounded-[28px] p-6 sm:p-7">
                  <div className="flex items-center justify-between">
                    <h2 className="font-editorial text-2xl font-semibold">
                      Who&apos;s in Your Family
                    </h2>
                    <Link href="/people" className="text-xs font-semibold text-[#C94B1A] hover:underline">
                      Manage →
                    </Link>
                  </div>
                  <ul className="mt-4 space-y-2.5">
                    {data.members.map((m) => (
                      <li
                        key={m.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#151624]/10 bg-[#FAF7F2] px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                              m.is_deceased
                                ? "bg-[#F5C451]/35 text-[#8A6200]"
                                : "bg-[#151624] text-[#FAF7F2]"
                            }`}
                          >
                            {m.is_deceased ? (
                              <Star className="h-4 w-4 fill-[#F5C451] text-[#C88E1A]" />
                            ) : (
                              getInitials(m.display_name)
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold">
                              {m.display_name}
                            </div>
                            <div className="text-[11px] capitalize text-[#4E4B5C]">
                              {m.is_deceased ? "In Loving Memory" : m.role}
                              {m.is_self ? " · You" : ""}
                            </div>
                          </div>
                        </div>
                        {!m.is_deceased && m.can_call && m.phone_number ? (
                          <a
                            href={`tel:${m.phone_number}`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800"
                          >
                            <PhoneCall className="h-3 w-3" />
                            Call
                          </a>
                        ) : null}
                      </li>
                    ))}
                  </ul>

                  <form onSubmit={handleSaveMyPhone} className="mt-4 border-t border-[#151624]/10 pt-4">
                    <label className="text-xs font-semibold text-[#4E4B5C]">
                      Your phone number (for one-tap calls)
                      <div className="mt-1.5 flex gap-2">
                        <input
                          value={myPhone}
                          onChange={(e) => setMyPhone(e.target.value)}
                          placeholder="+91 98XXXXXXXX"
                          className="min-w-0 flex-1 rounded-full border border-[#151624]/15 bg-[#FAF7F2] px-3.5 py-2 text-xs"
                        />
                        <button
                          type="submit"
                          disabled={savingMyPhone}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#151624] px-4 py-2 text-xs font-semibold text-white"
                        >
                          <Check className="h-3 w-3" />
                          Save
                        </button>
                      </div>
                    </label>
                  </form>
                </section>

                {/* Helpline */}
                <section className="archival-card rounded-[28px] p-6">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C94B1A]">
                    <PhoneCall className="h-4 w-4" />
                    <span>Family Help Number</span>
                  </div>
                  {isAdmin ? (
                    <form onSubmit={handleSaveSupport} className="mt-3 space-y-2.5">
                      <p className="text-xs text-[#4E4B5C]">
                        Shown in alerts and Easy Listen Mode so anyone stuck can call you in one tap.
                      </p>
                      <input
                        required
                        value={supportName}
                        onChange={(e) => setSupportName(e.target.value)}
                        placeholder="Helper name (e.g., Riya)"
                        className="w-full rounded-xl border border-[#151624]/15 bg-[#FAF7F2] px-3 py-2 text-sm"
                      />
                      <input
                        required
                        value={supportPhone}
                        onChange={(e) => setSupportPhone(e.target.value)}
                        placeholder="+91 98XXXXXXXX"
                        className="w-full rounded-xl border border-[#151624]/15 bg-[#FAF7F2] px-3 py-2 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={savingSupport}
                        className="w-full rounded-full bg-[#C94B1A] py-2.5 text-xs font-semibold text-white hover:bg-[#B84014] disabled:opacity-60"
                      >
                        {savingSupport ? "Saving…" : "Save Helpline & Alert Family"}
                      </button>
                    </form>
                  ) : data.family.admin_support_phone ? (
                    <div className="mt-3">
                      <p className="text-sm text-[#4E4B5C]">
                        Need help? Call{" "}
                        <strong className="text-[#151624]">
                          {data.family.admin_support_name || "Family Admin"}
                        </strong>.
                      </p>
                      <a
                        href={`tel:${data.family.admin_support_phone}`}
                        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#C94B1A] py-3 text-sm font-semibold text-white"
                      >
                        <PhoneCall className="h-4 w-4" />
                        Call {data.family.admin_support_phone}
                      </a>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-[#4E4B5C]">
                      No help number added yet.
                    </p>
                  )}
                </section>

                {/* Invite Family (Admin) */}
                {isAdmin ? (
                  <section className="archival-card rounded-[28px] p-6">
                    <h2 className="font-editorial text-xl font-semibold">
                      Invite More Family
                    </h2>
                    <p className="mt-1 text-xs text-[#4E4B5C]">
                      Create a clickable WhatsApp invite card for relatives or elders.
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleQuickInvite("contributor")}
                        className="rounded-full bg-[#151624] py-2 text-xs font-semibold text-white hover:bg-[#C94B1A]"
                      >
                        + Contributor
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickInvite("listener")}
                        className="rounded-full border border-[#151624]/20 bg-white py-2 text-xs font-semibold hover:border-[#C94B1A]"
                      >
                        + Elder Listener
                      </button>
                    </div>
                    {freshCode ? (
                      <div className="mt-3 overflow-hidden rounded-2xl border border-[#151624]/15 bg-[#FCF9F3]">
                        <div className="bg-gradient-to-r from-[#1B1E4B] to-[#121436] px-3.5 py-2 text-[11px] font-semibold text-[#E6BF70]">
                          Smriti · Invite Card Ready
                        </div>
                        <div className="space-y-2.5 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <code className="rounded-lg bg-[#151624] px-2.5 py-1 text-xs font-bold tracking-wider text-[#E6BF70]">
                              {freshCode.code}
                            </code>
                            <button
                              type="button"
                              onClick={async () => {
                                await navigator.clipboard.writeText(freshCode.code);
                                setCopiedInvite("code");
                                setTimeout(() => setCopiedInvite(null), 1800);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-[#151624]/20 bg-white px-2.5 py-1 text-[11px] font-semibold"
                            >
                              {copiedInvite === "code" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                              {copiedInvite === "code" ? "Copied" : "Copy Code"}
                            </button>
                          </div>
                          <a
                            href={freshCode.link}
                            target="_blank"
                            rel="noreferrer"
                            className="block truncate rounded-lg border border-[#151624]/10 bg-white px-2.5 py-1.5 text-[11px] text-[#A83C12] underline"
                          >
                            {freshCode.link}
                          </a>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await navigator.clipboard.writeText(freshCode.shareMessage);
                                setCopiedInvite("msg");
                                setTimeout(() => setCopiedInvite(null), 1800);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-[#151624]/15 bg-white px-3 py-1 text-[11px] font-semibold"
                            >
                              <Copy className="h-3 w-3" />
                              {copiedInvite === "msg" ? "Copied!" : "Copy Message"}
                            </button>
                            <a
                              href={freshCode.waUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3 py-1 text-[11px] font-semibold text-white"
                            >
                              <Share2 className="h-3 w-3" />
                              WhatsApp
                            </a>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </section>
                ) : null}

                {/* Join Another Family */}
                <section className="archival-card rounded-[28px] p-6">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C94B1A]">
                    <KeyRound className="h-4 w-4" />
                    <span>Have an Invite Code?</span>
                  </div>
                  <form onSubmit={handleAcceptInvite} className="mt-3 space-y-2.5">
                    <input
                      required
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="XXXXX-XXXXX"
                      className="w-full rounded-xl border border-[#151624]/15 bg-[#FAF7F2] px-3 py-2 font-mono text-sm uppercase"
                    />
                    <input
                      required
                      value={joinName}
                      onChange={(e) => setJoinName(e.target.value)}
                      placeholder="Your name"
                      className="w-full rounded-xl border border-[#151624]/15 bg-[#FAF7F2] px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={joining}
                      className="w-full rounded-full bg-[#151624] py-2.5 text-xs font-semibold text-white hover:bg-[#C94B1A] disabled:opacity-60"
                    >
                      {joining ? "Joining…" : "Accept Invite & Join"}
                    </button>
                  </form>
                </section>
              </div>
            </div>
          </div>
        )}
      </main>

      <PwaGuideModal
        open={pwa.guideOpen}
        onClose={() => pwa.setGuideOpen(false)}
        canPromptInstall={pwa.canPromptInstall}
        onInstallClick={pwa.promptInstall}
        isIos={pwa.isIos}
        isInstalled={pwa.isInstalled}
      />
    </div>
  );
}
