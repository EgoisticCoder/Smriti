"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Accessibility,
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  Compass,
  Download,
  Edit3,
  Headphones,
  HelpCircle,
  KeyRound,
  Loader2,
  Mic,
  Moon,
  PhoneCall,
  Plus,
  QrCode,
  Share2,
  Sparkles,
  Star,
  Sun,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from "lucide-react";
import { useDashboardTheme } from "@/hooks/useDashboardTheme";
import { fetchJsonWithCache, invalidateCachePrefix } from "@/lib/client/cache";
import {
  clearSessionCache,
  formatDateShort,
  getStoredFamilyId,
  setStoredFamilyId,
} from "@/lib/client/session";
import { buildInviteShareData, buildReplyShareData } from "@/lib/share/whatsapp";
import type {
  FamilyRow,
  JoinRequestRow,
  MaskedFamilyMember,
  NotificationRow,
  TripRow,
} from "@/lib/types";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";
import { AppLoading } from "./AppLoading";
import { EmptyFamilyState } from "./EmptyFamilyState";
import { FloatingNav } from "./FloatingNav";
import { useLanguage } from "./LanguageProvider";
import { triggerNotificationsRefresh } from "./NotificationBell";
import { PwaGuideModal, usePwaInstall } from "./PwaManager";
import { ShareActionCard } from "./ShareActionCard";
import { useToast } from "./ToastProvider";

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
  const router = useRouter();
  const { t } = useLanguage();
  const { theme, isDark, toggleTheme } = useDashboardTheme("dashboard", "light");
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const highlightTab = searchParams.get("tab") ?? "overview";
  const roleViewParam = searchParams.get("role_view");
  const pwa = usePwaInstall();

  const [previewRole, setPreviewRole] = useState<"contributor" | "listener" | null>(null);
  const [answeringQId, setAnsweringQId] = useState<string | null>(null);
  const [sharedReplyCard, setSharedReplyCard] = useState<ReturnType<typeof buildReplyShareData> | null>(null);

  useEffect(() => {
    const prevScheme = document.documentElement.style.colorScheme;
    const prevBg = document.body.style.backgroundColor;
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
    document.body.style.backgroundColor = isDark ? "#141210" : "#F4EFE6";
    return () => {
      document.documentElement.style.colorScheme = prevScheme;
      document.body.style.backgroundColor = prevBg;
    };
  }, [isDark]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (roleViewParam === "contributor" || roleViewParam === "listener") {
      setPreviewRole(roleViewParam);
    } else {
      const saved = window.sessionStorage.getItem("smriti_preview_role");
      if (saved === "contributor" || saved === "listener") {
        setPreviewRole(saved);
      }
    }
  }, [roleViewParam]);

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [noFamily, setNoFamily] = useState(false);

  // Rename family
  const [renamingFamily, setRenamingFamily] = useState(false);
  const [familyDraft, setFamilyDraft] = useState("");
  const [savingFamilyName, setSavingFamilyName] = useState(false);

  // Inline rename member (self or admin editing anyone)
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberNameDraft, setMemberNameDraft] = useState("");
  const [savingMemberName, setSavingMemberName] = useState(false);

  const [supportName, setSupportName] = useState("");
  const [supportPhone, setSupportPhone] = useState("");
  const [savingSupport, setSavingSupport] = useState(false);

  const [myPhone, setMyPhone] = useState("");
  const [savingMyPhone, setSavingMyPhone] = useState(false);

  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [joining, setJoining] = useState(false);

  const [freshInvite, setFreshInvite] = useState<ReturnType<typeof buildInviteShareData> | null>(
    null
  );
  const [combiningId, setCombiningId] = useState<string | null>(null);

  const loadDashboard = useCallback(async (fid?: string | null) => {
    const query = fid ? `?family_id=${encodeURIComponent(fid)}` : "";
    const cacheKey = `dashboard:${fid ?? "default"}`;

    try {
      const apply = (fresh: DashboardResponse) => {
        setData(fresh);
        setStoredFamilyId(fresh.family.id);
        setFamilyDraft(fresh.family.display_name);
        setSupportName(fresh.family.admin_support_name ?? fresh.viewer_member.display_name);
        setSupportPhone(fresh.family.admin_support_phone ?? "");
        setMyPhone(fresh.viewer_member.phone_number ?? "");
        setJoinName((p) => p || fresh.viewer_member.display_name);
      };
      const result = await fetchJsonWithCache<DashboardResponse>(
        cacheKey,
        `/api/dashboard${query}`,
        apply
      );
      apply(result);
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
    window.dispatchEvent(new CustomEvent("smriti:family-change", { detail: fid }));
    loadDashboard(fid);
  };

  const handleRenameFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !familyDraft.trim()) return;
    setSavingFamilyName(true);
    try {
      const res = await fetch("/api/family", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ family_id: data.family.id, display_name: familyDraft.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not rename family.");
      setRenamingFamily(false);
      invalidateCachePrefix("dashboard:");
      showToast(t("familyRenamed"), { tone: "success", body: json.family.display_name });
      await loadDashboard(data.family.id);
      triggerNotificationsRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Rename failed.", { tone: "error" });
    } finally {
      setSavingFamilyName(false);
    }
  };

  const handleSaveMemberName = async (memberId: string) => {
    if (!data || !memberNameDraft.trim()) return;
    setSavingMemberName(true);
    try {
      const res = await fetch(`/api/family/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: memberNameDraft.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not rename member.");
      setEditingMemberId(null);
      invalidateCachePrefix("dashboard:");
      invalidateCachePrefix(`members:${data.family.id}`);
      showToast(t("memberUpdated"), { tone: "success", body: memberNameDraft.trim() });
      await loadDashboard(data.family.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Rename failed.", { tone: "error" });
    } finally {
      setSavingMemberName(false);
    }
  };

  const handleSaveSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setSavingSupport(true);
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
      showToast("Helpline saved!", {
        tone: "success",
        body: "Visible in alerts, Easy Listen, and Senior Mode.",
      });
      triggerNotificationsRefresh();
      await loadDashboard(data.family.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save helpline.", {
        tone: "error",
      });
    } finally {
      setSavingSupport(false);
    }
  };

  const handleSaveMyPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setSavingMyPhone(true);
    try {
      const res = await fetch(`/api/family/members/${data.viewer_member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone_number: myPhone.trim() || null }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save phone number.");
      invalidateCachePrefix("dashboard:");
      showToast("Phone number updated!", { tone: "success" });
      await loadDashboard(data.family.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save phone.", { tone: "error" });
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
      showToast(
        decision === "approve" ? "Member approved!" : "Request declined",
        { tone: decision === "approve" ? "success" : "info" }
      );
      triggerNotificationsRefresh();
      await loadDashboard(data.family.id);
    } else {
      showToast("Could not update request.", { tone: "error" });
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
      setFreshInvite(
        buildInviteShareData({
          familyName: data.family.display_name,
          code: json.code,
          role,
        })
      );
      showToast("Invite card ready!", { tone: "success" });
    } else {
      showToast(json.error || "Could not create invite.", { tone: "error" });
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoining(true);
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
        showToast("Request sent!", {
          tone: "info",
          body: "Your family admin will approve you soon.",
        });
      } else if (json.family_id) {
        invalidateCachePrefix("dashboard:");
        clearSessionCache();
        showToast("Welcome to the family!", { tone: "success" });
        triggerNotificationsRefresh();
        switchFamily(json.family_id);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not join family.", { tone: "error" });
    } finally {
      setJoining(false);
    }
  };

  const handleCombine = async (photoId: string) => {
    if (!data) return;
    setCombiningId(photoId);
    try {
      const res = await fetch(`/api/photos/${photoId}/combine`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not combine stories.");
      invalidateCachePrefix("dashboard:");
      showToast("Stories combined!", {
        tone: "success",
        body: "Every speaker is credited by name.",
      });
      await loadDashboard(data.family.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not combine stories.", {
        tone: "error",
      });
    } finally {
      setCombiningId(null);
    }
  };

  const handleAnswerQuestion = async (qId: string, qText: string | null, openNow: boolean) => {
    setAnsweringQId(qId);
    try {
      const res = await fetch(`/api/questions/${encodeURIComponent(qId)}/reply-link`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not prepare reply link.");
      if (openNow && json.reply_path) {
        router.push(json.reply_path);
        return;
      }
      setSharedReplyCard(
        buildReplyShareData({
          questionText: qText || "Family memory question",
          replyUrl: json.reply_link,
        })
      );
      showToast("48h reply link ready!", { tone: "success" });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not open reply.", { tone: "error" });
    } finally {
      setAnsweringQId(null);
    }
  };

  const realIsAdmin = data?.viewer_member.role === "admin";
  const isPreviewingLowerRole = Boolean(realIsAdmin && previewRole);
  const isAdmin = Boolean(realIsAdmin && !previewRole);
  const isEditor = isAdmin || previewRole === "contributor" || data?.viewer_member.role === "contributor";

  return (
    <div
      className={`min-h-screen pb-28 transition-colors xl:pb-20 ${
        isDark ? "dashboard-dark bg-[#141210] text-[#F5F1E9]" : "bg-[#F4EFE6] text-[#151624]"
      }`}
    >
      <FloatingNav tone="editorial" surfaceTheme={theme} />

      <main className="mx-auto max-w-6xl px-3.5 pt-24 sm:px-6 sm:pt-28">
        {loading && !data ? (
          <AppLoading />
        ) : noFamily || !data ? (
          <div className="space-y-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4E4B5C] hover:text-[#C94B1A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("backToWelcome")}
            </Link>
            <EmptyFamilyState
              title="Start or join your family"
              description="Create a private family album, accept an invite code, or try the demo sandbox with sample stories."
            />
          </div>
        ) : (
          <div className="space-y-7">
            {/* Single-phone role preview banner — shown ONLY when a real DB admin previews Contributor/Listener view */}
            {isPreviewingLowerRole ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6BF70] bg-[#FFFBF0] px-4 py-3 text-xs font-medium text-[#7C5600] sm:text-sm">
                <span>
                  Viewing as <strong className="capitalize">{previewRole}</strong> (your real Admin access is completely safe).
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      window.sessionStorage.removeItem("smriti_preview_role");
                    }
                    setPreviewRole(null);
                    window.history.replaceState({}, "", "/dashboard");
                  }}
                  className="cursor-pointer rounded-full bg-[#151624] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#C94B1A]"
                >
                  {t("dashReturnAdmin")}
                </button>
              </div>
            ) : null}

            {/* ── TWILIGHT COMMAND HERO (zero heavy blur-3xl blobs for 60fps mobile!) ── */}
            <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#1B1E4B] via-[#121436] to-[#0C0E24] p-5 text-[#FAF7F2] shadow-[0_28px_60px_-28px_rgba(12,14,36,0.6)] sm:rounded-[32px] sm:p-9">
              <div className="relative z-10 flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href="/"
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#FAF7F2] transition hover:bg-white/20"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      {t("backToWelcome")}
                    </Link>
                    <span className="rounded-full bg-[#E6BF70]/15 px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#E6BF70]">
                      {isAdmin ? t("dashAdmin") : isEditor ? t("dashContributor") : t("dashListener")}
                    </span>
                    {data.family.is_sandbox ? (
                      <span className="rounded-full bg-[#FF7A2F]/20 px-2.5 py-1 text-[10.5px] font-semibold text-[#FFD1BA]">
                        {t("dashDemoBadge")}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleTheme}
                      aria-label={isDark ? t("themeLight") : t("themeDark")}
                      title={isDark ? t("themeLight") : t("themeDark")}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                    >
                      {isDark ? <Sun className="h-3.5 w-3.5 text-[#E6BF70]" /> : <Moon className="h-3.5 w-3.5 text-[#E6BF70]" />}
                      <span className="hidden sm:inline">{isDark ? t("themeLight") : t("themeDark")}</span>
                    </button>
                    {data.all_memberships.length > 1 ? (
                      <select
                        aria-label="Switch family"
                        value={data.family.id}
                        onChange={(e) => switchFamily(e.target.value)}
                        className="max-w-[200px] rounded-full border border-white/25 bg-[#1B1E4B] px-3 py-1.5 text-xs font-semibold text-white"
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
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                    >
                      <Download className="h-3.5 w-3.5 text-[#E6BF70]" />
                      <span className="hidden sm:inline">
                        {pwa.isInstalled ? "App Guide" : t("installBtn")}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Family name + inline Rename (admin) */}
                <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                  <div className="min-w-0 flex-1">
                    {renamingFamily ? (
                      <form onSubmit={handleRenameFamily} className="flex flex-wrap items-center gap-2">
                        <input
                          required
                          value={familyDraft}
                          onChange={(e) => setFamilyDraft(e.target.value)}
                          maxLength={80}
                          aria-label="New family name"
                          className="min-w-0 flex-1 rounded-2xl border border-[#E6BF70]/60 bg-white/10 px-4 py-2 font-editorial text-2xl text-white placeholder-white/50 sm:max-w-md sm:text-3xl"
                        />
                        <button
                          type="submit"
                          disabled={savingFamilyName}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FF7A2F] px-4 py-2 text-xs font-bold text-[#0E1126]"
                        >
                          {savingFamilyName ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          {t("saveChanges")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingFamily(false);
                            setFamilyDraft(data.family.display_name);
                          }}
                          className="inline-flex cursor-pointer items-center rounded-full border border-white/25 px-3 py-2 text-xs text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3">
                        <h1 className="font-editorial break-words text-3xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
                          {data.family.display_name}
                        </h1>
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => {
                              setFamilyDraft(data.family.display_name);
                              setRenamingFamily(true);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#E6BF70] hover:bg-white/20"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>{t("renameFamily")}</span>
                          </button>
                        ) : null}
                      </div>
                    )}
                    <p className="mt-2 text-sm text-[#D0CBE0]">
                      {t("welcomeBack")},{" "}
                      <strong className="text-white">{data.viewer_member.display_name}</strong>.
                    </p>
                  </div>

                  {/* Primary Action Dock */}
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href="/listen"
                      className="inline-flex items-center gap-2 rounded-full bg-[#FF7A2F] px-4 py-2.5 text-xs font-bold text-[#0E1126] shadow-lg transition hover:bg-[#FF9254] sm:px-5 sm:py-3 sm:text-sm"
                    >
                      <Headphones className="h-4 w-4" />
                      {t("navListen")}
                    </Link>
                    <Link
                      href="/senior"
                      className="inline-flex items-center gap-2 rounded-full border border-emerald-300/40 bg-emerald-600/25 px-4 py-2.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-600/40 sm:py-3 sm:text-sm"
                    >
                      <Accessibility className="h-4 w-4" />
                      {t("navSeniorMode")}
                    </Link>
                    <Link
                      href="/add"
                      className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20 sm:py-3 sm:text-sm"
                    >
                      <Mic className="h-4 w-4 text-[#E6BF70]" />
                      {t("navAddStory")}
                    </Link>
                  </div>
                </div>

                {/* KPI Stat Tiles */}
                <div className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-4 sm:gap-3">
                  {[
                    { label: t("statPhotos"), val: data.stats.photos, href: "/trips", icon: Compass },
                    { label: t("statStories"), val: data.stats.stories, href: "/listen", icon: Headphones },
                    { label: t("statMembers"), val: data.stats.members, href: "/people", icon: Users },
                    { label: t("statOpenQuestions"), val: data.stats.open_queries, href: "#queries-section", icon: HelpCircle },
                  ].map((s) => {
                    const Icon = s.icon;
                    return (
                      <Link
                        key={s.label}
                        href={s.href}
                        className="group rounded-2xl border border-white/12 bg-white/[0.06] p-3.5 transition hover:bg-white/[0.11] sm:p-4"
                      >
                        <div className="flex items-center justify-between gap-1 text-[#D0CBE0]">
                          <span className="truncate text-[11px] font-medium sm:text-xs">
                            {s.label}
                          </span>
                          <Icon className="h-4 w-4 shrink-0 text-[#E6BF70]" />
                        </div>
                        <div className="font-editorial mt-1.5 text-3xl font-semibold text-white">
                          {s.val}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Quick Nav Shortcuts */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
              {[
                { href: "/calendar", label: t("navCalendar"), icon: CalendarDays },
                { href: "/trips", label: t("navTrips"), icon: Compass },
                { href: "/people", label: t("navPeople"), icon: Users },
                { href: "/add", label: t("navAddStory"), icon: Plus },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="dash-shortcut flex min-w-0 items-center justify-center gap-2 rounded-2xl border border-[#151624]/12 bg-white px-3 py-3 text-xs font-semibold text-[#151624] shadow-sm transition hover:-translate-y-0.5 hover:border-[#C94B1A] sm:text-sm"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[#C94B1A]" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>

            {/* Actionable Alert Strip */}
            {data.stats.open_queries > 0 || data.stats.pending_joins > 0 || data.stats.duplicates > 0 ? (
              <div className="grid gap-3 md:grid-cols-3">
                {data.stats.open_queries > 0 ? (
                  <a
                    href="#queries-section"
                    className="flex items-center gap-3 rounded-2xl border border-[#C94B1A]/35 bg-[#FFF5ED] p-4 text-sm font-medium text-[#8C310C]"
                  >
                    <HelpCircle className="h-5 w-5 shrink-0" />
                    <span>
                      <strong>{data.stats.open_queries}</strong> {t("dashOpenQuestionsAlert")}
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
                      <strong>{data.stats.pending_joins}</strong> {t("dashJoinsAlert")}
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
                      <strong>{data.stats.duplicates}</strong> {t("dashDupesAlert")}
                    </span>
                  </Link>
                ) : null}
              </div>
            ) : null}

            {/* ── MAIN TWO-COLUMN WORKSPACE ── */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                {isAdmin && data.join_requests.length > 0 ? (
                  <section
                    id="joins-section"
                    className={`archival-card rounded-[26px] p-5 sm:p-7 ${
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
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{r.requested_name}</div>
                            <div className="text-xs capitalize text-[#4E4B5C]">
                              {r.requested_role}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleDecideJoin(r.id, "approve")}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white"
                            >
                              <UserCheck className="h-3.5 w-3.5" /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDecideJoin(r.id, "reject")}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-red-200 px-3.5 py-1.5 text-xs font-semibold text-red-700"
                            >
                              <UserX className="h-3.5 w-3.5" /> Decline
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {/* Recent Moments */}
                <section className="archival-card rounded-[26px] p-5 sm:p-7">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-editorial text-2xl font-semibold sm:text-3xl">
                      {t("recentMomentsTitle")}
                    </h2>
                    <Link href="/trips" className="shrink-0 text-xs font-semibold text-[#C94B1A] hover:underline">
                      {t("navTrips")} →
                    </Link>
                  </div>

                  {data.recent_photos.length === 0 ? (
                    <div className="mt-5 rounded-2xl border border-dashed border-[#151624]/20 bg-[#FAF7F2] p-8 text-center">
                      <Link
                        href="/add"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#C94B1A] px-5 py-2.5 text-xs font-semibold text-white"
                      >
                        <Mic className="h-3.5 w-3.5" /> {t("navAddStory")}
                      </Link>
                    </div>
                  ) : (
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      {data.recent_photos.map((p) => (
                        <div
                          key={p.id}
                          className="dash-subcard flex flex-col justify-between overflow-hidden rounded-2xl border border-[#151624]/10 bg-[#FAF7F2]"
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
                              {p.combined_text ? (
                                <p className="mt-2 line-clamp-3 rounded-xl border border-[#E6BF70]/50 bg-[#FFFBF0] p-2.5 text-[11px] leading-relaxed text-[#4E4B5C]">
                                  <strong className="text-[#8A6200]">Combined:</strong>{" "}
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
                                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#151624] px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-[#C94B1A] disabled:opacity-60"
                              >
                                {combiningId === p.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Sparkles className="h-3 w-3 text-[#E6BF70]" />
                                )}
                                {p.has_combined ? "Refresh" : `Combine ${p.story_count}`}
                              </button>
                            ) : null}
                            {p.first_story_id ? (
                              <Link
                                href={`/memory/${p.first_story_id}/card`}
                                className="inline-flex items-center justify-center gap-1 rounded-full border border-[#151624]/18 bg-white px-3 py-2 text-[11px] font-semibold text-[#151624] hover:border-[#C94B1A]"
                              >
                                <QrCode className="h-3.5 w-3.5 text-[#C94B1A]" />
                                QR
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Questions Inbox */}
                <section
                  id="queries-section"
                  className={`archival-card rounded-[26px] p-5 sm:p-7 ${
                    highlightTab === "queries" ? "ring-2 ring-[#C94B1A]" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-editorial text-2xl font-semibold">
                      {t("questionsInboxTitle")}
                    </h2>
                    <Link href="/add?tab=questions" className="shrink-0 text-xs font-semibold text-[#C94B1A] hover:underline">
                      {t("dashReplyLink")} →
                    </Link>
                  </div>
                  {sharedReplyCard ? (
                    <div className="mt-4">
                      <ShareActionCard compact dark={isDark} {...sharedReplyCard} />
                    </div>
                  ) : null}
                  {data.questions.length === 0 ? (
                    <p className="dash-muted mt-3 text-sm text-[#4E4B5C]">
                      {t("dashNoQuestions")}
                    </p>
                  ) : (
                    <ul className="mt-4 space-y-3">
                      {data.questions.map((q) => (
                        <li
                          key={q.id}
                          className="dash-subcard rounded-2xl border border-[#151624]/10 bg-[#FAF7F2] p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                q.status === "answered"
                                  ? "bg-emerald-100 text-emerald-900"
                                  : "bg-[#FFF5ED] text-[#C94B1A]"
                              }`}
                            >
                              {q.status === "answered" ? t("dashAnswered") : t("dashWaiting")}
                            </span>
                            <span className="dash-muted text-[11px] text-[#4E4B5C]">
                              {formatDateShort(q.created_at)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm font-semibold">
                            {q.question_text ?? "Spoken voice question"}
                          </p>
                          <p className="dash-muted mt-1 text-xs text-[#4E4B5C]">
                            {q.asker_name}
                            {q.target_name ? ` → ${q.target_name}` : ""}
                          </p>
                          {q.status === "open" ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {data.family.is_sandbox ? (
                                <button
                                  type="button"
                                  disabled={answeringQId === q.id}
                                  onClick={() => handleAnswerQuestion(q.id, q.question_text, true)}
                                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#C94B1A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B84014] disabled:opacity-60"
                                >
                                  {answeringQId === q.id ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Mic className="h-3 w-3" />
                                  )}
                                  <span>
                                    {q.target_name
                                      ? `${t("addAnswerAs")} ${q.target_name} (Demo)`
                                      : `${t("addOpenReplyPage")} (Demo)`}
                                  </span>
                                </button>
                              ) : null}
                              <button
                                type="button"
                                disabled={answeringQId === q.id}
                                onClick={() => handleAnswerQuestion(q.id, q.question_text, false)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#151624]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#151624] hover:border-[#C94B1A]"
                              >
                                <Share2 className="h-3 w-3 text-[#C94B1A]" />
                                <span>{t("addShareReplyLink")}</span>
                              </button>
                            </div>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              {/* Right 5 columns */}
              <div className="space-y-6 lg:col-span-5">
                {/* Family Members with INLINE RENAME for self & admin */}
                <section className="archival-card rounded-[26px] p-5 sm:p-7">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-editorial text-2xl font-semibold">{t("membersTitle")}</h2>
                    <Link href="/people" className="shrink-0 text-xs font-semibold text-[#C94B1A] hover:underline">
                      Manage →
                    </Link>
                  </div>
                  <ul className="mt-4 space-y-2.5">
                    {data.members.map((m) => {
                      const canRename = isAdmin || m.is_self;
                      const editing = editingMemberId === m.id;
                      return (
                        <li
                          key={m.id}
                          className="dash-subcard rounded-2xl border border-[#151624]/10 bg-[#FAF7F2] px-3.5 py-2.5"
                        >
                          {editing ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                value={memberNameDraft}
                                onChange={(e) => setMemberNameDraft(e.target.value)}
                                maxLength={80}
                                aria-label="New member name"
                                className="min-w-0 flex-1 rounded-full border border-[#151624]/20 bg-white px-3 py-1.5 text-xs"
                              />
                              <button
                                type="button"
                                disabled={savingMemberName}
                                onClick={() => handleSaveMemberName(m.id)}
                                className="cursor-pointer rounded-full bg-[#151624] px-3 py-1.5 text-[11px] font-semibold text-white"
                              >
                                {t("saveChanges")}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                className="cursor-pointer rounded-full border border-[#151624]/20 px-2.5 py-1.5 text-[11px]"
                              >
                                {t("cancel")}
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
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
                              <div className="flex shrink-0 items-center gap-1.5">
                                {canRename ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMemberId(m.id);
                                      setMemberNameDraft(m.display_name);
                                    }}
                                    aria-label={`Rename ${m.display_name}`}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#151624]/14 bg-white px-2.5 py-1 text-[10.5px] font-semibold text-[#4E4B5C] hover:border-[#C94B1A] hover:text-[#151624]"
                                  >
                                    <Edit3 className="h-3 w-3" />
                                    <span>{t("renameMember")}</span>
                                  </button>
                                ) : null}
                                {!m.is_deceased && m.can_call && m.phone_number ? (
                                  <a
                                    href={`tel:${m.phone_number}`}
                                    className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-[10.5px] font-semibold text-white"
                                  >
                                    <PhoneCall className="h-3 w-3" />
                                    Call
                                  </a>
                                ) : null}
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  <form onSubmit={handleSaveMyPhone} className="mt-4 border-t border-[#151624]/10 pt-4">
                    <label className="text-xs font-semibold text-[#4E4B5C]">
                      {t("yourPhoneLabel")}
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
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[#151624] px-4 py-2 text-xs font-semibold text-white"
                        >
                          <Check className="h-3 w-3" />
                          {t("saveChanges")}
                        </button>
                      </div>
                    </label>
                  </form>
                </section>

                {/* Helpline */}
                <section className="archival-card rounded-[26px] p-5 sm:p-6">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C94B1A]">
                    <PhoneCall className="h-4 w-4" />
                    <span>{t("helpLineTitle")}</span>
                  </div>
                  {isAdmin ? (
                    <form onSubmit={handleSaveSupport} className="mt-3 space-y-2.5">
                      <input
                        required
                        value={supportName}
                        onChange={(e) => setSupportName(e.target.value)}
                        placeholder="Helper name"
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
                        className="w-full cursor-pointer rounded-full bg-[#C94B1A] py-2.5 text-xs font-semibold text-white hover:bg-[#B84014] disabled:opacity-60"
                      >
                        {savingSupport ? "Saving…" : "Save Helpline & Alert Family"}
                      </button>
                    </form>
                  ) : data.family.admin_support_phone ? (
                    <a
                      href={`tel:${data.family.admin_support_phone}`}
                      className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#C94B1A] py-3 text-sm font-semibold text-white"
                    >
                      <PhoneCall className="h-4 w-4" />
                      Call {data.family.admin_support_name || "Admin"} · {data.family.admin_support_phone}
                    </a>
                  ) : (
                    <p className="mt-2 text-xs text-[#4E4B5C]">No help number added yet.</p>
                  )}
                </section>

                {/* Invite Family — Upgraded Branded WhatsApp Share Card */}
                {isAdmin ? (
                  <section className="archival-card rounded-[26px] p-5 sm:p-6">
                    <h2 className="font-editorial text-xl font-semibold">
                      {t("inviteFamilyTitle")}
                    </h2>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleQuickInvite("contributor")}
                        className="cursor-pointer rounded-full bg-[#151624] py-2.5 text-xs font-semibold text-white hover:bg-[#C94B1A]"
                      >
                        + Contributor
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickInvite("listener")}
                        className="cursor-pointer rounded-full border border-[#151624]/20 bg-white py-2.5 text-xs font-semibold hover:border-[#C94B1A]"
                      >
                        + Elder Listener
                      </button>
                    </div>
                    {freshInvite ? (
                      <div className="mt-4">
                        <ShareActionCard
                          compact
                          dark={isDark}
                          eyebrow={freshInvite.eyebrow}
                          title={freshInvite.title}
                          code={freshInvite.code}
                          link={freshInvite.link}
                          message={freshInvite.message}
                          whatsappUrl={freshInvite.whatsappUrl}
                        />
                      </div>
                    ) : null}
                  </section>
                ) : null}

                {/* Join Another Family */}
                <section className="archival-card rounded-[26px] p-5 sm:p-6">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C94B1A]">
                    <KeyRound className="h-4 w-4" />
                    <span>{t("acceptInviteTitle")}</span>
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
                      className="w-full cursor-pointer rounded-full bg-[#151624] py-2.5 text-xs font-semibold text-white hover:bg-[#C94B1A] disabled:opacity-60"
                    >
                      {joining ? "Joining…" : t("acceptInviteBtn")}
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
