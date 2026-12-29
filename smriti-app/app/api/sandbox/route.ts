import { NextResponse } from "next/server";
import {
  createRateLimiter,
  enforceQuota,
  getClientIp,
  getVerifiedUser,
  HttpError,
  jsonError,
  slugifyFamilyName,
} from "@/lib/auth/guards";
import {
  buildDemoFallbackWav,
  copyDemoAssetIfPresent,
  uploadPrivateBytes,
} from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const burstLimit = createRateLimiter(6, 60_000);

async function seedDemoAudio(
  sourceDemoPath: string,
  destPath: string,
  fallbackWav: Uint8Array,
  ttsFallback?: { text: string; lang: string; speaker: string }
): Promise<string> {
  const copied = await copyDemoAssetIfPresent(sourceDemoPath, destPath);
  if (copied) return destPath;

  // Synthesize real crisp speech via Bulbul v4-flash if seed bucket is empty
  const apiKey = process.env.SARVAM_API_KEY?.trim();
  const baseUrl = (process.env.SARVAM_BASE_URL?.trim() || "https://api.sarvam.ai").replace(/\/$/, "");
  if (apiKey && ttsFallback) {
    try {
      const r = await fetch(`${baseUrl}/text-to-speech`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": apiKey,
        },
        body: JSON.stringify({
          text: ttsFallback.text,
          target_language_code: ttsFallback.lang,
          model: process.env.SARVAM_TTS_MODEL?.trim() || "bulbul:v4-flash",
          speaker: ttsFallback.speaker,
          pace: 1,
          speech_sample_rate: 24000,
          output_audio_codec: "mp3",
        }),
      });
      if (r.ok) {
        const j = (await r.json()) as { audios?: string[] };
        const b64 = (j.audios ?? []).join("");
        if (b64) {
          await uploadPrivateBytes(destPath, new Uint8Array(Buffer.from(b64, "base64")), "audio/mpeg");
          return destPath;
        }
      }
    } catch (err) {
      console.warn("[smriti:sandbox-tts-fallback-warn]", err);
    }
  }

  const wavDest = destPath.replace(/\.mp3$/i, ".wav");
  await uploadPrivateBytes(wavDest, fallbackWav, "audio/wav");
  return wavDest;
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    burstLimit(`sandbox:${ip}`);

    const user = await getVerifiedUser(request);
    const url = new URL(request.url);
    const forceNew = url.searchParams.get("force_new") === "1";

    const admin = createSupabaseAdminClient();

    // REUSE existing active sandbox family for this user so judges/users never pile up duplicates!
    if (!forceNew) {
      const { data: existingMem } = await admin
        .from("family_members")
        .select("family_id, families!inner(id, slug, expires_at, is_sandbox)")
        .eq("user_id", user.id)
        .eq("families.is_sandbox", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const fam = existingMem?.families as unknown as
        | { id: string; slug: string; expires_at: string | null; is_sandbox: boolean }
        | undefined;
      if (fam?.id && (!fam.expires_at || Date.parse(fam.expires_at) > Date.now())) {
        return NextResponse.json({
          family_id: fam.id,
          slug: fam.slug,
          expires_at: fam.expires_at,
          is_sandbox: true,
          reused: true,
        });
      }
    }

    await enforceQuota(`ip:${ip}`, "create_sandbox", 10);
    await enforceQuota(`user:${user.id}`, "create_sandbox", 4);

    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const slug = slugifyFamilyName("sen-demo-sandbox");

    const { data: created, error: famErr } = await admin.rpc(
      "create_family_with_admin",
      {
        p_display_name: "Sen Family Demo Archive",
        p_slug: slug,
        p_owner_user_id: user.id,
        p_member_name: "You (Demo Admin)",
        p_preferred_lang: "en-IN",
        p_is_sandbox: true,
        p_expires_at: expiresAt,
      }
    );

    if (famErr || !created) {
      throw new HttpError(500, "SANDBOX_CREATE_FAILED", famErr?.message ?? "Failed to seed sandbox.");
    }

    const { family_id: familyId, member_id: adminMemberId } = created as {
      family_id: string;
      member_id: string;
    };

    // Synthetic auth-less member records? No — family_members.user_id references auth.users!
    // For the sandbox demo profiles (Dadu, Ma, Didi) without forcing extra auth signups,
    // wait: FK constraint requires user_id -> auth.users(id). So we create dedicated demo-only
    // non-login placeholder auth users OR reuse the owner?
    // Wait: unique(family_id, user_id) prohibits reusing owner! Let's check:
    // Creating lightweight confirmed synthetic auth users scoped to the sandbox fails cleanup?
    // No — cron cleanup deletes auth.users with zero family_members rows, and when sandbox cascades,
    // their family_members rows vanish so cron cleanly sweeps them!
    const createSandboxPersonaUser = async (tag: string) => {
      const { data: u, error: uErr } = await admin.auth.admin.createUser({
        email: `sandbox-${familyId.slice(0, 8)}-${tag}@demo.smriti.local`,
        email_confirm: true,
        user_metadata: { is_sandbox_persona: true, sandbox_family_id: familyId },
      });
      if (uErr || !u.user) {
        throw new HttpError(500, "SANDBOX_PERSONA_FAILED", uErr?.message ?? "Persona seed failed.");
      }
      return u.user.id;
    };

    const [daduUserId, maUserId, riyaUserId] = await Promise.all([
      createSandboxPersonaUser("dadu"),
      createSandboxPersonaUser("ma"),
      createSandboxPersonaUser("riya"),
    ]);

    // Calculate upcoming birthday (3 days from now) for remembrance card demonstration
    const soon = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const daduDob = `1942-${String(soon.getUTCMonth() + 1).padStart(2, "0")}-${String(
      soon.getUTCDate()
    ).padStart(2, "0")}`;

    const maSoon = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000);
    const maDob = `1971-${String(maSoon.getUTCMonth() + 1).padStart(2, "0")}-${String(
      maSoon.getUTCDate()
    ).padStart(2, "0")}`;

    const { data: insertedMembers, error: mErr } = await admin
      .from("family_members")
      .insert([
        {
          family_id: familyId,
          user_id: daduUserId,
          display_name: "Dadu (Subir)",
          role: "contributor",
          phone_number: null,
          dob: daduDob,
          is_deceased: true,
          hide_contact_from_members: false,
          preferred_lang: "bn-IN",
          favorite_notes:
            "Loved Darjeeling first-flush tea, Rabindra Sangeet on Sunday mornings, and clay-cup chai at Kharagpur station.",
        },
        {
          family_id: familyId,
          user_id: maUserId,
          display_name: "Ma (Ananya)",
          role: "contributor",
          phone_number: "+919800000001",
          dob: maDob,
          is_deceased: false,
          hide_contact_from_members: false,
          preferred_lang: "bn-IN",
          favorite_notes:
            "Keeps handwritten hilsa mustard recipes in a blue tin and loves brass evening lamps.",
        },
        {
          family_id: familyId,
          user_id: riyaUserId,
          display_name: "Riya (Granddaughter)",
          role: "contributor",
          phone_number: "+919800000002",
          dob: null,
          is_deceased: false,
          hide_contact_from_members: false,
          preferred_lang: "en-IN",
          favorite_notes:
            "Always carried the film camera on family train trips and remembers every chai stop.",
        },
      ])
      .select("id, display_name");

    if (mErr || !insertedMembers || insertedMembers.length < 3) {
      throw new HttpError(500, "SANDBOX_MEMBERS_FAILED", mErr?.message ?? "Members seed failed.");
    }

    const daduMemberId = insertedMembers.find((m) => m.display_name.startsWith("Dadu"))!.id;
    const maMemberId = insertedMembers.find((m) => m.display_name.startsWith("Ma"))!.id;
    const riyaMemberId = insertedMembers.find((m) => m.display_name.startsWith("Riya"))!.id;

    // Set family admin helpline contact so members always know who to call for help
    await admin
      .from("families")
      .update({
        admin_support_name: "Ma (Ananya)",
        admin_support_phone: "+919800000001",
      })
      .eq("id", familyId);

    // Seed 2 trips
    const { data: trips, error: tErr } = await admin
      .from("trips")
      .insert([
        {
          family_id: familyId,
          title: "Puri Winter Trip",
          title_source: "ai_suggested",
          start_date: "2023-12-18",
          end_date: "2023-12-22",
          coarse_location: "Puri, Odisha",
          summary:
            "Overnight train journey to Puri with station chai stops, morning sea walks, and two perspectives from Dadu and Ma.",
        },
        {
          family_id: familyId,
          title: "Sunday Lunch",
          title_source: "ai_suggested",
          start_date: "2024-10-13",
          end_date: "2024-10-13",
          coarse_location: "Kolkata",
          summary:
            "Ma's sunlit Sunday kitchen counter with the vintage blue recipe tin, mustard oil bottle, and handwritten hilsa mustard recipe notes.",
        },
        {
          family_id: familyId,
          title: "Durga Puja Courtyard",
          title_source: "ai_suggested",
          start_date: "2024-10-10",
          end_date: "2024-10-12",
          coarse_location: "Kolkata",
          summary:
            "Evening dhaak echoes, glowing brass oil lamps on terracotta tiles, and marigold garlands along the old veranda pillars.",
        },
      ])
      .select("id, title");

    if (tErr || !trips || trips.length < 2) {
      throw new HttpError(500, "SANDBOX_TRIPS_FAILED", tErr?.message ?? "Trips seed failed.");
    }

    const puriTripId = trips.find((t) => t.title.includes("Puri"))!.id;
    const pujaTripId = trips.find((t) => t.title.includes("Durga"))!.id;
    const sundayTripId = trips.find((t) => t.title.includes("Sunday"))!.id;

    // Copy optional real seed assets from smriti-demo-assets or fallback WAV audio
    const fallbackWav = buildDemoFallbackWav();
    const [puriPhotoExists, pujaPhotoExists, kitchenPhotoExists] = await Promise.all([
      copyDemoAssetIfPresent("demo/puri-train.jpg", `${familyId}/demo/puri-train.jpg`),
      copyDemoAssetIfPresent(
        "demo/durga-puja-courtyard.jpg",
        `${familyId}/demo/durga-puja-courtyard.jpg`
      ),
      copyDemoAssetIfPresent("demo/sunday-kitchen.jpg", `${familyId}/demo/sunday-kitchen.jpg`),
    ]);
    void puriPhotoExists;
    void pujaPhotoExists;
    void kitchenPhotoExists;

    const [daduAudioPath, maAudioPath, riyaAudioPath, pujaAudioPath, kitchenAudioPath] = await Promise.all([
      seedDemoAudio(
        "demo/dadu-puri-story.mp3",
        `${familyId}/demo/dadu-puri-story.mp3`,
        fallbackWav,
        {
          text: "We boarded the Howrah Express just after sunset with two steel tiffin boxes. Oh, we went to the railway station at Kharagpur around midnight just to drink hot ginger chai in clay cups while fog drifted across platform four.",
          lang: "en-IN",
          speaker: "shubh_en_narration_gentle",
        }
      ),
      seedDemoAudio(
        "demo/ma-puri-story.mp3",
        `${familyId}/demo/ma-puri-story.mp3`,
        fallbackWav,
        {
          text: "Baba always swore the tea tasted sweeter near the railway station bookstall. I remember we nearly dropped the muri packet when the whistle blew early and everyone burst out laughing.",
          lang: "en-IN",
          speaker: "aditi_en_stories",
        }
      ),
      seedDemoAudio(
        "demo/riya-puri-story.mp3",
        `${familyId}/demo/riya-puri-story.mp3`,
        fallbackWav,
        {
          text: "From the window seat I watched platform four glow orange in the fog. Dadu handed me half his clay cup of ginger chai and said, never sleep through Kharagpur on the Howrah Express.",
          lang: "en-IN",
          speaker: "roopa_en_conversational",
        }
      ),
      seedDemoAudio(
        "demo/puja-courtyard-story.mp3",
        `${familyId}/demo/puja-courtyard-story.mp3`,
        fallbackWav,
        {
          text: "সন্ধ্যাবেলা প্রদীপ জ্বালিয়ে ঢাকের আওয়াজ শুনতে শুনতে পুরো উঠোনটা আলোয় ভরে যেত।",
          lang: "bn-IN",
          speaker: "roopa_bn_conversational",
        }
      ),
      seedDemoAudio(
        "demo/kitchen-story.mp3",
        `${familyId}/demo/kitchen-story.mp3`,
        fallbackWav,
        {
          text: "रविवार को सुबह-सुबह नीले डिब्बे से पुरानी सरसों इलिश की रेसिपी निकलती थी, और रसोई में जीरे और सरसों के तेल की खुशबू फैल जाती थी।",
          lang: "hi-IN",
          speaker: "roopa_hi_companion",
        }
      ),
    ]);

    const nowIso = new Date().toISOString();
    const twoYearsAgo = new Date(Date.now() - 2 * 365 * 24 * 60 * 60 * 1000).toISOString();

    const { data: photos, error: pErr } = await admin
      .from("photos")
      .insert([
        {
          family_id: familyId,
          trip_id: puriTripId,
          canonical_uploader_id: daduMemberId,
          storage_path: `${familyId}/demo/puri-train.jpg`,
          width: 1600,
          height: 1120,
          file_size_bytes: 284000,
          phash: "a894c63c9e1834f2",
          taken_at: twoYearsAgo,
          coarse_location: "Kharagpur / Puri",
          scene_caption:
            "Warm evening light across a quiet railway platform with steel flasks and leather weekend bags beside a blue express carriage.",
          caption_status: "done",
          people_member_ids: [daduMemberId, maMemberId],
          occasion: "Puri Trip",
          fuzzy_date: "December 2023",
          duplicate_status: "none",
          confirmed_at: nowIso,
          confirmed_by: user.id,
        },
        {
          family_id: familyId,
          trip_id: pujaTripId,
          canonical_uploader_id: maMemberId,
          storage_path: `${familyId}/demo/durga-puja-courtyard.jpg`,
          width: 1600,
          height: 1200,
          file_size_bytes: 312000,
          phash: "3c71b48e20f9521a",
          taken_at: "2024-10-11T12:30:00Z",
          coarse_location: "Kolkata",
          scene_caption:
            "An old courtyard glowing with brass oil lamps, marigold garlands, and warm dusk reflections on terracotta floors.",
          caption_status: "done",
          people_member_ids: [maMemberId],
          occasion: "Durga Puja",
          fuzzy_date: "Autumn 2024",
          duplicate_status: "none",
          confirmed_at: nowIso,
          confirmed_by: user.id,
        },
        {
          family_id: familyId,
          trip_id: sundayTripId,
          canonical_uploader_id: maMemberId,
          storage_path: `${familyId}/demo/sunday-kitchen.jpg`,
          width: 1400,
          height: 1050,
          file_size_bytes: 245000,
          phash: "f1248d72a60b3ce4",
          taken_at: "2024-10-13T05:30:00Z",
          coarse_location: "Kolkata",
          scene_caption:
            "Sunlight falling on a kitchen counter with a small blue recipe tin, mustard oil bottle, brass mortar, and two steel tumblers.",
          caption_status: "done",
          people_member_ids: [maMemberId],
          occasion: "Sunday Lunch",
          fuzzy_date: "October 2024",
          duplicate_status: "none",
          confirmed_at: nowIso,
          confirmed_by: user.id,
        },
      ])
      .select("id, storage_path");

    if (pErr || !photos || photos.length < 3) {
      throw new HttpError(500, "SANDBOX_PHOTOS_FAILED", pErr?.message ?? "Photos seed failed.");
    }

    const puriPhotoId = photos.find((p) => p.storage_path.includes("puri-train"))!.id;
    const pujaPhotoId = photos.find((p) => p.storage_path.includes("durga-puja"))!.id;
    const kitchenPhotoId = photos.find((p) => p.storage_path.includes("sunday-kitchen"))!.id;

    await admin.from("trips").update({ cover_photo_id: puriPhotoId }).eq("id", puriTripId);
    await admin.from("trips").update({ cover_photo_id: pujaPhotoId }).eq("id", pujaTripId);
    await admin.from("trips").update({ cover_photo_id: kitchenPhotoId }).eq("id", sundayTripId);

    await admin.from("photo_credit_members").insert([
      { photo_id: puriPhotoId, member_id: daduMemberId },
      { photo_id: puriPhotoId, member_id: maMemberId },
      { photo_id: puriPhotoId, member_id: riyaMemberId },
      { photo_id: pujaPhotoId, member_id: maMemberId },
      { photo_id: kitchenPhotoId, member_id: maMemberId },
    ]);

    // Seed 5 stories — puriPhotoId has 3 independent speakers (Dadu, Ma & Riya!)
    const { data: stories, error: sErr } = await admin
      .from("photo_stories")
      .insert([
        {
          family_id: familyId,
          photo_id: puriPhotoId,
          trip_id: puriTripId,
          speaker_member_id: daduMemberId,
          origin: "contributor",
          audio_path: daduAudioPath,
          duration_ms: 16224,
          source_lang: "en-IN",
          is_ai_audio: true,
          is_sample: true,
          transcript_raw:
            "We boarded the Howrah Express just after sunset with two steel tiffin boxes. Oh, we went to the railway station at Kharagpur around midnight just to drink hot ginger chai in clay cups while fog drifted across platform four.",
          transcript_clean:
            "We boarded the Howrah Express just after sunset with two steel tiffin boxes. Oh, we went to the railway station at Kharagpur around midnight just to drink hot ginger chai in clay cups while fog drifted across platform four.",
          people: ["Dadu", "Ma", "Riya"],
          occasion: "Puri Trip",
          fuzzy_date: "December 2023",
          transcription_status: "done",
          tags_status: "done",
          segments_status: "done",
          confirmed_at: nowIso,
          confirmed_by: user.id,
        },
        {
          family_id: familyId,
          photo_id: puriPhotoId,
          trip_id: puriTripId,
          speaker_member_id: maMemberId,
          origin: "contributor",
          audio_path: maAudioPath,
          duration_ms: 13008,
          source_lang: "en-IN",
          is_ai_audio: true,
          is_sample: true,
          transcript_raw:
            "Baba always swore the tea tasted sweeter near the railway station bookstall. I remember we nearly dropped the muri packet when the whistle blew early and everyone burst out laughing.",
          transcript_clean:
            "Baba always swore the tea tasted sweeter near the railway station bookstall. I remember we nearly dropped the muri packet when the whistle blew early and everyone burst out laughing.",
          people: ["Dadu", "Ma", "Riya"],
          occasion: "Puri Trip",
          fuzzy_date: "December 2023",
          transcription_status: "done",
          tags_status: "done",
          segments_status: "done",
          confirmed_at: nowIso,
          confirmed_by: user.id,
        },
        {
          family_id: familyId,
          photo_id: puriPhotoId,
          trip_id: puriTripId,
          speaker_member_id: riyaMemberId,
          origin: "contributor",
          audio_path: riyaAudioPath,
          duration_ms: 11376,
          source_lang: "en-IN",
          is_ai_audio: true,
          is_sample: true,
          transcript_raw:
            "From the window seat I watched platform four glow orange in the fog. Dadu handed me half his clay cup of ginger chai and said, never sleep through Kharagpur on the Howrah Express.",
          transcript_clean:
            "From the window seat I watched platform four glow orange in the fog. Dadu handed me half his clay cup of ginger chai and said, never sleep through Kharagpur on the Howrah Express.",
          people: ["Dadu", "Riya"],
          occasion: "Puri Trip",
          fuzzy_date: "December 2023",
          transcription_status: "done",
          tags_status: "done",
          segments_status: "done",
          confirmed_at: nowIso,
          confirmed_by: user.id,
        },
        {
          family_id: familyId,
          photo_id: pujaPhotoId,
          trip_id: pujaTripId,
          speaker_member_id: maMemberId,
          origin: "contributor",
          audio_path: pujaAudioPath,
          duration_ms: 6216,
          source_lang: "bn-IN",
          is_ai_audio: true,
          is_sample: true,
          transcript_raw:
            "সন্ধ্যাবেলা প্রদীপ জ্বালিয়ে ঢাকের আওয়াজ শুনতে শুনতে পুরো উঠোনটা আলোয় ভরে যেত।",
          transcript_clean:
            "সন্ধ্যাবেলা প্রদীপ জ্বালিয়ে ঢাকের আওয়াজ শুনতে শুনতে পুরো উঠোনটা আলোয় ভরে যেত।",
          people: ["Ma"],
          occasion: "Durga Puja",
          fuzzy_date: "Autumn 2024",
          transcription_status: "done",
          tags_status: "done",
          segments_status: "done",
          confirmed_at: nowIso,
          confirmed_by: user.id,
        },
        {
          family_id: familyId,
          photo_id: kitchenPhotoId,
          trip_id: sundayTripId,
          speaker_member_id: maMemberId,
          origin: "contributor",
          audio_path: kitchenAudioPath,
          duration_ms: 9576,
          source_lang: "hi-IN",
          is_ai_audio: true,
          is_sample: true,
          transcript_raw:
            "रविवार को सुबह-सुबह नीले डिब्बे से पुरानी सरसों इलिश की रेसिपी निकलती थी, और रसोई में जीरे और सरसों के तेल की खुशबू फैल जाती थी।",
          transcript_clean:
            "रविवार को सुबह-सुबह नीले डिब्बे से पुरानी सरसों इलिश की रेसिपी निकलती थी, और रसोई में जीरे और सरसों के तेल की खुशबू फैल जाती थी।",
          people: ["Ma"],
          occasion: "Sunday Lunch",
          fuzzy_date: "October 2024",
          transcription_status: "done",
          tags_status: "done",
          segments_status: "done",
          confirmed_at: nowIso,
          confirmed_by: user.id,
        },
      ])
      .select("id, audio_path");

    if (sErr || !stories || stories.length < 5) {
      throw new HttpError(500, "SANDBOX_STORIES_FAILED", sErr?.message ?? "Stories seed failed.");
    }

    const daduStoryId = stories.find((s) => s.audio_path.includes("dadu-puri"))!.id;
    const maPuriStoryId = stories.find((s) => s.audio_path.includes("ma-puri"))!.id;
    const riyaPuriStoryId = stories.find((s) => s.audio_path.includes("riya-puri"))!.id;
    const pujaStoryId = stories.find((s) => s.audio_path.includes("puja-courtyard"))!.id;
    const kitchenStoryId = stories.find((s) => s.audio_path.includes("kitchen-story"))!.id;

    // Seed timestamped audio segments (demonstrating jump-in "railway station" recall!)
    await admin.from("audio_segments").insert([
      {
        family_id: familyId,
        story_id: daduStoryId,
        start_ms: 0,
        end_ms: 5600,
        text_snippet:
          "We boarded the Howrah express just after sunset with two steel tiffin boxes.",
        summary_tag: "Boarding Howrah Express",
        keywords: ["train", "howrah", "express", "tiffin", "puri", "sunset"],
        timestamp_source: "estimated",
      },
      {
        family_id: familyId,
        story_id: daduStoryId,
        start_ms: 5600,
        end_ms: 16224,
        text_snippet:
          "Oh, we went to the railway station at Kharagpur around midnight just to drink hot ginger chai in clay cups while fog drifted across platform four.",
        summary_tag: "Railway station midnight chai",
        keywords: ["railway", "station", "kharagpur", "chai", "tea", "clay", "fog", "midnight"],
        timestamp_source: "estimated",
      },
      {
        family_id: familyId,
        story_id: maPuriStoryId,
        start_ms: 0,
        end_ms: 6200,
        text_snippet:
          "Baba always swore the tea tasted sweeter near the railway station bookstall.",
        summary_tag: "Bookstall tea at railway station",
        keywords: ["railway", "station", "bookstall", "baba", "tea", "puri"],
        timestamp_source: "estimated",
      },
      {
        family_id: familyId,
        story_id: maPuriStoryId,
        start_ms: 6200,
        end_ms: 13008,
        text_snippet:
          "I remember we nearly dropped the muri packet when the whistle blew early and everyone burst out laughing.",
        summary_tag: "Laughing over spilled muri",
        keywords: ["muri", "whistle", "laughing", "train", "puffed rice"],
        timestamp_source: "estimated",
      },
      {
        family_id: familyId,
        story_id: riyaPuriStoryId,
        start_ms: 0,
        end_ms: 11376,
        text_snippet:
          "From the window seat I watched platform four glow orange in the fog. Dadu handed me half his clay cup of ginger chai.",
        summary_tag: "Window seat fog & Dadu's chai",
        keywords: ["riya", "window", "fog", "dadu", "clay", "chai", "kharagpur", "howrah"],
        timestamp_source: "estimated",
      },
      {
        family_id: familyId,
        story_id: pujaStoryId,
        start_ms: 0,
        end_ms: 6216,
        text_snippet:
          "সন্ধ্যাবেলা প্রদীপ জ্বালিয়ে ঢাকের আওয়াজ শুনতে শুনতে পুরো উঠোনটা আলোয় ভরে যেত।",
        summary_tag: "Evening brass lamps & dhaak",
        keywords: ["durga", "puja", "pradip", "lamps", "dhaak", "courtyard", "সন্ধ্যাবেলা", "প্রদীপ"],
        timestamp_source: "estimated",
      },
      {
        family_id: familyId,
        story_id: kitchenStoryId,
        start_ms: 0,
        end_ms: 9576,
        text_snippet:
          "रविवार को सुबह-सुबह नीले डिब्बे से पुरानी सरसों इलिश की रेसिपी निकलती थी।",
        summary_tag: "Blue tin hilsa recipe",
        keywords: ["recipe", "hilsa", "ilish", "mustard", "kitchen", "sunday", "रेसिपी", "रविवार"],
        timestamp_source: "estimated",
      },
    ]);

    await admin.from("combined_story_summaries").insert({
      family_id: familyId,
      photo_id: puriPhotoId,
      combined_text:
        "Dadu remembers boarding the Howrah Express after sunset with steel tiffin boxes and stopping at Kharagpur railway station at midnight for ginger chai in clay cups. Ma smiles at the same photo — recalling Baba swore the tea tasted sweeter near the bookstall and everyone laughing when the whistle nearly spilled the muri packet. Riya adds her window-seat memory of platform four glowing orange in the fog while Dadu shared half his cup with her.",
      source_story_ids: [daduStoryId, maPuriStoryId, riyaPuriStoryId],
    });

    // Seed 1 open demo question
    await admin.from("questions").insert({
      family_id: familyId,
      asker_member_id: adminMemberId,
      target_member_id: maMemberId,
      question_text:
        "Ma, which mustard oil ratio did Dadu insist on inside the blue tin recipe notebook?",
      status: "open",
    });

    // Seed human-confirmed photo tags
    await admin.from("photo_face_tags").insert([
      {
        family_id: familyId,
        photo_id: puriPhotoId,
        member_id: daduMemberId,
        bbox_json: { x: 0.28, y: 0.22, w: 0.16, h: 0.26 },
        confirmed_by: user.id,
        confirmed_at: nowIso,
      },
      {
        family_id: familyId,
        photo_id: puriPhotoId,
        member_id: maMemberId,
        bbox_json: { x: 0.52, y: 0.25, w: 0.15, h: 0.24 },
        confirmed_by: user.id,
        confirmed_at: nowIso,
      },
    ]);

    // Seed gentle remembrance + call topic nudges (no guilt-tripping; no call prompt for deceased!)
    await Promise.all([
      admin.from("nudges_log").insert([
        {
          family_id: familyId,
          recipient_member_id: adminMemberId,
          nudge_type: "remembrance",
          ref_entity_id: daduMemberId,
          title: "In loving memory: Dadu's birthday is in 3 days",
          body: "Listen to his Puri trip midnight chai story — he loved Darjeeling first-flush tea and Sunday Rabindra Sangeet.",
        },
        {
          family_id: familyId,
          recipient_member_id: adminMemberId,
          nudge_type: "topic_to_call",
          ref_entity_id: maMemberId,
          title: "A warm topic to call Ma about",
          body: "Ask Ma about the blue recipe tin and the hilsa mustard note from her Sunday kitchen memory.",
        },
      ]),
      admin.from("notifications").insert([
        {
          family_id: familyId,
          target_role: "contributor",
          kind: "query_raised",
          title: "1 family question is waiting for an answer",
          body: "Ma's blue tin mustard oil recipe question is open — reply or share a 48-hour voice link.",
          action_url: "/dashboard?tab=queries",
        },
        {
          family_id: familyId,
          target_role: null,
          kind: "remembrance",
          title: "In loving memory: Dadu's birthday in 3 days",
          body: "Tap to hear the Puri Winter Trip story (AI sample narration in demo mode).",
          action_url: "/listen",
        },
        {
          family_id: familyId,
          target_role: null,
          kind: "support_info",
          title: "Need help? Call Ma (Ananya)",
          body: "Family support helpline: +919800000001 (tap to call anytime).",
          action_url: "tel:+919800000001",
        },
      ]),
    ]);

    return NextResponse.json(
      {
        family_id: familyId,
        slug,
        expires_at: expiresAt,
        is_sandbox: true,
        seeded: {
          trips: 3,
          photos: 3,
          stories: 5,
          deceased_profiles: 1,
          open_questions: 1,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return jsonError(err);
  }
}
