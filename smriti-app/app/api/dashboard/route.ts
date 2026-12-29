import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  maskMemberContact,
  resolveUserFamilyMember,
} from "@/lib/auth/guards";
import { createSignedReadUrlsBatch, resolvePhotoUrl } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  FamilyMemberRow,
  FamilyRow,
  HydratedPhoto,
  NotificationRow,
  PhotoRow,
  PhotoStoryRow,
  QuestionRow,
  TripRow,
} from "@/lib/types";

export const runtime = "nodejs";

/**
 * Single aggregated high-speed endpoint powering the Admin & Contributor Dashboards.
 * Runs all Postgres queries in ONE parallel Promise.all so /dashboard renders in ~200–300ms
 * instead of making 5 serial roundtrips to Supabase!
 */
export async function GET(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const viewer = await resolveUserFamilyMember(user.id, url.searchParams.get("family_id"));
    const isAdmin = viewer.role === "admin";
    const isEditor = viewer.role === "admin" || viewer.role === "contributor";

    const admin = createSupabaseAdminClient();

    const [
      membershipsRes,
      familyRes,
      membersRes,
      photosRes,
      storiesRes,
      tripsRes,
      questionsRes,
      joinReqRes,
      notifsRes,
      combinedRes,
    ] = await Promise.all([
      admin
        .from("family_members")
        .select(
          "id, family_id, display_name, role, preferred_lang, families!inner(id, display_name, slug, is_sandbox, expires_at)"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      admin.from("families").select("*").eq("id", viewer.family_id).single(),
      admin
        .from("family_members")
        .select("*")
        .eq("family_id", viewer.family_id)
        .order("created_at", { ascending: true }),
      admin
        .from("photos")
        .select("*")
        .eq("family_id", viewer.family_id)
        .is("trashed_at", null)
        .order("created_at", { ascending: false })
        .limit(30),
      admin
        .from("photo_stories")
        .select("id, photo_id, speaker_member_id, source_lang, duration_ms, transcript_clean, transcript_raw, audio_path, confirmed_at, is_ai_audio, created_at")
        .eq("family_id", viewer.family_id)
        .is("trashed_at", null)
        .order("created_at", { ascending: false })
        .limit(60),
      admin
        .from("trips")
        .select("*")
        .eq("family_id", viewer.family_id)
        .order("start_date", { ascending: false, nullsFirst: false })
        .limit(12),
      admin
        .from("questions")
        .select("*")
        .eq("family_id", viewer.family_id)
        .order("created_at", { ascending: false })
        .limit(25),
      isAdmin
        ? admin
            .from("join_requests")
            .select("*")
            .eq("family_id", viewer.family_id)
            .eq("status", "pending")
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      admin
        .from("notifications")
        .select("*")
        .eq("family_id", viewer.family_id)
        .order("created_at", { ascending: false })
        .limit(30),
      admin
        .from("combined_story_summaries")
        .select("id, photo_id, combined_text, source_story_ids")
        .eq("family_id", viewer.family_id),
    ]);

    if (familyRes.error) {
      throw new HttpError(500, "DASHBOARD_FETCH_FAILED", familyRes.error.message);
    }

    const family = familyRes.data as FamilyRow;
    const rawMembers = (membersRes.data ?? []) as FamilyMemberRow[];
    const members = rawMembers.map((m) => maskMemberContact(m, viewer.role, user.id));
    const memberById = new Map(members.map((m) => [m.id, m]));

    const photos = (photosRes.data ?? []) as PhotoRow[];
    const stories = (storiesRes.data ?? []) as Array<
      Pick<
        PhotoStoryRow,
        | "id"
        | "photo_id"
        | "speaker_member_id"
        | "source_lang"
        | "duration_ms"
        | "transcript_clean"
        | "transcript_raw"
        | "audio_path"
        | "confirmed_at"
        | "is_ai_audio"
        | "created_at"
      >
    >;
    const trips = (tripsRes.data ?? []) as TripRow[];
    const questions = (questionsRes.data ?? []) as QuestionRow[];
    const combined = combinedRes.data ?? [];

    // Filter visible notifications by caller role / recipient
    const rawNotifs = (notifsRes.data ?? []) as NotificationRow[];
    const notifications = rawNotifs.filter((n) => {
      if (n.recipient_user_id && n.recipient_user_id !== user.id) return false;
      if (n.target_role === "admin" && !isAdmin) return false;
      if (n.target_role === "contributor" && !isEditor) return false;
      return true;
    });

    // Sign top photo thumbnails & question audio in one batch
    const signList: Array<string | null> = [
      ...photos.slice(0, 12).map((p) => p.storage_path),
      ...questions.slice(0, 10).map((q) => q.question_audio_path),
    ];
    const signedMap = await createSignedReadUrlsBatch(signList, 1800);

    const visiblePhotos = isEditor
      ? photos
      : photos.filter((p) => Boolean(p.confirmed_at));

    const recentPhotos: Partial<HydratedPhoto>[] = visiblePhotos.slice(0, 8).map((p) => {
      const pStories = stories.filter((s) => s.photo_id === p.id);
      const comb = combined.find((c) => c.photo_id === p.id);
      const confirmedStory = pStories.find((s) => Boolean(s.confirmed_at)) ?? pStories[0] ?? null;
      return {
        id: p.id,
        occasion: p.occasion,
        coarse_location: p.coarse_location,
        taken_at: p.taken_at,
        created_at: p.created_at,
        confirmed_at: p.confirmed_at,
        duplicate_status: p.duplicate_status,
        duplicate_distance: p.duplicate_distance,
        signed_url: resolvePhotoUrl(p.storage_path, signedMap.get(p.storage_path) ?? null),
        story_count: pStories.length,
        first_story_id: confirmedStory?.id ?? null,
        has_combined: Boolean(comb),
        combined_text: comb?.combined_text ?? null,
      } as Partial<HydratedPhoto> & {
        story_count: number;
        first_story_id: string | null;
        has_combined: boolean;
        combined_text: string | null;
      };
    });

    const duplicateCount = isAdmin
      ? photos.filter((p) => p.duplicate_status === "pending_review").length
      : 0;

    const openQuestions = questions.filter((q) => q.status === "open");
    const hydratedQuestions = questions.slice(0, 12).map((q) => ({
      ...q,
      asker_name: q.asker_member_id ? memberById.get(q.asker_member_id)?.display_name ?? "Family" : "Family",
      target_name: q.target_member_id ? memberById.get(q.target_member_id)?.display_name ?? null : null,
      question_audio_url: q.question_audio_path ? signedMap.get(q.question_audio_path) ?? null : null,
    }));

    const allMemberships = (membershipsRes.data ?? []).map((row) => {
      const fam = row.families as unknown as {
        id: string;
        display_name: string;
        slug: string;
        is_sandbox: boolean;
        expires_at: string | null;
      };
      return {
        family_id: fam.id,
        family_name: fam.display_name,
        family_slug: fam.slug,
        is_sandbox: fam.is_sandbox,
        expires_at: fam.expires_at,
        role: row.role,
        member_id: row.id,
        display_name: row.display_name,
        preferred_lang: row.preferred_lang,
      };
    });

    return NextResponse.json({
      family,
      viewer_member: maskMemberContact(viewer, viewer.role, user.id),
      all_memberships: allMemberships,
      stats: {
        photos: visiblePhotos.length,
        stories: stories.filter((s) => isEditor || s.confirmed_at).length,
        drafts: isEditor ? stories.filter((s) => !s.confirmed_at).length : 0,
        members: members.length,
        trips: trips.length,
        open_queries: openQuestions.length,
        pending_joins: (joinReqRes.data ?? []).length,
        duplicates: duplicateCount,
      },
      members,
      trips: trips.slice(0, 6),
      recent_photos: recentPhotos,
      questions: hydratedQuestions,
      join_requests: joinReqRes.data ?? [],
      notifications,
      unread_notifications: notifications.filter((n) => !n.read_at).length,
    });
  } catch (err) {
    return jsonError(err);
  }
}
