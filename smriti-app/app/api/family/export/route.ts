import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  jsonError,
  logAudit,
  maskMemberContact,
  resolveUserFamilyMember,
} from "@/lib/auth/guards";
import { createSignedReadUrlsBatch } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  AudioSegmentRow,
  CombinedStorySummaryRow,
  ExportManifest,
  FamilyMemberRow,
  PhotoRow,
  PhotoStoryRow,
  QuestionRow,
  TripRow,
} from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const viewer = await resolveUserFamilyMember(
      user.id,
      url.searchParams.get("family_id"),
      ["admin"]
    );

    const admin = createSupabaseAdminClient();
    const [
      famRes,
      membersRes,
      tripsRes,
      photosRes,
      storiesRes,
      segmentsRes,
      combinedRes,
      questionsRes,
    ] = await Promise.all([
      admin.from("families").select("id, display_name, slug").eq("id", viewer.family_id).single(),
      admin.from("family_members").select("*").eq("family_id", viewer.family_id),
      admin.from("trips").select("*").eq("family_id", viewer.family_id),
      admin.from("photos").select("*").eq("family_id", viewer.family_id),
      admin.from("photo_stories").select("*").eq("family_id", viewer.family_id),
      admin.from("audio_segments").select("*").eq("family_id", viewer.family_id),
      admin.from("combined_story_summaries").select("*").eq("family_id", viewer.family_id),
      admin.from("questions").select("*").eq("family_id", viewer.family_id),
    ]);

    const photos = (photosRes.data ?? []) as PhotoRow[];
    const stories = (storiesRes.data ?? []) as PhotoStoryRow[];
    const segments = (segmentsRes.data ?? []) as AudioSegmentRow[];

    const photoIds = photos.map((p) => p.id);
    const creditsByPhoto = new Map<string, string[]>();
    if (photoIds.length > 0) {
      const { data: creditRows } = await admin
        .from("photo_credit_members")
        .select("photo_id, member_id")
        .in("photo_id", photoIds);
      for (const c of creditRows ?? []) {
        const list = creditsByPhoto.get(c.photo_id) ?? [];
        list.push(c.member_id);
        creditsByPhoto.set(c.photo_id, list);
      }
    }

    // 10-minute signed download URLs so browser bundles ZIP directly from Supabase Storage
    const signedMap = await createSignedReadUrlsBatch(
      [...photos.map((p) => p.storage_path), ...stories.map((s) => s.audio_path)],
      600
    );

    const manifest: ExportManifest = {
      exported_at: new Date().toISOString(),
      family: famRes.data ?? {
        id: viewer.family_id,
        display_name: "Family Archive",
        slug: "family-archive",
      },
      members: ((membersRes.data ?? []) as FamilyMemberRow[]).map((m) =>
        maskMemberContact(m, "admin", user.id)
      ),
      trips: (tripsRes.data ?? []) as TripRow[],
      photos: photos.map((p) => ({
        ...p,
        download_url: signedMap.get(p.storage_path) ?? null,
        credit_member_ids: creditsByPhoto.get(p.id) ?? [],
      })),
      stories: stories.map((s) => ({
        ...s,
        download_url: signedMap.get(s.audio_path) ?? null,
        segments: segments.filter((seg) => seg.story_id === s.id),
      })),
      combined_summaries: (combinedRes.data ?? []) as CombinedStorySummaryRow[],
      questions: (questionsRes.data ?? []) as QuestionRow[],
    };

    await logAudit(viewer.family_id, user.id, "family_archive_exported", "families", viewer.family_id, {
      photos: photos.length,
      stories: stories.length,
    });

    return NextResponse.json(manifest);
  } catch (err) {
    return jsonError(err);
  }
}
