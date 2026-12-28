import { z } from "zod";
import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  resolveUserFamilyMember,
} from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { FamilyMemberRow, NotificationRow } from "@/lib/types";

export const runtime = "nodejs";

function daysUntilBirthday(dobIso: string): number | null {
  const parts = dobIso.split("-");
  const month = Number.parseInt(parts[1] ?? "0", 10);
  const day = Number.parseInt(parts[2] ?? "0", 10);
  if (!month || !day) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  let next = Date.UTC(now.getUTCFullYear(), month - 1, day);
  if (next < todayUtc) next = Date.UTC(now.getUTCFullYear() + 1, month - 1, day);
  return Math.round((next - todayUtc) / 86_400_000);
}

export async function GET(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const viewer = await resolveUserFamilyMember(user.id, url.searchParams.get("family_id"));
    const isAdmin = viewer.role === "admin";
    const isEditor = viewer.role === "admin" || viewer.role === "contributor";
    const admin = createSupabaseAdminClient();

    const [notifsRes, famRes, membersRes] = await Promise.all([
      admin
        .from("notifications")
        .select("*")
        .eq("family_id", viewer.family_id)
        .order("created_at", { ascending: false })
        .limit(40),
      admin
        .from("families")
        .select("admin_support_phone, admin_support_name")
        .eq("id", viewer.family_id)
        .single(),
      admin
        .from("family_members")
        .select("id, display_name, dob, is_deceased, favorite_notes")
        .eq("family_id", viewer.family_id),
    ]);

    if (notifsRes.error || famRes.error || membersRes.error) {
      throw new HttpError(503, "NOTIFICATIONS_UNAVAILABLE", "Family alerts are temporarily unavailable. Please try again.");
    }

    const filtered = ((notifsRes.data ?? []) as NotificationRow[]).filter((n) => {
      if (n.recipient_user_id && n.recipient_user_id !== user.id) return false;
      if (n.target_role === "admin" && !isAdmin) return false;
      if (n.target_role === "contributor" && !isEditor) return false;
      return true;
    });

    // Also surface live upcoming birthdays / remembrances within 7 days if not already notified today
    const existingTitles = new Set(filtered.map((n) => n.title));
    const liveItems: NotificationRow[] = [];
    for (const m of (membersRes.data ?? []) as Array<
      Pick<FamilyMemberRow, "id" | "display_name" | "dob" | "is_deceased" | "favorite_notes">
    >) {
      if (!m.dob) continue;
      const days = daysUntilBirthday(m.dob);
      if (days === null || days > 7) continue;
      const title = m.is_deceased
        ? days === 0
          ? `In loving memory: ${m.display_name}`
          : `In loving memory: ${m.display_name} in ${days}d`
        : days === 0
          ? `Today is ${m.display_name}'s birthday!`
          : `${m.display_name}'s birthday in ${days} days`;
      if (existingTitles.has(title)) continue;
      liveItems.push({
        id: `live-dob-${m.id}`,
        family_id: viewer.family_id,
        recipient_user_id: null,
        target_role: null,
        kind: m.is_deceased ? "remembrance" : "birthday",
        title,
        body: m.is_deceased
          ? `Take a quiet moment to listen to a saved story from ${m.display_name}.`
          : m.favorite_notes
            ? `Ideas from saved notes: ${m.favorite_notes}`
            : `Send warm wishes or give ${m.display_name} a call today.`,
        action_url: m.is_deceased ? "/listen" : "/people",
        read_at: null,
        created_at: new Date().toISOString(),
      });
    }

    const combined = [...liveItems, ...filtered];
    const unread = combined.filter((n) => !n.read_at).length;

    return NextResponse.json({
      notifications: combined,
      unread_count: unread,
      support_contact: famRes.data?.admin_support_phone
        ? {
            name: famRes.data.admin_support_name || "Family Admin",
            phone: famRes.data.admin_support_phone,
          }
        : null,
    });
  } catch (err) {
    return jsonError(err);
  }
}

const MarkReadSchema = z.object({
  family_id: z.string().uuid(),
  id: z.string().optional(),
  mark_all: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const body = await request.json().catch(() => null);
    const parsed = MarkReadSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid notification update.");
    }

    const viewer = await resolveUserFamilyMember(user.id, parsed.data.family_id);
    const admin = createSupabaseAdminClient();
    const nowIso = new Date().toISOString();

    if (parsed.data.mark_all) {
      await admin
        .from("notifications")
        .update({ read_at: nowIso })
        .eq("family_id", viewer.family_id)
        .is("read_at", null);
      return NextResponse.json({ ok: true });
    }

    if (parsed.data.id && !parsed.data.id.startsWith("live-")) {
      await admin
        .from("notifications")
        .update({ read_at: nowIso })
        .eq("id", parsed.data.id)
        .eq("family_id", viewer.family_id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
