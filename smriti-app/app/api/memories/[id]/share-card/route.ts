import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  hashToken,
  HttpError,
  jsonError,
  logAudit,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { getPublicSiteUrl } from "@/lib/config/siteUrl";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Mints (or rotates) a revocable QR share-card token for a confirmed, non-trashed story.
 * Stores ONLY the SHA-256 hash in `public.memory_share_tokens` (server-only table).
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      expires_in_days?: number;
      rotate?: boolean;
    };

    const days = Math.min(Math.max(Number(body.expires_in_days ?? 30) || 30, 1), 365);
    const admin = createSupabaseAdminClient();

    const { data: story } = await admin
      .from("photo_stories")
      .select("id, family_id, confirmed_at, trashed_at, occasion, speaker_member_id")
      .eq("id", id)
      .maybeSingle();

    if (!story) {
      throw new HttpError(404, "STORY_NOT_FOUND", "Memory story not found.");
    }

    await requireFamilyRole(user.id, story.family_id, ["admin", "contributor"]);

    if (!story.confirmed_at || story.trashed_at) {
      throw new HttpError(
        409,
        "STORY_NOT_CONFIRMED",
        "Confirm this story before creating a shareable QR postcard."
      );
    }

    // Revoke any previous active token when issuing a fresh card token
    await admin
      .from("memory_share_tokens")
      .update({ revoked_at: new Date().toISOString() })
      .eq("story_id", story.id)
      .is("revoked_at", null);

    // 32-byte CSPRNG token -> SHA-256 hash stored server-side only
    const rawToken = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

    const { error: insertErr } = await admin.from("memory_share_tokens").insert({
      token_hash: hashToken(rawToken),
      family_id: story.family_id,
      story_id: story.id,
      created_by: user.id,
      expires_at: expiresAt,
    });

    if (insertErr) {
      throw new HttpError(500, "SHARE_TOKEN_FAILED", insertErr.message);
    }

    const siteUrl = getPublicSiteUrl(request);
    const shareUrl = `${siteUrl}/share/${rawToken}`;

    await logAudit(story.family_id, user.id, "share_card_created", "photo_stories", story.id, {
      expires_at: expiresAt,
    });

    return NextResponse.json(
      {
        story_id: story.id,
        share_url: shareUrl,
        token_preview: `${rawToken.slice(0, 6)}…`,
        expires_at: expiresAt,
      },
      { status: 201 }
    );
  } catch (err) {
    return jsonError(err);
  }
}

/**
 * Revokes all active QR share tokens for a given story.
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;
    const admin = createSupabaseAdminClient();

    const { data: story } = await admin
      .from("photo_stories")
      .select("id, family_id")
      .eq("id", id)
      .maybeSingle();

    if (!story) {
      throw new HttpError(404, "STORY_NOT_FOUND", "Memory story not found.");
    }

    await requireFamilyRole(user.id, story.family_id, ["admin", "contributor"]);

    const { error } = await admin
      .from("memory_share_tokens")
      .update({ revoked_at: new Date().toISOString() })
      .eq("story_id", story.id)
      .is("revoked_at", null);

    if (error) {
      throw new HttpError(500, "SHARE_REVOKE_FAILED", error.message);
    }

    await logAudit(story.family_id, user.id, "share_card_revoked", "photo_stories", story.id);

    return NextResponse.json({ revoked: true, story_id: story.id });
  } catch (err) {
    return jsonError(err);
  }
}
