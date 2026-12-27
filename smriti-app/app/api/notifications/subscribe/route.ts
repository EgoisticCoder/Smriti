import { z } from "zod";
import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  resolveUserFamilyMember,
} from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ALL_LANG_CODES } from "@/lib/types";

export const runtime = "nodejs";

const SubscribeSchema = z.object({
  family_id: z.string().uuid(),
  endpoint: z.string().url().max(1000),
  p256dh: z.string().min(10).max(300),
  auth_key: z.string().min(6).max(200),
  preferred_lang: z.enum(ALL_LANG_CODES).default("en-IN"),
  reminder_hour: z.number().int().min(0).max(23).default(10),
});

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const body = await request.json().catch(() => null);
    const parsed = SubscribeSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid notification subscription.");
    }

    const viewer = await resolveUserFamilyMember(user.id, parsed.data.family_id);
    const admin = createSupabaseAdminClient();

    const { error } = await admin.from("push_subscriptions").upsert(
      {
        family_id: viewer.family_id,
        user_id: user.id,
        endpoint: parsed.data.endpoint,
        p256dh: parsed.data.p256dh,
        auth_key: parsed.data.auth_key,
        preferred_lang: parsed.data.preferred_lang,
        reminder_hour: parsed.data.reminder_hour,
        enabled: true,
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      throw new HttpError(500, "SUBSCRIPTION_FAILED", error.message);
    }

    return NextResponse.json({ subscribed: true });
  } catch (err) {
    return jsonError(err);
  }
}
