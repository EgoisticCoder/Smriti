import { z } from "zod";
import { NextResponse } from "next/server";
import {
  enforceQuota,
  getVerifiedUser,
  HttpError,
  jsonError,
  maskMemberContact,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { getLanguageConfig, isSameLanguage, normalizeLangCode } from "@/lib/languages";
import { resolveReplyLanguage } from "@/lib/sarvam/detectScript";
import { dictateAudio, DICTATE_MAX_BYTES } from "@/lib/sarvam/dictate";
import { answerFamilyQuestion } from "@/lib/sarvam/llm";
import { verifyAnswerWithPrism } from "@/lib/sarvam/prism";
import { translateWithMayura } from "@/lib/sarvam/translate";
import { synthesizeAndCacheTts } from "@/lib/sarvam/tts";
import { createSignedReadUrlsBatch, resolvePhotoUrl } from "@/lib/storage/media";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  ALL_LANG_CODES,
  type AskMatch,
  type AudioSegmentRow,
  type FamilyMemberRow,
  type PhotoRow,
  type PhotoStoryRow,
} from "@/lib/types";

export const runtime = "nodejs";

const JsonAskSchema = z.object({
  family_id: z.string().uuid(),
  query_text: z.string().trim().min(1).max(800),
  target_lang: z.enum(ALL_LANG_CODES).default("en-IN"),
});

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const contentType = request.headers.get("content-type") ?? "";

    let familyId = "";
    let queryText = "";
    let detectedLang = "en-IN";
    let targetLang = "en-IN";
    let isAudioInput = false;

    if (contentType.includes("multipart/form-data")) {
      isAudioInput = true;
      const form = await request.formData();
      const famRaw = form.get("family_id");
      const langRaw = form.get("target_lang");
      const audioFile = form.get("audio");

      if (typeof famRaw !== "string" || !famRaw) {
        throw new HttpError(400, "MISSING_FAMILY_ID", "family_id is required.");
      }
      familyId = famRaw;
      targetLang = normalizeLangCode(typeof langRaw === "string" ? langRaw : "en-IN");

      const viewer = await requireFamilyRole(user.id, familyId, [
        "admin",
        "contributor",
        "listener",
      ]);
      await enforceQuota(`family:${viewer.family_id}`, "ask_query", 80);

      if (!(audioFile instanceof File)) {
        throw new HttpError(400, "MISSING_AUDIO", "Please record a short voice question.");
      }
      if (audioFile.size > DICTATE_MAX_BYTES) {
        throw new HttpError(413, "AUDIO_TOO_LARGE", "Voice question exceeds 10 MB limit.");
      }

      const audioBytes = new Uint8Array(await audioFile.arrayBuffer());
      const dictated = await dictateAudio({
        audioBytes,
        mimeType: audioFile.type || "audio/webm",
        languageCode: "auto",
        contextHint: "Short spoken question asking about a family memory, trip, person, or story.",
      });

      queryText = (dictated.text || dictated.transcriptRaw).trim();
      detectedLang = normalizeLangCode(dictated.detectedLang);

      if (!queryText) {
        throw new HttpError(
          422,
          "EMPTY_TRANSCRIPT",
          "Could not hear a question in that recording. Please try speaking once more."
        );
      }
    } else {
      const body = await request.json().catch(() => null);
      const parsed = JsonAskSchema.safeParse(body);
      if (!parsed.success) {
        throw new HttpError(
          400,
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message ?? "Provide family_id and query_text."
        );
      }
      familyId = parsed.data.family_id;
      queryText = parsed.data.query_text;
      targetLang = parsed.data.target_lang;
      detectedLang = targetLang;

      await requireFamilyRole(user.id, familyId, ["admin", "contributor", "listener"]);
      await enforceQuota(`family:${familyId}`, "ask_query", 80);
    }

    const viewer = await requireFamilyRole(user.id, familyId, [
      "admin",
      "contributor",
      "listener",
    ]);

    const admin = createSupabaseAdminClient();
    const [storiesRes, segmentsRes, photosRes, membersRes] = await Promise.all([
      admin
        .from("photo_stories")
        .select("*")
        .eq("family_id", familyId)
        .not("confirmed_at", "is", null)
        .is("trashed_at", null)
        .order("created_at", { ascending: false })
        .limit(80),
      admin
        .from("audio_segments")
        .select("*")
        .eq("family_id", familyId)
        .order("start_ms", { ascending: true }),
      admin
        .from("photos")
        .select("*")
        .eq("family_id", familyId)
        .not("confirmed_at", "is", null)
        .is("trashed_at", null),
      admin.from("family_members").select("*").eq("family_id", familyId),
    ]);

    const stories = (storiesRes.data ?? []) as PhotoStoryRow[];
    const segments = (segmentsRes.data ?? []) as AudioSegmentRow[];
    const photos = (photosRes.data ?? []) as PhotoRow[];
    const rawMembers = (membersRes.data ?? []) as FamilyMemberRow[];

    const memberMap = new Map(
      rawMembers.map((m) => [m.id, maskMemberContact(m, viewer.role, user.id)])
    );
    const photoMap = new Map(photos.map((p) => [p.id, p]));
    const segmentsByStory = new Map<string, AudioSegmentRow[]>();
    const segmentById = new Map<string, AudioSegmentRow>();
    for (const seg of segments) {
      segmentById.set(seg.id, seg);
      const list = segmentsByStory.get(seg.story_id) ?? [];
      list.push(seg);
      segmentsByStory.set(seg.story_id, list);
    }

    // Reply & synthesize TTS in the language the user ACTUALLY spoke (or typed in Indic script),
    // e.g. speaking Hindi while the UI is set to English responds and speaks in Hindi!
    const effectiveReplyLang = resolveReplyLanguage({
      uiLang: normalizeLangCode(targetLang),
      queryText,
      isAudio: isAudioInput,
      dictatedLang: detectedLang,
    });
    const langCfg = getLanguageConfig(effectiveReplyLang);

    if (stories.length === 0) {
      return NextResponse.json({
        found: false,
        query_text: queryText,
        detected_lang: detectedLang,
        one_line_answer: langCfg.ui.noMatch,
        one_line_audio_url: null,
        topic_to_call: null,
        prism_checked: false,
        prism_score: null,
        matches: [],
      });
    }

    const storyById = new Map(stories.map((s) => [s.id, s]));

    const llmInput = stories.map((s) => {
      const sp = s.speaker_member_id ? memberMap.get(s.speaker_member_id) : undefined;
      const ph = s.photo_id ? photoMap.get(s.photo_id) : undefined;
      const segs = segmentsByStory.get(s.id) ?? [];
      return {
        story_id: s.id,
        speaker_name: sp?.display_name ?? "Family Member",
        is_deceased: sp?.is_deceased ?? false,
        source_lang: s.source_lang,
        transcript: (s.transcript_clean || s.transcript_raw || "").trim(),
        occasion: s.occasion ?? ph?.occasion ?? null,
        fuzzy_date: s.fuzzy_date ?? ph?.fuzzy_date ?? null,
        caption: ph?.scene_caption ?? null,
        segments: segs.map((seg) => ({
          segment_id: seg.id,
          summary_tag: seg.summary_tag,
          keywords: seg.keywords,
          text_snippet: seg.text_snippet,
        })),
      };
    });

    const decision = await answerFamilyQuestion({
      question: queryText,
      targetLang: effectiveReplyLang,
      stories: llmInput,
    });

    // STRICT server-side validation: reject any hallucinated UUIDs not present in DB rows!
    const validStoryIds = Array.from(
      new Set(decision.story_ids.filter((id) => storyById.has(id)))
    );

    if (!decision.found || validStoryIds.length === 0) {
      return NextResponse.json({
        found: false,
        query_text: queryText,
        detected_lang: detectedLang,
        one_line_answer: langCfg.ui.noMatch,
        one_line_audio_url: null,
        topic_to_call: null,
        prism_checked: false,
        prism_score: null,
        matches: [],
      });
    }

    // Optional Sarvam Prism grounding gate (3.5s hard timeout fallback)
    // Include verified DB speaker names, occasion & fuzzy date so Prism does not flag attributed names as ungrounded.
    const citedTranscripts = validStoryIds
      .map((sid) => {
        const s = storyById.get(sid)!;
        const member = s.speaker_member_id ? memberMap.get(s.speaker_member_id) : undefined;
        const ph = s.photo_id ? photoMap.get(s.photo_id) : undefined;
        const text = (s.transcript_clean || s.transcript_raw || "").trim();
        if (!text) return "";
        const meta = [s.occasion ?? ph?.occasion, s.fuzzy_date ?? ph?.fuzzy_date]
          .filter(Boolean)
          .join(", ");
        return `${member?.display_name ?? "Family Member"}${meta ? ` (${meta})` : ""}: ${text}`;
      })
      .filter(Boolean);

    const draftOneLine = decision.one_line_answer?.trim() || "";
    const prism = await verifyAnswerWithPrism({
      question: queryText,
      draftAnswer: draftOneLine,
      citedTranscripts,
    });

    if (prism.checked && !prism.passed) {
      return NextResponse.json({
        found: false,
        query_text: queryText,
        detected_lang: detectedLang,
        one_line_answer: langCfg.ui.noMatch,
        one_line_audio_url: null,
        topic_to_call: null,
        prism_checked: true,
        prism_score: prism.score,
        matches: [],
      });
    }

    // Validate best_segment_id strictly against DB & selected valid stories
    const candidateBestSeg = decision.best_segment_id
      ? segmentById.get(decision.best_segment_id)
      : undefined;
    const verifiedBestSeg =
      candidateBestSeg && validStoryIds.includes(candidateBestSeg.story_id)
        ? candidateBestSeg
        : undefined;

    // Sign photo & original audio paths
    const pathsToSign: Array<string | null> = [];
    for (const sid of validStoryIds) {
      const s = storyById.get(sid)!;
      pathsToSign.push(s.audio_path);
      if (s.photo_id) {
        const ph = photoMap.get(s.photo_id);
        if (ph) pathsToSign.push(ph.storage_path);
      }
    }
    const signedMap = await createSignedReadUrlsBatch(pathsToSign, 1800);

    // Prepare localized one-line cue + cached Bulbul MP3 in the spoken/effective reply language
    let localizedCue = draftOneLine;
    if (draftOneLine && !isSameLanguage("en-IN", effectiveReplyLang)) {
      try {
        localizedCue = await translateWithMayura({
          text: draftOneLine,
          sourceLang: "en-IN",
          targetLang: effectiveReplyLang,
        });
      } catch (err) {
        console.warn("[smriti:ask-translate-cue-warn]", err);
      }
    }

    let oneLineAudioUrl: string | null = null;
    if (localizedCue) {
      try {
        const cueTts = await synthesizeAndCacheTts({
          familyId,
          text: localizedCue,
          lang: effectiveReplyLang,
          storyIds: validStoryIds,
        });
        oneLineAudioUrl = cueTts.signedUrl;
      } catch (err) {
        console.warn("[smriti:ask-tts-cue-warn]", err);
      }
    }

    // Build grounded matches — speaker metadata strictly derived from DB via maskMemberContact!
    const matches: AskMatch[] = [];
    let allowCallTopic = false;

    for (const sid of validStoryIds) {
      const s = storyById.get(sid)!;
      const ph = s.photo_id ? photoMap.get(s.photo_id) : undefined;
      const member = s.speaker_member_id ? memberMap.get(s.speaker_member_id) : undefined;
      const storySegs = segmentsByStory.get(sid) ?? [];

      // Choose matched segment: verified LLM segment, else simple keyword overlap fallback
      let seg =
        verifiedBestSeg && verifiedBestSeg.story_id === sid ? verifiedBestSeg : undefined;
      if (!seg && storySegs.length > 0) {
        const qTokens = queryText
          .toLowerCase()
          .replace(/[^\p{L}\p{N}\s]/gu, " ")
          .split(/\s+/)
          .filter((t) => t.length >= 3);
        let bestScore = 0;
        for (const candidate of storySegs) {
          const haystack = `${candidate.summary_tag} ${candidate.keywords.join(" ")} ${candidate.text_snippet}`.toLowerCase();
          const score = qTokens.reduce((acc, tok) => acc + (haystack.includes(tok) ? 1 : 0), 0);
          if (score > bestScore) {
            bestScore = score;
            seg = candidate;
          }
        }
        if (!seg) seg = storySegs[0];
      }

      const transcript = (s.transcript_clean || s.transcript_raw || "").trim();
      const matchedSnippet = (seg?.text_snippet || draftOneLine || transcript).trim();
      const sameLang = isSameLanguage(s.source_lang, effectiveReplyLang);
      const isSample = Boolean(s.is_sample || s.is_ai_audio);
      let translatedAudioUrl: string | null = null;
      let audioMode: "original" | "translated" | "sample" = isSample
        ? "sample"
        : "original";
      let voiceLabel: "Original voice" | "Sample voice" | "Translated voice" = isSample
        ? "Sample voice"
        : "Original voice";

      // When translating to another language, speak ONLY the concise relevant snippet!
      if (!sameLang && matchedSnippet) {
        try {
          const translated = await translateWithMayura({
            text: matchedSnippet,
            sourceLang: s.source_lang,
            targetLang: effectiveReplyLang,
          });
          const tts = await synthesizeAndCacheTts({
            familyId,
            text: translated,
            lang: effectiveReplyLang,
            storyIds: [s.id],
          });
          translatedAudioUrl = tts.signedUrl;
          audioMode = "translated";
          voiceLabel = "Translated voice";
        } catch (err) {
          console.warn("[smriti:ask-translate-story-warn]", s.id, err);
          audioMode = isSample ? "sample" : "original";
          voiceLabel = isSample ? "Sample voice" : "Original voice";
        }
      }

      const photoStoryCount = s.photo_id
        ? stories.filter((other) => other.photo_id === s.photo_id).length
        : 0;

      const isDeceased = member?.is_deceased ?? false;
      const canCall = !isDeceased && Boolean(member?.can_call);
      if (canCall) allowCallTopic = true;

      matches.push({
        story_id: s.id,
        photo_id: s.photo_id,
        photo_url: ph ? resolvePhotoUrl(ph.storage_path, signedMap.get(ph.storage_path) ?? null) : null,
        original_audio_url: signedMap.get(s.audio_path) ?? null,
        translated_audio_url: translatedAudioUrl,
        transcript: transcript || null,
        matched_snippet: matchedSnippet || null,
        source_lang: s.source_lang,
        start_ms: seg?.start_ms ?? 0,
        end_ms: seg?.end_ms ?? (s.duration_ms ?? 15_000),
        matched_tag: seg?.summary_tag ?? null,
        timestamp_source: seg?.timestamp_source ?? "estimated",
        speaker_name: member?.display_name ?? "Family Member",
        speaker_member_id: member?.id ?? null,
        is_deceased: isDeceased,
        is_ai_audio: isSample,
        is_sample: isSample,
        can_call: canCall,
        phone_number_if_allowed: canCall ? member?.phone_number ?? null : null,
        audio_mode: audioMode,
        voice_label: voiceLabel,
        caption: ph?.scene_caption ?? null,
        photo_story_count: photoStoryCount,
      });
    }

    return NextResponse.json({
      found: true,
      query_text: queryText,
      detected_lang: detectedLang,
      reply_lang: effectiveReplyLang,
      one_line_answer: localizedCue || null,
      one_line_audio_url: oneLineAudioUrl,
      // Suppress call topic suggestions when all cited speakers are deceased or uncallable!
      topic_to_call: allowCallTopic ? decision.topic_to_call ?? null : null,
      prism_checked: prism.checked,
      prism_score: prism.score,
      matches,
    });
  } catch (err) {
    return jsonError(err);
  }
}
