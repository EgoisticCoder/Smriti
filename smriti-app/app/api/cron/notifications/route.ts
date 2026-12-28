import { NextResponse } from "next/server";
import { jsonError, requireCronAuth } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendFamilyWebPush } from "@/lib/notifications/webPush";
import type { FamilyMemberRow } from "@/lib/types";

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

/**
 * Scheduled notification dispatcher (call daily or every few hours via Vercel Cron / GitHub Actions).
 * Creates timely notifications for:
 *  - Today's / tomorrow's birthdays & In Loving Memory days
 *  - Unanswered family queries older than 24h (reminding contributors & admins)
 *  - Weekly gentle check-in memory prompt (zero guilt-tripping!)
 */
export async function POST(request: Request) {
  return handleCronNotifications(request);
}

export async function GET(request: Request) {
  return handleCronNotifications(request);
}

async function handleCronNotifications(request: Request) {
  try {
    requireCronAuth(request);
    const admin = createSupabaseAdminClient();
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);
    const todayIso = todayStart.toISOString();
    const isSunday = todayStart.getUTCDay() === 0;

    const { data: families } = await admin
      .from("families")
      .select("id, display_name, admin_support_name, admin_support_phone")
      .eq("is_sandbox", false)
      .limit(200);

    let created = 0;

    for (const fam of families ?? []) {
      const [{ data: members }, { data: openQs }, { data: todayNotifs }] = await Promise.all([
        admin
          .from("family_members")
          .select("id, display_name, dob, is_deceased, favorite_notes")
          .eq("family_id", fam.id),
        admin
          .from("questions")
          .select("id, question_text, created_at")
          .eq("family_id", fam.id)
          .eq("status", "open"),
        admin
          .from("notifications")
          .select("title")
          .eq("family_id", fam.id)
          .gte("created_at", todayIso),
      ]);

      const existingToday = new Set((todayNotifs ?? []).map((n) => n.title));
      const toInsert: Array<Record<string, unknown>> = [];

      // 1. Birthdays & Remembrances (today or tomorrow)
      for (const m of (members ?? []) as Array<
        Pick<FamilyMemberRow, "id" | "display_name" | "dob" | "is_deceased" | "favorite_notes">
      >) {
        if (!m.dob) continue;
        const d = daysUntilBirthday(m.dob);
        if (d !== 0 && d !== 1) continue;
        const title = m.is_deceased
          ? d === 0
            ? `In loving memory: ${m.display_name}`
            : `Tomorrow remembers ${m.display_name}`
          : d === 0
            ? `Today is ${m.display_name}'s birthday`
            : `Tomorrow is ${m.display_name}'s birthday`;
        if (existingToday.has(title)) continue;
        toInsert.push({
          family_id: fam.id,
          target_role: null,
          kind: m.is_deceased ? "remembrance" : "birthday",
          title,
          body: m.is_deceased
            ? `Listen to a saved voice memory from ${m.display_name} today.`
            : m.favorite_notes
              ? `From saved notes: ${m.favorite_notes}`
              : `Give ${m.display_name} a warm call today.`,
          action_url: m.is_deceased ? "/listen" : "/people",
        });
      }

      // 2. Unanswered queries > 24h reminder for admins & contributors
      const dayAgo = Date.now() - 86_400_000;
      const waitingQs = (openQs ?? []).filter((q) => Date.parse(q.created_at) < dayAgo);
      if (waitingQs.length > 0) {
        const title = `${waitingQs.length} family ${waitingQs.length === 1 ? "question is" : "questions are"} waiting`;
        if (!existingToday.has(title)) {
          toInsert.push({
            family_id: fam.id,
            target_role: "contributor",
            kind: "query_raised",
            title,
            body: `Open your dashboard to reply or share a 48-hour voice link.${
              fam.admin_support_phone ? ` Need help? Call ${fam.admin_support_phone}.` : ""
            }`,
            action_url: "/dashboard?tab=queries",
          });
        }
      }

      // 3. Gentle Sunday weekly memory check-in
      if (isSunday) {
        const title = `Sunday moment with ${fam.display_name}`;
        if (!existingToday.has(title)) {
          toInsert.push({
            family_id: fam.id,
            target_role: null,
            kind: "gentle_checkin",
            title,
            body: "Spare 30 seconds to listen to a saved story or call someone you miss today.",
            action_url: "/listen",
          });
        }
      }

      if (toInsert.length > 0) {
        const { error } = await admin.from("notifications").insert(toInsert);
        if (!error) {
          created += toInsert.length;
          // Push every newly created scheduled alert straight to closed phones/browsers
          for (const row of toInsert) {
            await sendFamilyWebPush({
              familyId: fam.id,
              targetRole: row.target_role === "contributor" ? "contributor" : null,
              title: String(row.title),
              body: String(row.body),
              url: String(row.action_url || "/dashboard"),
              tag: `smriti-${String(row.kind)}-${fam.id}`,
            }).catch(() => {});
          }
        }
      }
    }

    return NextResponse.json({ ok: true, notifications_created: created });
  } catch (err) {
    return jsonError(err);
  }
}
