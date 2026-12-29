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
  AudioSegmentRow,
  CombinedStorySummaryRow,
  FamilyMemberRow,
  HydratedPhoto,
  HydratedStory,
  HydratedTrip,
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
    const requestedFamilyId = url.searchParams.get("family_id");
    const includeTrash = url.searchParams.get("include_trash") === "1";

    const viewer = await resolveUserFamilyMember(user.id, requestedFamilyId);
    const isEditor = viewer.role === "admin" || viewer.role === "contributor";
    const isAdmin = viewer.role === "admin";

    const admin = createSupabaseAdminClient();

    const [
      familyRes,
      membersRes,
      tripsRes,
      photosRes,
      storiesRes,
      segmentsRes,
      combinedRes,
      questionsRes,
    ] = await Promise.all([
      admin.from("families").select("*").eq("id", viewer.family_id).single(),
      admin.from("family_members").select("*").eq("family_id", viewer.family_id),
      admin
        .from("trips")
        .select("*")
        .eq("family_id", viewer.family_id)
        .order("start_date", { ascending: false, nullsFirst: false }),
      (() => {
        let q = admin
          .from("photos")
          .select("*")
          .eq("family_id", viewer.family_id)
          .order("taken_at", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false });
        if (!isEditor) {
          q = q.not("confirmed_at", "is", null).is("trashed_at", null);
        } else if (!includeTrash) {
          q = q.is("trashed_at", null);
        }
        return q;
      })(),
      (() => {
        let q = admin
          .from("photo_stories")
          .select("*")
          .eq("family_id", viewer.family_id)
          .is("trashed_at", null)
          .order("created_at", { ascending: false });
        if (!isEditor) {
          q = q.not("confirmed_at", "is", null);
        }
        return q;
      })(),
      admin
        .from("audio_segments")
        .select("*")
        .eq("family_id", viewer.family_id)
        .order("start_ms", { ascending: true }),
      admin.from("combined_story_summaries").select("*").eq("family_id", viewer.family_id),
      admin
        .from("questions")
        .select("*")
        .eq("family_id", viewer.family_id)
        .order("created_at", { ascending: false }),
    ]);

    if (familyRes.error) {
      throw new HttpError(500, "FAMILY_FETCH_FAILED", familyRes.error.message);
    }

    const rawMembers = (membersRes.data ?? []) as FamilyMemberRow[];
    const maskedMembers = rawMembers.map((m) =>
      maskMemberContact(m, viewer.role, user.id)
    );
    const memberById = new Map(maskedMembers.map((m) => [m.id, m]));

    const allPhotos = (photosRes.data ?? []) as PhotoRow[];
    const activePhotos = allPhotos.filter((p) => !p.trashed_at);
    const trashedPhotos = isEditor ? allPhotos.filter((p) => Boolean(p.trashed_at)) : [];
    const allStories = (storiesRes.data ?? []) as PhotoStoryRow[];
    const allSegments = (segmentsRes.data ?? []) as AudioSegmentRow[];
    const allCombined = (combinedRes.data ?? []) as CombinedStorySummaryRow[];
    const allTrips = (tripsRes.data ?? []) as TripRow[];
    const allQuestions = (questionsRes.data ?? []) as QuestionRow[];

    // Fetch uploader credits for visible photos
    const photoIds = allPhotos.map((p) => p.id);
    const creditsMap = new Map<string, string[]>();
    if (photoIds.length > 0) {
      const { data: creditRows } = await admin
        .from("photo_credit_members")
        .select("photo_id, member_id")
        .in("photo_id", photoIds);
      for (const c of creditRows ?? []) {
        const list = creditsMap.get(c.photo_id) ?? [];
        list.push(c.member_id);
        creditsMap.set(c.photo_id, list);
      }
    }

    // Batch-sign all photo & audio paths once (private bucket, short-lived URLs)
    const signPaths: Array<string | null> = [
      ...allPhotos.map((p) => p.storage_path),
      ...allStories.map((s) => s.audio_path),
      ...allQuestions.map((q) => q.question_audio_path),
    ];
    const signedMap = await createSignedReadUrlsBatch(signPaths, 3600);

    const segmentsByStory = new Map<string, AudioSegmentRow[]>();
    for (const seg of allSegments) {
      const list = segmentsByStory.get(seg.story_id) ?? [];
      list.push(seg);
      segmentsByStory.set(seg.story_id, list);
    }

    const hydratedStories: HydratedStory[] = allStories.map((s) => {
      const sp = s.speaker_member_id ? memberById.get(s.speaker_member_id) : undefined;
      return {
        ...s,
        audio_url: signedMap.get(s.audio_path) ?? null,
        speaker_name: sp?.display_name ?? "Family Member",
        speaker_is_deceased: sp?.is_deceased ?? false,
        speaker_can_call: sp?.can_call ?? false,
        speaker_phone: sp?.can_call ? sp.phone_number : null,
        segments: segmentsByStory.get(s.id) ?? [],
      };
    });

    const storiesByPhoto = new Map<string, HydratedStory[]>();
    for (const hs of hydratedStories) {
      if (hs.photo_id) {
        const list = storiesByPhoto.get(hs.photo_id) ?? [];
        list.push(hs);
        storiesByPhoto.set(hs.photo_id, list);
      }
    }

    const combinedByPhoto = new Map<string, CombinedStorySummaryRow>();
    for (const cs of allCombined) {
      if (cs.photo_id) combinedByPhoto.set(cs.photo_id, cs);
    }

    const hydratePhoto = (p: PhotoRow): HydratedPhoto => {
      const creditIds = creditsMap.get(p.id) ?? (p.canonical_uploader_id ? [p.canonical_uploader_id] : []);
      return {
        ...p,
        signed_url: resolvePhotoUrl(p.storage_path, signedMap.get(p.storage_path) ?? null),
        credit_member_ids: creditIds,
        credit_names: creditIds.map((cid) => memberById.get(cid)?.display_name ?? "Family"),
        stories: storiesByPhoto.get(p.id) ?? [],
        combined_summary: combinedByPhoto.get(p.id) ?? null,
      };
    };

    const hydratedPhotos = activePhotos.map(hydratePhoto);
    const hydratedTrashed = trashedPhotos.map(hydratePhoto);

    const hydratedTrips: HydratedTrip[] = allTrips.map((t) => {
      const tripPhotos = hydratedPhotos.filter((p) => p.trip_id === t.id && p.confirmed_at);
      const cover =
        (t.cover_photo_id && hydratedPhotos.find((p) => p.id === t.cover_photo_id)) ||
        tripPhotos[0] ||
        null;
      const storyCount = tripPhotos.reduce((acc, p) => acc + p.stories.length, 0);
      return {
        ...t,
        cover_url: cover?.signed_url ?? null,
        photo_count: tripPhotos.length,
        story_count: storyCount,
      };
    });

    // Duplicate review queue (admin only)
    const duplicateReviews = isAdmin
      ? hydratedPhotos
          .filter((p) => p.duplicate_status === "pending_review" && p.duplicate_of_photo_id)
          .map((p) => ({
            uploaded_photo: p,
            existing_photo:
              hydratedPhotos.find((other) => other.id === p.duplicate_of_photo_id) ?? null,
            distance: p.duplicate_distance,
          }))
          .filter((item) => item.existing_photo !== null)
      : [];

    // Pick deterministic "Today's Memory" (day-of-year rotation over confirmed stories)
    const confirmedStories = hydratedStories.filter((s) => Boolean(s.confirmed_at));
    let todaysMemory: {
      story: HydratedStory;
      photo: HydratedPhoto | null;
    } | null = null;
    if (confirmedStories.length > 0) {
      const dayOfYear = Math.floor(
        (Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 86_400_000
      );
      const picked = confirmedStories[dayOfYear % confirmedStories.length]!;
      todaysMemory = {
        story: picked,
        photo: picked.photo_id
          ? hydratedPhotos.find((p) => p.id === picked.photo_id) ?? null
          : null,
      };
    }

    const hydratedQuestions = allQuestions.map((q) => ({
      ...q,
      question_audio_url: q.question_audio_path
        ? signedMap.get(q.question_audio_path) ?? null
        : null,
      asker_name: q.asker_member_id ? memberById.get(q.asker_member_id)?.display_name ?? null : null,
      target_name: q.target_member_id ? memberById.get(q.target_member_id)?.display_name ?? null : null,
      answer_story: q.answer_story_id
        ? hydratedStories.find((s) => s.id === q.answer_story_id) ?? null
        : null,
    }));

    return NextResponse.json({
      family: familyRes.data,
      viewer_member: maskMemberContact(viewer, viewer.role, user.id),
      members: maskedMembers,
      trips: hydratedTrips,
      photos: hydratedPhotos,
      trashed_photos: hydratedTrashed,
      stories: hydratedStories,
      duplicate_reviews: duplicateReviews,
      questions: hydratedQuestions,
      todays_memory: todaysMemory,
    });
  } catch (err) {
    return jsonError(err);
  }
}
