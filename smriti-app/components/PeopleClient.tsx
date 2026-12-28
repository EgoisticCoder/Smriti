"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Cake,
  Check,
  Edit3,
  EyeOff,
  PhoneCall,
  Shield,
  Star,
  UserCircle2,
} from "lucide-react";
import { fetchJsonWithCache, invalidateCachePrefix } from "@/lib/client/cache";
import { fetchSessionInfo } from "@/lib/client/session";
import type { FamilyRole, MaskedFamilyMember } from "@/lib/types";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";
import { EmptyFamilyState } from "./EmptyFamilyState";
import { FloatingNav } from "./FloatingNav";
import { DataLoading } from "./AppLoading";
import { useLanguage } from "./LanguageProvider";
import { useToast } from "./ToastProvider";

interface FaceDirectoryEntry {
  member_id: string;
  display_name: string;
  is_deceased: boolean;
  photo_count: number;
  photos: Array<{
    id: string;
    occasion: string | null;
    taken_at: string | null;
    signed_url: string | null;
  }>;
}

export function PeopleClient() {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [viewerRole, setViewerRole] = useState<FamilyRole>("listener");
  const [members, setMembers] = useState<MaskedFamilyMember[]>([]);
  const [directory, setDirectory] = useState<FaceDirectoryEntry[]>([]);
  const [clusteringEnabled, setClusteringEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [noFamily, setNoFamily] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftRole, setDraftRole] = useState<FamilyRole>("contributor");
  const [draftPhone, setDraftPhone] = useState("");
  const [draftDob, setDraftDob] = useState("");
  const [draftNotes, setDraftNotes] = useState("");
  const [draftDeceased, setDraftDeceased] = useState(false);
  const [draftHideContact, setDraftHideContact] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadPeople = useCallback(async (fid: string) => {
    try {
      const [mData, fData] = await Promise.all([
        fetchJsonWithCache<{ members?: MaskedFamilyMember[]; viewer_role?: FamilyRole }>(
          `members:${fid}`,
          `/api/family/members?family_id=${fid}`,
          (fresh) => {
            setMembers(fresh.members ?? []);
            setViewerRole(fresh.viewer_role ?? "listener");
          }
        ),
        fetchJsonWithCache<{ directory?: FaceDirectoryEntry[]; clustering_enabled?: boolean }>(
          `faces:${fid}`,
          `/api/faces/clusters?family_id=${fid}`,
          (fresh) => {
            setDirectory(fresh.directory ?? []);
            setClusteringEnabled(Boolean(fresh.clustering_enabled));
          }
        ),
      ]);
      setMembers(mData.members ?? []);
      setViewerRole(mData.viewer_role ?? "listener");
      setDirectory(fData.directory ?? []);
      setClusteringEnabled(Boolean(fData.clustering_enabled));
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
        setFamilyId(info.activeFamilyId);
        loadPeople(info.activeFamilyId);
      })
      .catch(() => {
        setNoFamily(true);
        setLoading(false);
      });
  }, [loadPeople]);

  const startEdit = (m: MaskedFamilyMember) => {
    setEditingId(m.id);
    setDraftName(m.display_name);
    setDraftRole(m.role);
    setDraftPhone(m.phone_number ?? "");
    setDraftDob(m.dob ?? "");
    setDraftNotes(m.favorite_notes ?? "");
    setDraftDeceased(m.is_deceased);
    setDraftHideContact(m.hide_contact_from_members);
    setFeedback(null);
  };

  const saveEdit = async (m: MaskedFamilyMember) => {
    if (!familyId) return;
    setFeedback(null);
    const body: Record<string, unknown> = {
      display_name: draftName,
      phone_number: draftPhone || null,
      dob: draftDob || null,
      favorite_notes: draftNotes || null,
      hide_contact_from_members: draftHideContact,
    };
    if (viewerRole === "admin") {
      body.role = draftRole;
      body.is_deceased = draftDeceased;
    }

    const res = await fetch(`/api/family/members/${m.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Could not update profile.", { tone: "error" });
      setFeedback(data.error || "Could not update profile.");
      return;
    }
    setEditingId(null);
    showToast(t("memberUpdated"), { tone: "success", body: draftName });
    setFeedback("Profile updated.");
    invalidateCachePrefix(`members:${familyId}`);
    invalidateCachePrefix("dashboard:");
    await loadPeople(familyId);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-28 text-[#171A3D] xl:pb-20">
      <FloatingNav tone="editorial" />
      <main className="mx-auto max-w-6xl px-4 pt-28 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#F26E22]">
              Family Directory &amp; Face Groups
            </span>
            <h1 className="font-editorial mt-1.5 text-4xl font-semibold sm:text-5xl">
              {t("navPeople")} &amp; Remembrance
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#525878]">
              See everyone in your family group, add phone numbers for one-tap calling, and browse photos by person.
              {clusteringEnabled ? " Automatic face grouping is turned on for this family." : ""}
            </p>
          </div>
        </div>

        {feedback ? (
          <div className="mt-5 rounded-2xl border border-[#171A3D]/12 bg-white px-4 py-3 text-sm">
            {feedback}
          </div>
        ) : null}

        {noFamily ? (
          <EmptyFamilyState />
        ) : loading ? (
          <DataLoading label="Bringing your family directory together" />
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {members.map((m) => {
              const dir = directory.find((d) => d.member_id === m.id);
              const canEditThis = viewerRole === "admin" || m.is_self;
              const isEditing = editingId === m.id;

              return (
                <article
                  key={m.id}
                  className={`rounded-[28px] border p-6 shadow-sm ${
                    m.is_deceased
                      ? "border-[#F5C451]/60 bg-[#FFFBF0]"
                      : "border-[#171A3D]/12 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                          m.is_deceased
                            ? "bg-[#F5C451]/30 text-[#8A6200]"
                            : "bg-[#171A3D] text-[#FAF7F2]"
                        }`}
                      >
                        {m.is_deceased ? (
                          <Star className="h-5 w-5 fill-[#F5C451]" aria-hidden="true" />
                        ) : (
                          <UserCircle2 className="h-6 w-6" aria-hidden="true" />
                        )}
                      </span>
                      <div>
                        <h2 className="font-editorial text-2xl font-semibold text-[#171A3D]">
                          {m.display_name}
                        </h2>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#525878]">
                          <span className="inline-flex items-center gap-1 capitalize">
                            <Shield className="h-3 w-3 text-[#F26E22]" aria-hidden="true" />
                            {m.role}
                          </span>
                          {m.is_deceased ? (
                            <span className="rounded-full bg-[#F5C451]/30 px-2 py-0.5 font-semibold text-[#8A6200]">
                              In Loving Memory
                            </span>
                          ) : null}
                          {m.contact_hidden ? (
                            <span className="inline-flex items-center gap-1 text-[11px]">
                              <EyeOff className="h-3 w-3" aria-hidden="true" />
                              Contact private
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {canEditThis && !isEditing ? (
                      <button
                        type="button"
                        onClick={() => startEdit(m)}
                        aria-label={`Edit or rename ${m.display_name}`}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#171A3D]/15 bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#171A3D] transition hover:border-[#C94B1A]"
                      >
                        <Edit3 className="h-3.5 w-3.5 text-[#C94B1A]" aria-hidden="true" />
                        <span>{t("renameMember")}</span>
                      </button>
                    ) : null}
                  </div>

                  {isEditing ? (
                    <div className="mt-4 space-y-3 rounded-2xl border border-[#171A3D]/10 bg-white p-4">
                      <input
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        placeholder="Display name"
                        className="w-full rounded-xl border border-[#171A3D]/15 bg-[#FAF7F2] px-3 py-2 text-sm"
                      />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="date"
                          value={draftDob}
                          onChange={(e) => setDraftDob(e.target.value)}
                          className="rounded-xl border border-[#171A3D]/15 bg-[#FAF7F2] px-3 py-2 text-sm"
                        />
                        <input
                          value={draftPhone}
                          onChange={(e) => setDraftPhone(e.target.value)}
                          placeholder="Phone (+91...)"
                          className="rounded-xl border border-[#171A3D]/15 bg-[#FAF7F2] px-3 py-2 text-sm"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={draftNotes}
                        onChange={(e) => setDraftNotes(e.target.value)}
                        placeholder="Favorite notes (tea, music, recipes — grounds birthday & remembrance cards)"
                        className="w-full rounded-xl border border-[#171A3D]/15 bg-[#FAF7F2] px-3 py-2 text-xs"
                      />
                      <label className="flex items-center gap-2 text-xs text-[#525878]">
                        <input
                          type="checkbox"
                          checked={draftHideContact}
                          onChange={(e) => setDraftHideContact(e.target.checked)}
                          className="accent-[#F26E22]"
                        />
                        Hide phone &amp; birthday from non-admin members
                      </label>
                      {viewerRole === "admin" ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#171A3D]/10 pt-2">
                          <select
                            value={draftRole}
                            onChange={(e) => setDraftRole(e.target.value as FamilyRole)}
                            className="rounded-xl border border-[#171A3D]/15 bg-[#FAF7F2] px-3 py-1.5 text-xs"
                          >
                            <option value="admin">Co-Admin</option>
                            <option value="contributor">Contributor</option>
                            <option value="listener">Listener</option>
                          </select>
                          <label className="flex items-center gap-2 text-xs font-medium text-[#8A6200]">
                            <input
                              type="checkbox"
                              checked={draftDeceased}
                              onChange={(e) => setDraftDeceased(e.target.checked)}
                              className="accent-[#C88E1A]"
                            />
                            In Loving Memory
                          </label>
                        </div>
                      ) : null}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(m)}
                          className="inline-flex items-center gap-1 rounded-full bg-[#171A3D] px-4 py-1.5 text-xs font-semibold text-white"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-full border border-[#171A3D]/15 px-4 py-1.5 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Grounded birthday / remembrance card preview */}
                      <div className="mt-4 space-y-2 text-xs text-[#525878]">
                        {m.dob ? (
                          <div className="flex items-center gap-2">
                            <Cake className="h-3.5 w-3.5 text-[#F26E22]" aria-hidden="true" />
                            <span>
                              {m.is_deceased ? "Remembered on" : "Birthday"}: {m.dob}
                            </span>
                          </div>
                        ) : null}
                        {m.favorite_notes ? (
                          <p className="rounded-2xl bg-[#FAF7F2] px-3.5 py-2.5 leading-relaxed text-[#171A3D]">
                            {m.favorite_notes}
                          </p>
                        ) : null}
                      </div>

                      {!m.is_deceased && m.can_call && m.phone_number ? (
                        <a
                          href={`tel:${m.phone_number}`}
                          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#F26E22] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF8238]"
                        >
                          <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Call {m.display_name}</span>
                        </a>
                      ) : null}

                      {/* Tagged photo strip */}
                      {dir && dir.photos.length > 0 ? (
                        <div className="mt-5">
                          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#525878]">
                            Tagged photos ({dir.photo_count})
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {dir.photos.slice(0, 6).map((p) => (
                              <div
                                key={p.id}
                                className="aspect-[4/3] overflow-hidden rounded-xl border border-[#171A3D]/10"
                              >
                                {p.signed_url ? (
                                  <img
                                    src={p.signed_url}
                                    alt={p.occasion ?? m.display_name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <ArchivalPlaceholder hint={p.occasion ?? m.display_name} />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
