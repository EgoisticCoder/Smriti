import { NextResponse } from "next/server";
import { jsonError, requireCronAuth } from "@/lib/auth/guards";
import { listAllFilesUnderPrefix, removeStoragePaths } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    requireCronAuth(request);
    const admin = createSupabaseAdminClient();
    const nowIso = new Date().toISOString();

    const summary = {
      expired_sandboxes_deleted: 0,
      sandbox_storage_files_removed: 0,
      trashed_photos_purged: 0,
      orphaned_anon_users_deleted: 0,
      failed_storage_removals: [] as string[],
    };

    // 1. Purge expired sandboxes' Storage files FIRST, then delete DB rows
    const { data: expiredSandboxes } = await admin
      .from("families")
      .select("id")
      .eq("is_sandbox", true)
      .lt("expires_at", nowIso)
      .limit(50);

    for (const fam of expiredSandboxes ?? []) {
      const files = await listAllFilesUnderPrefix(fam.id);
      if (files.length > 0) {
        const failed = await removeStoragePaths(files);
        summary.failed_storage_removals.push(...failed);
        summary.sandbox_storage_files_removed += files.length - failed.length;
      }

      const { error: delFamErr } = await admin.from("families").delete().eq("id", fam.id);
      if (!delFamErr) {
        summary.expired_sandboxes_deleted += 1;
      }
    }

    // 2. Hard-purge photos past their 30-day Trash expiry (NEVER auto-delete at 7 days!)
    const { data: expiredTrashPhotos } = await admin
      .from("photos")
      .select("id, storage_path")
      .not("trashed_at", "is", null)
      .lt("trash_expires_at", nowIso)
      .limit(200);

    if (expiredTrashPhotos && expiredTrashPhotos.length > 0) {
      const paths = expiredTrashPhotos.map((p) => p.storage_path).filter(Boolean);
      const failed = await removeStoragePaths(paths);
      summary.failed_storage_removals.push(...failed);

      const ids = expiredTrashPhotos.map((p) => p.id);
      const { error: delPhotoErr } = await admin.from("photos").delete().in("id", ids);
      if (!delPhotoErr) {
        summary.trashed_photos_purged += ids.length;
      }
    }

    // 3. Delete orphaned anonymous auth.users (and expired sandbox synthetic personas)
    // ONLY where they have ZERO rows in `family_members`.
    const { data: activeMembers } = await admin
      .from("family_members")
      .select("user_id");
    const activeUserIds = new Set((activeMembers ?? []).map((m) => m.user_id));

    let page = 1;
    const perPage = 100;
    const staleCutoff = Date.now() - 24 * 60 * 60 * 1000;

    while (page <= 10) {
      const { data: usersPage, error: listErr } = await admin.auth.admin.listUsers({
        page,
        perPage,
      });
      if (listErr || !usersPage?.users?.length) break;

      for (const u of usersPage.users) {
        const isAnon = Boolean(u.is_anonymous);
        const isSandboxPersona = Boolean(u.user_metadata?.is_sandbox_persona);
        const createdMs = Date.parse(u.created_at ?? "");
        const isOldEnough = !Number.isNaN(createdMs) && createdMs < staleCutoff;

        if (!activeUserIds.has(u.id) && (isSandboxPersona || (isAnon && isOldEnough))) {
          const { error: delUserErr } = await admin.auth.admin.deleteUser(u.id);
          if (!delUserErr) {
            summary.orphaned_anon_users_deleted += 1;
          }
        }
      }

      if (usersPage.users.length < perPage) break;
      page += 1;
    }

    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    return jsonError(err);
  }
}
