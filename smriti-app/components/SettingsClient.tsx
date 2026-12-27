"use client";

import { useCallback, useEffect, useState } from "react";
import JSZip from "jszip";
import {
  Check,
  Copy,
  Download,
  History,
  KeyRound,
  Loader2,
  Mail,
  Share2,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import { fetchSessionInfo, formatDateShort } from "@/lib/client/session";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  AuditLogRow,
  ExportManifest,
  FamilyRole,
  JoinRequestRow,
} from "@/lib/types";
import { EmptyFamilyState } from "./EmptyFamilyState";
import { FloatingNav } from "./FloatingNav";
import { PwaGuideModal, usePwaInstall } from "./PwaManager";

interface InviteSummary {
  id: string;
  role: FamilyRole;
  requires_approval: boolean;
  max_uses: number;
  uses_count: number;
  expires_at: string;
  revoked_at: string | null;
}

export function SettingsClient() {
  const pwa = usePwaInstall();
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [role, setRole] = useState<FamilyRole>("listener");
  const [isAnon, setIsAnon] = useState(false);
  const [invites, setInvites] = useState<InviteSummary[]>([]);
  const [requests, setRequests] = useState<JoinRequestRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [noFamily, setNoFamily] = useState(false);

  // Create invite form
  const [newRole, setNewRole] = useState<FamilyRole>("contributor");
  const [requireApproval, setRequireApproval] = useState(false);
  const [freshInvite, setFreshInvite] = useState<{
    code: string;
    share_message: string;
  } | null>(null);

  // Email backup
  const [email, setEmail] = useState("");
  const [emailMsg, setEmailMsg] = useState<string | null>(null);

  // Export & biometric purge
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [purging, setPurging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadGovernance = useCallback(async (fid: string, userRole: FamilyRole) => {
    if (userRole !== "admin") {
      setLoading(false);
      return;
    }
    try {
      const [invRes, reqRes, logRes] = await Promise.all([
        fetch(`/api/invites?family_id=${fid}`, { cache: "no-store" }),
        fetch(`/api/join-requests?family_id=${fid}`, { cache: "no-store" }),
        fetch(`/api/audit-logs?family_id=${fid}`, { cache: "no-store" }),
      ]);
      if (invRes.ok) setInvites((await invRes.json()).invites ?? []);
      if (reqRes.ok) setRequests((await reqRes.json()).requests ?? []);
      if (logRes.ok) setAuditLogs((await logRes.json()).logs ?? []);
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
        const activeMem = info.memberships.find((m) => m.family_id === info.activeFamilyId);
        const r = activeMem?.role ?? "listener";
        setFamilyId(info.activeFamilyId);
        setRole(r);
        setIsAnon(info.user.is_anonymous);
        loadGovernance(info.activeFamilyId, r);
      })
      .catch(() => {
        setNoFamily(true);
        setLoading(false);
      });
  }, [loadGovernance]);

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) return;
    setErrorMsg(null);
    const res = await fetch("/api/invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        family_id: familyId,
        role: newRole,
        requires_approval: requireApproval,
        max_uses: 20,
        expires_in_days: 30,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not create invite.");
      return;
    }
    setFreshInvite({ code: data.code, share_message: data.share_message });
    await loadGovernance(familyId, role);
  };

  const handleRevoke = async (id: string) => {
    if (!familyId) return;
    await fetch(`/api/invites/${id}`, { method: "DELETE" });
    await loadGovernance(familyId, role);
  };

  const handleDecide = async (id: string, decision: "approve" | "reject") => {
    if (!familyId) return;
    await fetch(`/api/join-requests/${id}/decide`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    await loadGovernance(familyId, role);
  };

  const handleLinkEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailMsg(null);
    setErrorMsg(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ email: email.trim() });
      if (error) throw error;
      setEmailMsg(
        "Confirmation email sent! Note: linking an email already tied to another account swaps into that account."
      );
      setEmail("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not link email.");
    }
  };

  const handlePurgeBiometrics = async () => {
    if (!familyId) return;
    setPurging(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/faces/clusters?family_id=${familyId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Purge failed.");
      setExportStatus("All biometric face clusters for this family have been permanently purged.");
      await loadGovernance(familyId, role);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Purge failed.");
    } finally {
      setPurging(false);
    }
  };

  const handleExportZip = async () => {
    if (!familyId) return;
    setExporting(true);
    setErrorMsg(null);
    setExportStatus("Fetching archive manifest…");
    try {
      const res = await fetch(`/api/family/export?family_id=${familyId}`, {
        cache: "no-store",
      });
      const manifest = (await res.json()) as ExportManifest & { error?: string };
      if (!res.ok) throw new Error(manifest.error || "Export failed.");

      const zip = new JSZip();
      zip.file("manifest.json", JSON.stringify(manifest, null, 2));

      const photosFolder = zip.folder("photos");
      const audioFolder = zip.folder("stories");

      for (const p of manifest.photos) {
        if (!p.download_url) continue;
        setExportStatus(`Bundling photo ${p.id.slice(0, 8)}…`);
        try {
          const r = await fetch(p.download_url);
          if (r.ok) {
            const ext = p.storage_path.split(".").pop() || "jpg";
            photosFolder?.file(`${p.id}.${ext}`, await r.blob());
          }
        } catch {
          // Skip unavailable objects cleanly
        }
      }

      for (const s of manifest.stories) {
        if (!s.download_url) continue;
        setExportStatus(`Bundling audio ${s.id.slice(0, 8)}…`);
        try {
          const r = await fetch(s.download_url);
          if (r.ok) {
            const ext = s.audio_path.split(".").pop() || "webm";
            audioFolder?.file(`${s.id}.${ext}`, await r.blob());
          }
        } catch {
          // skip
        }
      }

      setExportStatus("Compressing ZIP archive…");
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `smriti-${manifest.family.slug}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportStatus(
        `Export complete! Downloaded ${manifest.photos.length} photos and ${manifest.stories.length} stories.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Archive export failed.");
      setExportStatus(null);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-28 text-[#171A3D] lg:pb-20">
      <FloatingNav tone="editorial" />
      <main className="mx-auto max-w-6xl px-4 pt-28 sm:px-6">
        <span className="text-xs font-semibold uppercase tracking-widest text-[#F26E22]">
          Co-Admin Governance
        </span>
        <h1 className="font-editorial mt-1.5 text-4xl font-semibold sm:text-5xl">
          Settings, Invites &amp; Data Export
        </h1>

        {errorMsg ? (
          <div role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            {errorMsg}
          </div>
        ) : null}
        {exportStatus ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
            {exportStatus}
          </div>
        ) : null}

        {noFamily ? (
          <EmptyFamilyState />
        ) : loading ? (
          <div className="mt-10 skeleton-shimmer h-80 rounded-3xl" />
        ) : (
          <div className="mt-8 space-y-6">
            {/* App Install & Family Reminders */}
            <section className="archival-card rounded-[28px] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F26E22]">
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Phone App &amp; Gentle Reminders</span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#525878]">
                    Install Smriti on your home screen, see the visual setup guide, and turn on birthday, remembrance, and family question alerts.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => pwa.setGuideOpen(true)}
                    className="rounded-full bg-[#171A3D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C94B1A]"
                  >
                    {pwa.isInstalled ? "Open App Guide" : "Install App Guide"}
                  </button>
                  <a
                    href="/dashboard"
                    className="rounded-full border border-[#171A3D]/20 bg-white px-4 py-2 text-xs font-semibold text-[#171A3D] hover:border-[#C94B1A]"
                  >
                    Set Family Helpline
                  </a>
                </div>
              </div>
            </section>

            {/* Email Backup Section (visible to all roles) */}
            <section className="archival-card rounded-[28px] p-6">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F26E22]">
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>Account Backup</span>
              </div>
              <p className="mt-1.5 text-xs text-[#525878]">
                {isAnon
                  ? "You are using a fast anonymous session. Optionally link an email to preserve access across devices. Warning: linking an email already attached to another account swaps into that account."
                  : "Your session is backed up by email."}
              </p>
              <form onSubmit={handleLinkEmail} className="mt-4 flex flex-wrap gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full max-w-sm rounded-full border border-[#171A3D]/15 bg-[#FAF7F2] px-4 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-full bg-[#171A3D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#23275E]"
                >
                  Link Backup Email
                </button>
              </form>
              {emailMsg ? <p className="mt-2 text-xs text-emerald-800">{emailMsg}</p> : null}
            </section>

            {role !== "admin" ? (
              <div className="rounded-2xl border border-[#171A3D]/12 bg-white p-6 text-sm text-[#525878]">
                Invites, join-request approvals, audit logs, biometric purge, and full ZIP exports are restricted to Co-Admins.
              </div>
            ) : (
              <>
                <div className="grid gap-6 lg:grid-cols-2">
                  {/* Role-Scoped Invites */}
                  <section className="archival-card rounded-[28px] p-6">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F26E22]">
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                      <span>Role-Scoped Invites</span>
                    </div>
                    <form onSubmit={handleCreateInvite} className="mt-4 space-y-3">
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={newRole}
                          onChange={(e) => setNewRole(e.target.value as FamilyRole)}
                          className="rounded-2xl border border-[#171A3D]/15 bg-[#FAF7F2] px-3 py-2 text-sm"
                        >
                          <option value="listener">Listener (elder view)</option>
                          <option value="contributor">Contributor (add stories)</option>
                          <option value="admin">Co-Admin</option>
                        </select>
                        <button
                          type="submit"
                          className="rounded-full bg-[#F26E22] px-5 py-2 text-xs font-semibold text-white hover:bg-[#FF8238]"
                        >
                          Create Invite Code
                        </button>
                      </div>
                      <label className="flex items-center gap-2 text-xs text-[#525878]">
                        <input
                          type="checkbox"
                          checked={requireApproval}
                          onChange={(e) => setRequireApproval(e.target.checked)}
                          className="accent-[#F26E22]"
                        />
                        Require Co-Admin approval queue
                      </label>
                    </form>

                    {freshInvite ? (
                      <div className="mt-4 overflow-hidden rounded-2xl border border-[#171A3D]/15 bg-[#FCF9F3] text-xs">
                        <div className="bg-gradient-to-r from-[#1B1E4B] to-[#121436] px-4 py-2.5 font-semibold text-[#F5C451]">
                          Smriti · Invite Card Ready
                        </div>
                        <div className="space-y-3 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <code className="rounded-lg bg-[#171A3D] px-3 py-1.5 font-bold tracking-wider text-[#F5C451]">
                              {freshInvite.code}
                            </code>
                            <button
                              type="button"
                              onClick={async () => {
                                await navigator.clipboard.writeText(freshInvite.code);
                                setCopied(true);
                                setTimeout(() => setCopied(false), 2000);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-[#171A3D]/20 bg-white px-3 py-1.5 font-semibold"
                            >
                              {copied ? (
                                <Check className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <Copy className="h-3 w-3" aria-hidden="true" />
                              )}
                              {copied ? "Copied!" : "Copy Code"}
                            </button>
                          </div>
                          <a
                            href={`https://smriti-sarvam.vercel.app/open?code=${encodeURIComponent(freshInvite.code)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="block truncate rounded-xl border border-[#171A3D]/10 bg-white px-3 py-2 text-[11px] font-medium text-[#A83C12] underline"
                          >
                            https://smriti-sarvam.vercel.app/open?code={encodeURIComponent(freshInvite.code)}
                          </a>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await navigator.clipboard.writeText(freshInvite.share_message);
                                setCopied(true);
                                setTimeout(() => setCopied(false), 2000);
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 font-semibold border border-[#171A3D]/15"
                            >
                              <Copy className="h-3 w-3" aria-hidden="true" />
                              Copy Message
                            </button>
                            <a
                              href={`https://wa.me/?text=${encodeURIComponent(freshInvite.share_message)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3 py-1.5 font-semibold text-white"
                            >
                              <Share2 className="h-3 w-3" aria-hidden="true" />
                              Share on WhatsApp
                            </a>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    <ul className="mt-5 space-y-2">
                      {invites.map((inv) => (
                        <li
                          key={inv.id}
                          className="flex items-center justify-between rounded-2xl border border-[#171A3D]/10 bg-[#FAF7F2] px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <span className="font-semibold capitalize">{inv.role}</span>{" "}
                            <span className="text-[#525878]">
                              · {inv.uses_count}/{inv.max_uses} used · exp{" "}
                              {formatDateShort(inv.expires_at)}
                              {inv.requires_approval ? " · approval" : ""}
                            </span>
                          </div>
                          {inv.revoked_at ? (
                            <span className="text-[11px] text-red-700">Revoked</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRevoke(inv.id)}
                              className="text-[11px] font-semibold text-red-700 hover:underline"
                            >
                              Revoke
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>

                  {/* Join Requests + Data Portability + Biometric Purge */}
                  <div className="space-y-6">
                    <section className="archival-card rounded-[28px] p-6">
                      <h2 className="font-editorial text-xl font-semibold">
                        Join Requests Queue
                      </h2>
                      {requests.filter((r) => r.status === "pending").length === 0 ? (
                        <p className="mt-2 text-xs text-[#525878]">No pending approvals.</p>
                      ) : (
                        <ul className="mt-3 space-y-2">
                          {requests
                            .filter((r) => r.status === "pending")
                            .map((r) => (
                              <li
                                key={r.id}
                                className="flex items-center justify-between rounded-2xl border border-[#171A3D]/10 bg-[#FAF7F2] px-3.5 py-3 text-xs"
                              >
                                <div>
                                  <div className="font-semibold">{r.requested_name}</div>
                                  <div className="text-[#525878] capitalize">
                                    Requested: {r.requested_role}
                                  </div>
                                </div>
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleDecide(r.id, "approve")}
                                    className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3 py-1.5 font-semibold text-white"
                                  >
                                    <UserCheck className="h-3 w-3" aria-hidden="true" />
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDecide(r.id, "reject")}
                                    className="inline-flex items-center gap-1 rounded-full border border-red-200 px-3 py-1.5 font-semibold text-red-700"
                                  >
                                    <UserX className="h-3 w-3" aria-hidden="true" />
                                    Reject
                                  </button>
                                </div>
                              </li>
                            ))}
                        </ul>
                      )}
                    </section>

                    <section className="archival-card rounded-[28px] p-6">
                      <h2 className="font-editorial text-xl font-semibold">
                        Full Data Portability (ZIP)
                      </h2>
                      <p className="mt-1.5 text-xs text-[#525878]">
                        Download every photo, raw voice story, transcript, trip, and metadata file directly in your browser. Zero lock-in.
                      </p>
                      <button
                        type="button"
                        onClick={handleExportZip}
                        disabled={exporting}
                        className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#171A3D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#23275E] disabled:opacity-60"
                      >
                        {exporting ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Download className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>Download Full Family Archive</span>
                      </button>

                      <div className="mt-5 border-t border-[#171A3D]/10 pt-4">
                        <div className="flex items-center gap-2 text-xs font-semibold text-red-800">
                          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                          <span>Biometric Privacy Control</span>
                        </div>
                        <button
                          type="button"
                          onClick={handlePurgeBiometrics}
                          disabled={purging}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-900 hover:bg-red-100 disabled:opacity-60"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete Biometric Face Clusters</span>
                        </button>
                      </div>
                    </section>
                  </div>
                </div>

                {/* Audit Log Viewer */}
                <section className="archival-card rounded-[28px] p-6">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#525878]">
                    <History className="h-4 w-4 text-[#F26E22]" aria-hidden="true" />
                    <span>Audit Log</span>
                  </div>
                  <div className="mt-4 max-h-80 overflow-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#171A3D]/10 text-[#525878]">
                        <tr>
                          <th className="py-2 pr-3">When</th>
                          <th className="py-2 pr-3">Action</th>
                          <th className="py-2 pr-3">Target</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.map((log) => (
                          <tr key={log.id} className="border-b border-[#171A3D]/5">
                            <td className="py-2 pr-3 whitespace-nowrap text-[#525878]">
                              {formatDateShort(log.created_at)}
                            </td>
                            <td className="py-2 pr-3 font-mono text-[11px] font-medium">
                              {log.action}
                            </td>
                            <td className="py-2 pr-3 font-mono text-[11px] text-[#525878]">
                              {log.target_table ?? "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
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
