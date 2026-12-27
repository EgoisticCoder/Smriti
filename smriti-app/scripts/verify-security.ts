/**
 * Live JWT Security & Data-Integrity Verification Suite for Smriti (স্মৃতি).
 *
 * Requires a running Next.js server (NEXT_PUBLIC_SITE_URL, default http://localhost:3000)
 * and a Supabase project with `001_smriti_unified.sql` applied.
 *
 * Checks:
 *  1. Cross-family isolation: Family B JWT sees 0 rows of Family A (RLS + API 403).
 *  2. Role enforcement: Listener JWT receives HTTP 403 on write/admin API routes.
 *  3. Secret tables blocked: `family_invites`, `question_reply_tokens`, `usage_counters`
 *     are unreadable by authenticated JWTs.
 *  4. Atomic invite rollback: Re-redeeming an invite as an existing member raises
 *     Postgres 23505 and leaves `uses_count` unchanged.
 *  5. Single-use reply token race: Concurrent submissions allow exactly 1 winner;
 *     replay returns HTTP 410 Gone.
 *  6. Deletion cascade: `DELETE /api/stories/[id]` purges linked `audio_cache` and
 *     `audio_cache_stories` rows.
 *
 * Run: `npm run verify:security`
 */

import { createHash, randomBytes } from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  ""
);

function assert(cond: unknown, label: string): asserts cond {
  if (!cond) {
    throw new Error(`FAIL: ${label}`);
  }
  console.log(`PASS: ${label}`);
}

function sha256(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

async function createTempUser(
  admin: SupabaseClient,
  tag: string
): Promise<{ id: string; jwt: string }> {
  const email = `verify-${Date.now()}-${tag}-${randomBytes(3).toString("hex")}@test.smriti.local`;
  const password = randomBytes(16).toString("hex");

  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !created.user) {
    throw new Error(`Could not create temp user ${tag}: ${error?.message}`);
  }

  const client = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: signIn, error: sErr } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (sErr || !signIn.session?.access_token) {
    throw new Error(`Could not sign in temp user ${tag}: ${sErr?.message}`);
  }

  return { id: created.user.id, jwt: signIn.session.access_token };
}

async function main() {
  if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY."
    );
    process.exit(1);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const cleanupUserIds: string[] = [];
  const cleanupFamilyIds: string[] = [];

  try {
    const userA = await createTempUser(admin, "adminA");
    const userB = await createTempUser(admin, "adminB");
    const listenerA = await createTempUser(admin, "listenerA");
    cleanupUserIds.push(userA.id, userB.id, listenerA.id);

    // 1. Create Family A and Family B via API
    const famARes = await fetch(`${SITE_URL}/api/families`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userA.jwt}`,
      },
      body: JSON.stringify({
        display_name: "Verify Family A",
        member_name: "Admin A",
      }),
    });
    assert(famARes.status === 201, `POST /api/families (Family A) -> 201 (got ${famARes.status})`);
    const famA = (await famARes.json()) as {
      family_id: string;
      invites: { listener: { code: string } };
    };
    cleanupFamilyIds.push(famA.family_id);

    const famBRes = await fetch(`${SITE_URL}/api/families`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userB.jwt}`,
      },
      body: JSON.stringify({
        display_name: "Verify Family B",
        member_name: "Admin B",
      }),
    });
    assert(famBRes.status === 201, `POST /api/families (Family B) -> 201`);
    const famB = (await famBRes.json()) as { family_id: string };
    cleanupFamilyIds.push(famB.family_id);

    // Join Listener A to Family A
    const listenerCode = famA.invites.listener.code;
    const joinRes = await fetch(`${SITE_URL}/api/family/join`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${listenerA.jwt}`,
      },
      body: JSON.stringify({ code: listenerCode, display_name: "Elder Listener" }),
    });
    assert(joinRes.ok, `Listener A joined Family A via invite`);

    // 2. Verify 23505 duplicate join rollback preserves uses_count
    const codeHash = sha256(listenerCode);
    const { data: beforeInv } = await admin
      .from("family_invites")
      .select("uses_count")
      .eq("code_hash", codeHash)
      .single();

    const replayJoinRes = await fetch(`${SITE_URL}/api/family/join`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${listenerA.jwt}`,
      },
      body: JSON.stringify({ code: listenerCode, display_name: "Elder Listener" }),
    });
    const replayPayload = (await replayJoinRes.json()) as { status?: string };
    assert(
      replayPayload.status === "already_member",
      `Duplicate join returns status='already_member'`
    );

    const { data: afterInv } = await admin
      .from("family_invites")
      .select("uses_count")
      .eq("code_hash", codeHash)
      .single();
    assert(
      beforeInv?.uses_count === afterInv?.uses_count,
      `23505 rollback kept invite uses_count at ${beforeInv?.uses_count}`
    );

    // 3. Cross-family isolation: Admin B JWT sees 0 rows of Family A under RLS
    const clientB = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${userB.jwt}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: crossPhotos } = await clientB
      .from("photos")
      .select("id")
      .eq("family_id", famA.family_id);
    assert((crossPhotos ?? []).length === 0, "RLS cross-family photos query returned 0 rows");

    const crossApi = await fetch(`${SITE_URL}/api/memories?family_id=${famA.family_id}`, {
      headers: { Authorization: `Bearer ${userB.jwt}` },
    });
    assert(crossApi.status === 403, `Cross-family GET /api/memories -> 403 (got ${crossApi.status})`);

    // 4. Secret tables blocked directly for authenticated JWT
    for (const tbl of [
      "family_invites",
      "question_reply_tokens",
      "memory_share_tokens",
      "usage_counters",
    ]) {
      const { error: secErr } = await clientB.from(tbl).select("*").limit(1);
      assert(Boolean(secErr), `Direct SELECT on secret table '${tbl}' denied`);
    }

    // Cross-family isolation on audio_cache and questions
    for (const tbl of ["audio_cache", "questions"]) {
      const { data: rows } = await clientB
        .from(tbl)
        .select("id")
        .eq("family_id", famA.family_id);
      assert((rows ?? []).length === 0, `RLS cross-family '${tbl}' query returned 0 rows`);
    }

    // 5. Listener role receives 403 on write/admin routes
    const listenerSignPhoto = await fetch(`${SITE_URL}/api/uploads/sign`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${listenerA.jwt}`,
      },
      body: JSON.stringify({
        family_id: famA.family_id,
        kind: "photo",
        mime_type: "image/jpeg",
        extension: "jpg",
      }),
    });
    assert(listenerSignPhoto.status === 403, `Listener photo upload sign -> 403`);

    const listenerInvites = await fetch(`${SITE_URL}/api/invites?family_id=${famA.family_id}`, {
      headers: { Authorization: `Bearer ${listenerA.jwt}` },
    });
    assert(listenerInvites.status === 403, `Listener GET /api/invites -> 403`);

    const listenerExport = await fetch(`${SITE_URL}/api/family/export?family_id=${famA.family_id}`, {
      headers: { Authorization: `Bearer ${listenerA.jwt}` },
    });
    assert(listenerExport.status === 403, `Listener GET /api/family/export -> 403`);

    // 6. V3 QR share-card role guard + mint + revoke -> 410 Gone
    const { data: shareStory } = await admin
      .from("photo_stories")
      .insert({
        family_id: famA.family_id,
        audio_path: `${famA.family_id}/story/verify-share.wav`,
        source_lang: "en-IN",
        transcript_clean: "Howrah Express station chai memory.",
        is_sample: true,
        confirmed_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    const listenerShare = await fetch(
      `${SITE_URL}/api/memories/${shareStory!.id}/share-card`,
      { method: "POST", headers: { Authorization: `Bearer ${listenerA.jwt}` } }
    );
    assert(listenerShare.status === 403, `Listener POST share-card -> 403`);

    const listenerFollowUp = await fetch(
      `${SITE_URL}/api/stories/${shareStory!.id}/follow-up`,
      { method: "POST", headers: { Authorization: `Bearer ${listenerA.jwt}` } }
    );
    assert(listenerFollowUp.status === 403, `Listener POST follow-up -> 403`);

    const adminShareRes = await fetch(
      `${SITE_URL}/api/memories/${shareStory!.id}/share-card`,
      { method: "POST", headers: { Authorization: `Bearer ${userA.jwt}` } }
    );
    const adminShare = (await adminShareRes.json()) as { share_url: string };
    assert(adminShareRes.status === 201 && Boolean(adminShare.share_url), `Admin POST share-card -> 201`);
    const shareToken = adminShare.share_url.split("/share/")[1]!;

    const liveShareGet = await fetch(`${SITE_URL}/api/share/${shareToken}`);
    const liveShareJson = (await liveShareGet.json()) as { voice_label?: string };
    assert(
      liveShareGet.status === 200 && liveShareJson.voice_label === "Sample voice",
      `GET active share token -> 200 Sample voice`
    );

    const revokeShare = await fetch(
      `${SITE_URL}/api/memories/${shareStory!.id}/share-card`,
      { method: "DELETE", headers: { Authorization: `Bearer ${userA.jwt}` } }
    );
    assert(revokeShare.status === 200, `DELETE share-card revoked -> 200`);

    const revokedGet = await fetch(`${SITE_URL}/api/share/${shareToken}`);
    assert(revokedGet.status === 410, `GET revoked QR share token -> 410 Gone`);

    // 7. Concurrent single-use reply token race -> only 1 succeeds, replay returns 410 Gone
    const qRes = await fetch(`${SITE_URL}/api/questions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userA.jwt}`,
      },
      body: JSON.stringify({
        family_id: famA.family_id,
        question_text: "Which train did we take to Puri?",
        issue_reply_link: true,
      }),
    });
    const qData = (await qRes.json()) as { reply_link: string };
    const token = qData.reply_link.split("/reply/")[1]!;

    const slotRes = await fetch(`${SITE_URL}/api/reply/${token}/upload-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ extension: "wav", mime_type: "audio/wav" }),
    });
    const slot = (await slotRes.json()) as { signed_url: string; storage_path: string };

    // Upload tiny WAV header to satisfy object existence verification
    await fetch(slot.signed_url, {
      method: "PUT",
      headers: { "Content-Type": "audio/wav" },
      body: Buffer.from("RIFF$\x00\x00\x00WAVEfmt \x10\x00\x00\x00\x01\x00\x01\x00", "binary"),
    });

    const [r1, r2] = await Promise.all([
      fetch(`${SITE_URL}/api/reply/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audio_path: slot.storage_path, source_lang: "en-IN" }),
      }),
      fetch(`${SITE_URL}/api/reply/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audio_path: slot.storage_path, source_lang: "en-IN" }),
      }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert(
      statuses[0] === 200 && statuses[1] === 410,
      `Concurrent reply token race yielded [200, 410] (got [${statuses.join(", ")}])`
    );

    const replayGet = await fetch(`${SITE_URL}/api/reply/${token}`);
    assert(replayGet.status === 410, `GET replayed reply token -> 410 Gone`);

    // 7. DELETE /api/stories/[id] purges linked audio_cache + audio_cache_stories rows
    const { data: testStory } = await admin
      .from("photo_stories")
      .insert({
        family_id: famA.family_id,
        audio_path: `${famA.family_id}/story/verify-dummy.wav`,
        source_lang: "en-IN",
        transcript_clean: "Dummy story for cache purge test.",
        confirmed_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    const { data: testCache } = await admin
      .from("audio_cache")
      .insert({
        family_id: famA.family_id,
        cache_key: sha256(`verify-${Date.now()}`),
        storage_path: `${famA.family_id}/cache/verify-dummy.mp3`,
        lang: "en-IN",
        model_id: "bulbul:v4-flash",
        speaker_id: "aparna_hi_customer",
      })
      .select("id")
      .single();

    await admin.from("audio_cache_stories").insert({
      cache_id: testCache!.id,
      story_id: testStory!.id,
    });

    const delRes = await fetch(`${SITE_URL}/api/stories/${testStory!.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${userA.jwt}` },
    });
    assert(delRes.status === 200, `DELETE /api/stories/[id] -> 200`);

    const { data: leftoverCache } = await admin
      .from("audio_cache")
      .select("id")
      .eq("id", testCache!.id);
    assert((leftoverCache ?? []).length === 0, "Story delete purged linked audio_cache row");

    console.log("\nALL SECURITY & INTEGRITY CHECKS PASSED.");
  } finally {
    for (const fid of cleanupFamilyIds) {
      await admin.from("families").delete().eq("id", fid);
    }
    for (const uid of cleanupUserIds) {
      await admin.auth.admin.deleteUser(uid);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
