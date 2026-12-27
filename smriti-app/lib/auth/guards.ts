import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "crypto";
import type { User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  FamilyMemberRow,
  FamilyRole,
  MaskedFamilyMember,
} from "@/lib/types";

export class HttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function jsonError(err: unknown, fallbackMessage = "Internal server error") {
  if (err instanceof HttpError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.status }
    );
  }
  console.error("[smriti:api-error]", err);
  return NextResponse.json(
    { error: fallbackMessage, code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}

// Tiny 10s per-token verification cache so parallel API requests inside a single navigation
// avoid 3–4 redundant remote Supabase Auth roundtrips while still verifying tokens strictly.
const verifiedUserCache = new Map<string, { user: User; expiresAt: number }>();

function getCachedUser(token: string): User | null {
  const key = hashToken(token);
  const entry = verifiedUserCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    verifiedUserCache.delete(key);
    return null;
  }
  return entry.user;
}

function setCachedUser(token: string, user: User): void {
  const key = hashToken(token);
  verifiedUserCache.set(key, { user, expiresAt: Date.now() + 10_000 });
  if (verifiedUserCache.size > 500) {
    const now = Date.now();
    for (const [k, v] of verifiedUserCache.entries()) {
      if (v.expiresAt <= now) verifiedUserCache.delete(k);
    }
  }
}

/**
 * Verifies the caller's JWT with Supabase Auth (never trusts raw cookies alone).
 * Also supports Authorization: Bearer <jwt> for CLI verification scripts (e.g., verify-security.ts).
 */
export async function getVerifiedUser(request?: Request): Promise<User> {
  const authHeader = request?.headers.get("authorization");
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) {
      const cached = getCachedUser(token);
      if (cached) return cached;
      const admin = createSupabaseAdminClient();
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user) {
        throw new HttpError(401, "UNAUTHORIZED", "Invalid or expired session token.");
      }
      setCachedUser(token, data.user);
      return data.user;
    }
  }

  const supabase = await createSupabaseServerClient();
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (accessToken) {
    const cached = getCachedUser(accessToken);
    if (cached) return cached;
  }

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new HttpError(401, "UNAUTHORIZED", "Please sign in to continue.");
  }
  if (accessToken) {
    setCachedUser(accessToken, data.user);
  }
  return data.user;
}

export async function requireFamilyRole(
  userId: string,
  familyId: string,
  allowedRoles: FamilyRole[]
): Promise<FamilyMemberRow> {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(familyId)) {
    throw new HttpError(400, "INVALID_FAMILY_ID", "Invalid family identifier.");
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("family_members")
    .select("*")
    .eq("family_id", familyId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new HttpError(500, "MEMBERSHIP_CHECK_FAILED", "Could not verify family access.");
  }

  if (!data) {
    throw new HttpError(403, "FORBIDDEN", "You do not have access to this family.");
  }

  const member = data as FamilyMemberRow;
  if (!allowedRoles.includes(member.role)) {
    throw new HttpError(
      403,
      "INSUFFICIENT_ROLE",
      `This action requires one of: ${allowedRoles.join(", ")}.`
    );
  }

  return member;
}

/**
 * Resolves the caller's active family from explicit query/body `family_id`
 * or defaults to their most recently joined family.
 */
export async function resolveUserFamilyMember(
  userId: string,
  requestedFamilyId?: string | null,
  allowedRoles: FamilyRole[] = ["admin", "contributor", "listener"]
): Promise<FamilyMemberRow> {
  if (requestedFamilyId) {
    return requireFamilyRole(userId, requestedFamilyId, allowedRoles);
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("family_members")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new HttpError(500, "MEMBERSHIP_LOOKUP_FAILED", "Could not look up your family.");
  }
  if (!data) {
    throw new HttpError(404, "NO_FAMILY", "You have not joined a family archive yet.");
  }

  const member = data as FamilyMemberRow;
  if (!allowedRoles.includes(member.role)) {
    throw new HttpError(
      403,
      "INSUFFICIENT_ROLE",
      `This action requires one of: ${allowedRoles.join(", ")}.`
    );
  }
  return member;
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw.trim()).digest("hex");
}

export function generateInviteCode(): string {
  // Human-friendly 10-char base32-ish code without ambiguous chars (0/O, 1/I)
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(10);
  let out = "";
  for (let i = 0; i < 10; i++) {
    out += alphabet[bytes[i]! % alphabet.length];
    if (i === 4) out += "-";
  }
  return out;
}

export function generateReplyToken(): string {
  return randomBytes(24).toString("base64url");
}

export function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Extracts client IP safely for rate-limiting keys (never trusts for auth).
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Persistent DB-backed rate limiter via `check_and_increment_quota` RPC.
 * Falls back cleanly to a process-local bucket only if explicitly allowed?
 * No — for security routes we enforce the DB counter and fail closed on abuse.
 */
export async function enforceQuota(
  scopeKey: string,
  action: string,
  dailyLimit: number
): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("check_and_increment_quota", {
    p_scope_key: scopeKey.slice(0, 120),
    p_action: action.slice(0, 64),
    p_limit: dailyLimit,
  });

  if (error) {
    console.error("[smriti:quota-error]", error);
    throw new HttpError(503, "QUOTA_CHECK_FAILED", "Service temporarily busy. Try again.");
  }

  if (data !== true) {
    throw new HttpError(
      429,
      "RATE_LIMITED",
      "Daily limit reached for this action. Please try again tomorrow."
    );
  }
}

/**
 * Lightweight in-memory burst limiter used alongside persistent daily quotas
 * to blunt rapid per-minute scraping or invite guessing.
 */
export function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, number[]>();

  return function checkBurst(key: string): void {
    const now = Date.now();
    const cutoff = now - windowMs;
    const prev = (hits.get(key) ?? []).filter((ts) => ts > cutoff);
    if (prev.length >= maxRequests) {
      throw new HttpError(429, "TOO_MANY_REQUESTS", "Please wait a moment and try again.");
    }
    prev.push(now);
    hits.set(key, prev);

    // Opportunistic cleanup so map never grows unbounded
    if (hits.size > 1000) {
      for (const [k, list] of hits.entries()) {
        const fresh = list.filter((ts) => ts > cutoff);
        if (fresh.length === 0) hits.delete(k);
        else hits.set(k, fresh);
      }
    }
  };
}

/**
 * Masks sensitive contact fields (`phone_number`, `dob`) when a member opted into
 * `hide_contact_from_members` and the viewer is neither an admin nor the member themselves.
 * Also sets `can_call = false` automatically for deceased members or hidden contacts.
 */
export function maskMemberContact(
  member: FamilyMemberRow,
  viewerRole: FamilyRole,
  viewerUserId: string
): MaskedFamilyMember {
  const isSelf = member.user_id === viewerUserId;
  const canSeePrivate = viewerRole === "admin" || isSelf;
  const hideContact = member.hide_contact_from_members && !canSeePrivate;
  const phone = hideContact ? null : member.phone_number;
  const dob = hideContact ? null : member.dob;
  const canCall = !member.is_deceased && !hideContact && Boolean(phone && phone.trim());

  return {
    ...member,
    phone_number: phone,
    dob,
    contact_hidden: hideContact,
    can_call: canCall,
    is_self: isSelf,
  };
}

export function slugifyFamilyName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = randomBytes(3).toString("hex");
  return `${base.length >= 2 ? base : "family"}-${suffix}`;
}

export function sanitizeInviteMessage(
  familyName: string,
  code: string,
  role: FamilyRole,
  siteUrl: string
): string {
  const cleanBase = siteUrl.replace(/\/$/, "");
  const joinUrl = `${cleanBase}/open?code=${encodeURIComponent(code)}`;
  const roleDesc =
    role === "listener"
      ? "listen to family stories"
      : role === "contributor"
        ? "add photos and voice memories"
        : "help manage our family album";
  // Keep URL isolated on its own line with blank lines around it so WhatsApp renders a clickable preview card!
  return [
    `You're invited to join *${familyName}* on Smriti (স্মৃতি) to ${roleDesc}.`,
    "",
    `Tap to join:`,
    `${joinUrl}`,
    "",
    `Or enter this code:`,
    `*${code}*`,
    "",
    `Speak once. Hear them forever.`,
  ].join("\n");
}

export async function logAudit(
  familyId: string,
  actorUserId: string | null,
  action: string,
  targetTable: string | null,
  targetId: string | null,
  metaJson: Record<string, unknown> = {}
): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("audit_logs").insert({
    family_id: familyId,
    actor_user_id: actorUserId,
    action,
    target_table: targetTable,
    target_id: targetId,
    meta_json: metaJson,
  });
  if (error) {
    console.warn("[smriti:audit-log-warn]", action, error.message);
  }
}

export function requireCronAuth(request: Request): void {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    throw new HttpError(500, "CRON_NOT_CONFIGURED", "CRON_SECRET is not configured.");
  }
  const auth = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!safeEqualString(auth, expected)) {
    throw new HttpError(401, "UNAUTHORIZED", "Invalid cron authorization.");
  }
}
