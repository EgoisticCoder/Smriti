import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  jsonError,
  maskMemberContact,
  resolveUserFamilyMember,
} from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { FamilyMemberRow, NudgeRow, PhotoRow, PhotoStoryRow } from "@/lib/types";

export const runtime = "nodejs";

function daysUntilNextBirthday(dobIso: string): number | null {
  const parts = dobIso.split("-");
  const month = Number.parseInt(parts[1] ?? "0", 10);
  const day = Number.parseInt(parts[2] ?? "0", 10);
  if (!month || !day) return null;

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  let target = Date.UTC(now.getUTCFullYear(), month - 1, day);
  if (target < todayUtc) {
    target = Date.UTC(now.getUTCFullYear() + 1, month - 1, day);
  }
  return Math.round((target - todayUtc) / 86_400_000);
}

export async function GET(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const viewer = await resolveUserFamilyMember(user.id, url.searchParams.get("family_id"));
    const admin = createSupabaseAdminClient();

    const [existingRes, membersRes, photosRes, storiesRes] = await Promise.all([
      admin
        .from("nudges_log")
        .select("*")
        .eq("family_id", viewer.family_id)
        .is("dismissed_at", null)
        .order("created_at", { ascending: false })
        .limit(10),
      admin.from("family_members").select("*").eq("family_id", viewer.family_id),
      admin
        .from("photos")
        .select("id, taken_at, occasion, coarse_location, duplicate_status")
        .eq("family_id", viewer.family_id)
        .is("trashed_at", null)
        .not("confirmed_at", "is", null),
      admin
        .from("photo_stories")
        .select("id, speaker_member_id, occasion, transcript_clean, transcript_raw")
        .eq("family_id", viewer.family_id)
        .is("trashed_at", null)
        .not("confirmed_at", "is", null),
    ]);

    const existing = (existingRes.data ?? []) as NudgeRow[];
    const members = ((membersRes.data ?? []) as FamilyMemberRow[]).map((m) =>
      maskMemberContact(m, viewer.role, user.id)
    );
    const photos = (photosRes.data ?? []) as Array<
      Pick<PhotoRow, "id" | "taken_at" | "occasion" | "coarse_location" | "duplicate_status">
    >;
    const stories = (storiesRes.data ?? []) as Array<
      Pick<PhotoStoryRow, "id" | "speaker_member_id" | "occasion" | "transcript_clean" | "transcript_raw">
    >;

    const computed: Array<NudgeRow & { can_call: boolean; phone_number: string | null }> = [];
    const seenKeys = new Set(existing.map((n) => `${n.nudge_type}:${n.ref_entity_id ?? ""}`));

    for (const n of existing) {
      if (viewer.role !== "admin" && n.nudge_type === "duplicate_review") continue;
      const m = n.ref_entity_id ? members.find((mem) => mem.id === n.ref_entity_id) : undefined;
      computed.push({
        ...n,
        // Never allow call action for deceased members!
        can_call:
          n.nudge_type !== "remembrance" &&
          n.nudge_type !== "duplicate_review" &&
          Boolean(m && !m.is_deceased && m.can_call),
        phone_number:
          n.nudge_type !== "remembrance" && m && !m.is_deceased && m.can_call
            ? m.phone_number
            : null,
      });
    }

    // Rate-limited gentle synthesis: upcoming birthdays / remembrances within 14 days
    for (const m of members) {
      if (!m.dob) continue;
      const days = daysUntilNextBirthday(m.dob);
      if (days === null || days > 14) continue;
      const nudgeType = m.is_deceased ? "remembrance" : "birthday";
      if (seenKeys.has(`${nudgeType}:${m.id}`)) continue;

      const memberStory = stories.find((s) => s.speaker_member_id === m.id);
      const body = m.is_deceased
        ? memberStory
          ? `Celebrate ${m.display_name} by listening to their "${
              memberStory.occasion ?? "family"
            }" voice memory.${m.favorite_notes ? ` ${m.favorite_notes}` : ""}`
          : `Take a quiet moment to remember ${m.display_name}.${
              m.favorite_notes ? ` ${m.favorite_notes}` : ""
            }`
        : m.favorite_notes
          ? `Grounded in saved notes: ${m.favorite_notes}`
          : `Say a warm hello for ${m.display_name}'s birthday.`;

      computed.push({
        id: `computed-${nudgeType}-${m.id}`,
        family_id: viewer.family_id,
        recipient_member_id: viewer.id,
        nudge_type: nudgeType,
        ref_entity_id: m.id,
        title: m.is_deceased
          ? days === 0
            ? `In loving memory: ${m.display_name}'s birthday`
            : `In loving memory: ${m.display_name}'s birthday in ${days}d`
          : days === 0
            ? `${m.display_name}'s birthday is today`
            : `${m.display_name}'s birthday in ${days} days`,
        body,
        scheduled_for: new Date().toISOString(),
        dismissed_at: null,
        created_at: new Date().toISOString(),
        can_call: !m.is_deceased && m.can_call,
        phone_number: !m.is_deceased && m.can_call ? m.phone_number : null,
      });
    }

    // Gentle 1–2 year resurfacing (max 1 per fetch, celebrating memory with zero guilt-tripping)
    const nowMs = Date.now();
    const oneYearMs = 350 * 86_400_000;
    const oldPhoto = photos.find((p) => {
      if (!p.taken_at) return false;
      const age = nowMs - Date.parse(p.taken_at);
      return age >= oneYearMs;
    });
    if (oldPhoto && !seenKeys.has(`resurface:${oldPhoto.id}`)) {
      computed.push({
        id: `computed-resurface-${oldPhoto.id}`,
        family_id: viewer.family_id,
        recipient_member_id: viewer.id,
        nudge_type: "resurface",
        ref_entity_id: oldPhoto.id,
        title: `Worth revisiting: ${oldPhoto.occasion ?? oldPhoto.coarse_location ?? "A family memory"}`,
        body: "Saved over a year ago — open the archive to hear the story behind this moment.",
        scheduled_for: new Date().toISOString(),
        dismissed_at: null,
        created_at: new Date().toISOString(),
        can_call: false,
        phone_number: null,
      });
    }

    // Keep nudges calm and capped inside the app
    return NextResponse.json({ nudges: computed.slice(0, 6) });
  } catch (err) {
    return jsonError(err);
  }
}
