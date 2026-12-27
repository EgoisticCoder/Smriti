import "server-only";
import { z } from "zod";
import { buildEstimatedSegments } from "./chunk";
import { extractJsonObject, getSarvamConfig, requireSarvamKey } from "./config";

const TagsAndSegmentsSchema = z.object({
  people: z.array(z.string()).max(20).default([]),
  occasion: z.string().nullable().default(null),
  fuzzy_date: z.string().nullable().default(null),
  segments: z
    .array(
      z.object({
        text_snippet: z.string().min(1),
        summary_tag: z.string().min(1).max(120),
        keywords: z.array(z.string()).max(12).default([]),
      })
    )
    .max(10)
    .default([]),
});

export type TagsAndSegmentsResult = z.infer<typeof TagsAndSegmentsSchema>;

const AskDecisionSchema = z.object({
  found: z.boolean(),
  one_line_answer: z.string().nullable().default(null),
  story_ids: z.array(z.string()).max(6).default([]),
  best_segment_id: z.string().nullable().default(null),
  topic_to_call: z.string().nullable().default(null),
});

export type AskDecision = z.infer<typeof AskDecisionSchema>;

const TripTitleSchema = z.object({
  title: z.string().min(2).max(80),
  summary: z.string().max(400).nullable().default(null),
});

const CombinedStorySchema = z.object({
  combined_text: z.string().min(10).max(2500),
});

const GentleNudgeCopySchema = z.object({
  title: z.string().min(2).max(140),
  body: z.string().min(5).max(600),
});

const FollowUpQuestionSchema = z.object({
  question: z.string().min(5).max(240),
});

async function callSarvam105B(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 900,
  temperature = 0.2,
  modelOverride?: string
): Promise<string> {
  const { apiKey, baseUrl } = requireSarvamKey();
  const cfg = getSarvamConfig();
  const model = modelOverride?.trim() || cfg.llmModel;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const res = await fetch(`${baseUrl}/v2/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify({
        model,
        // Generous headroom so reasoning/thinking tokens cannot silently truncate JSON
        max_tokens: Math.max(maxTokens, 1536),
        temperature,
        reasoning_effort: "none",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error(`[smriti:llm-http-error] model=${model} status=${res.status}`, detail.slice(0, 240));
      throw new Error(`Sarvam LLM failed (HTTP ${res.status}): ${detail.slice(0, 240)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ finish_reason?: string; message?: { content?: string } }>;
    };

    const choice = data.choices?.[0];
    const content = choice?.message?.content?.trim();
    if (!content) {
      console.error(
        `[smriti:llm-empty] model=${model} finish_reason=${choice?.finish_reason ?? "unknown"}`
      );
      throw new Error("Sarvam LLM returned an empty completion.");
    }
    return content;
  } finally {
    clearTimeout(timeout);
  }
}

export async function extractTagsAndSegments(params: {
  transcript: string;
  durationMs: number;
  photoCaption?: string | null;
}): Promise<{
  people: string[];
  occasion: string | null;
  fuzzy_date: string | null;
  segments: Array<{
    start_ms: number;
    end_ms: number;
    text_snippet: string;
    summary_tag: string;
    keywords: string[];
    timestamp_source: "estimated";
  }>;
}> {
  const sys = `You extract structured oral-history metadata from a short family voice story.
Return ONLY strict JSON matching:
{
  "people": ["names or kinship titles explicitly mentioned"],
  "occasion": "short occasion or trip name or null",
  "fuzzy_date": "year/season/festival if mentioned, else null",
  "segments": [
    {
      "text_snippet": "exact slice of the transcript in original language",
      "summary_tag": "2-5 word English searchable moment label (e.g. Railway station tea)",
      "keywords": ["lowercase", "bilingual", "keywords"]
    }
  ]
}
Never invent names, dates, or events not spoken in the transcript.`;

  const user = JSON.stringify({
    transcript: params.transcript.slice(0, 4000),
    photo_caption: params.photoCaption ?? null,
    duration_ms: params.durationMs,
  });

  const raw = await callSarvam105B(sys, user, 700, 0.1);
  let extracted: string;
  try {
    extracted = extractJsonObject(raw);
  } catch (e) {
    console.error("[smriti:llm-json-extract-failed] extractTagsAndSegments", raw.slice(0, 280));
    throw e;
  }
  const parsed = TagsAndSegmentsSchema.safeParse(JSON.parse(extracted));

  if (!parsed.success) {
    console.error("[smriti:llm-zod-failed] extractTagsAndSegments", parsed.error.issues);
    throw new Error(`Invalid tag/segment JSON from LLM: ${parsed.error.message}`);
  }

  const estSegments = buildEstimatedSegments(
    params.transcript,
    params.durationMs,
    parsed.data.segments
  );

  return {
    people: parsed.data.people.map((p) => p.trim()).filter(Boolean),
    occasion: parsed.data.occasion?.trim() || null,
    fuzzy_date: parsed.data.fuzzy_date?.trim() || null,
    segments: estSegments,
  };
}

export async function answerFamilyQuestion(params: {
  question: string;
  targetLang: string;
  stories: Array<{
    story_id: string;
    speaker_name: string;
    is_deceased: boolean;
    source_lang: string;
    transcript: string;
    occasion: string | null;
    fuzzy_date: string | null;
    caption: string | null;
    segments: Array<{
      segment_id: string;
      summary_tag: string;
      keywords: string[];
      text_snippet: string;
    }>;
  }>;
}): Promise<AskDecision> {
  const sys = `You are Smriti, a truthful, grounded family memory guide.
You may ONLY cite facts explicitly present in the provided confirmed stories JSON.
NEVER invent stories, people, places, or dates. If no story genuinely answers the question, set found=false, one_line_answer=null, story_ids=[], best_segment_id=null.
CRITICAL — CONCISE RECALL ONLY:
- Do NOT retell the whole recording.
- Scrap out and return ONLY the exact single fact or short sentence that directly answers the user's question (max 22 words).
- Pick the single narrowest matching best_segment_id so audio jumps directly to that moment.
- NEVER suggest calling a family member whose is_deceased=true.
Return ONLY strict JSON matching:
{
  "found": boolean,
  "one_line_answer": "Direct, short 1-sentence answer (max 22 words) answering only what was asked, or null",
  "story_ids": ["exact UUIDs from input"],
  "best_segment_id": "exact segment_id UUID of the narrowest matching moment, else null",
  "topic_to_call": "Short gentle conversation starter citing a confirmed detail for living speakers, or null"
}`;

  const user = JSON.stringify({
    question: params.question.slice(0, 800),
    listener_preferred_lang: params.targetLang,
    confirmed_stories: params.stories.slice(0, 40),
  });

  const raw = await callSarvam105B(sys, user, 600, 0.1);
  let extracted: string;
  try {
    extracted = extractJsonObject(raw);
  } catch (e) {
    console.error("[smriti:llm-json-extract-failed] answerFamilyQuestion", raw.slice(0, 280));
    throw e;
  }
  const parsed = AskDecisionSchema.safeParse(JSON.parse(extracted));
  if (!parsed.success) {
    console.error("[smriti:llm-zod-failed] answerFamilyQuestion", parsed.error.issues);
    throw new Error(`Invalid Q&A JSON from LLM: ${parsed.error.message}`);
  }
  return parsed.data;
}

export async function generateFollowUpQuestion(params: {
  transcript: string;
  photoCaption?: string | null;
  lang: string;
  speakerName?: string | null;
}): Promise<string> {
  const sys = `You are a gentle family historian helping someone keep a memory alive.
Given a short family voice story (and optional neutral scene caption), write EXACTLY ONE short, warm, specific follow-up question in the SAME language code requested (${params.lang}).
RULES:
- Ask about a real detail already hinted at in the story (e.g., "Who bought the clay-cup chai at the station?").
- NEVER invent names, places, dates, or events not present in the transcript or caption.
- Keep it under 18 words and easy for an elder to answer in 15 seconds.
Return ONLY strict JSON: {"question": string}.`;

  const user = JSON.stringify({
    story_language: params.lang,
    speaker: params.speakerName ?? null,
    transcript: params.transcript.slice(0, 2500),
    photo_caption: params.photoCaption ?? null,
  });

  const fastModel = process.env.SARVAM_CONVERSATIONS_MODEL?.trim() || undefined;
  let raw: string;
  try {
    raw = await callSarvam105B(sys, user, 300, 0.25, fastModel);
  } catch (err) {
    // Clean fallback to primary sarvam-105b if optional conversations alias is unavailable
    if (fastModel) {
      console.warn("[smriti:follow-up-fallback]", err);
      raw = await callSarvam105B(sys, user, 300, 0.25);
    } else {
      throw err;
    }
  }

  let extracted: string;
  try {
    extracted = extractJsonObject(raw);
  } catch (e) {
    console.error("[smriti:llm-json-extract-failed] generateFollowUpQuestion", raw.slice(0, 280));
    throw e;
  }
  const parsed = FollowUpQuestionSchema.safeParse(JSON.parse(extracted));
  if (!parsed.success) {
    console.error("[smriti:llm-zod-failed] generateFollowUpQuestion", parsed.error.issues);
    throw new Error(`Invalid follow-up JSON from LLM: ${parsed.error.message}`);
  }
  return parsed.data.question.trim();
}

export async function suggestTripTitle(params: {
  coarseLocation: string | null;
  startDate: string | null;
  endDate: string | null;
  captions: string[];
  occasions: string[];
}): Promise<{ title: string; summary: string | null }> {
  const sys = `Suggest a warm, concise family album title (2-4 words, e.g. "Puri Trip" or "Durga Puja 2023") and a 1-sentence summary strictly from the provided location, dates, occasions, and neutral captions. Never invent people or locations. Return ONLY JSON: {"title": string, "summary": string | null}.`;

  const raw = await callSarvam105B(sys, JSON.stringify(params), 220, 0.3);
  const parsed = TripTitleSchema.safeParse(JSON.parse(extractJsonObject(raw)));
  if (!parsed.success) {
    throw new Error(`Invalid trip title JSON from LLM: ${parsed.error.message}`);
  }
  return parsed.data;
}

export async function synthesizeCombinedStory(params: {
  contextTitle: string;
  entries: Array<{ speaker_name: string; transcript: string }>;
}): Promise<string> {
  const sys = `Weave the provided independent family voice transcripts into ONE cohesive, warm narrative paragraph.
CRITICAL: Explicitly credit every speaker by name (e.g., "Dadu remembers…, while Ma adds…"). Preserve small differences respectfully — never declare anyone "wrong". Never add details not present in the transcripts.
Return ONLY JSON: {"combined_text": string}.`;

  const raw = await callSarvam105B(sys, JSON.stringify(params), 650, 0.25);
  const parsed = CombinedStorySchema.safeParse(JSON.parse(extractJsonObject(raw)));
  if (!parsed.success) {
    throw new Error(`Invalid combined story JSON from LLM: ${parsed.error.message}`);
  }
  return parsed.data.combined_text;
}

export async function draftGentleNudgeCopy(params: {
  type: "resurface" | "birthday" | "remembrance" | "topic_to_call";
  memberName: string;
  isDeceased: boolean;
  favoriteNotes: string | null;
  memorySnippet: string | null;
}): Promise<{ title: string; body: string }> {
  const sys = `Write a warm, respectful 1-sentence family memory prompt.
RULES:
- Zero guilt-tripping (NEVER say "you didn't call", "you missed", "you haven't visited").
- Celebrate the memory instead.
- If isDeceased=true, write gentle remembrance copy (listening to a story) and NEVER suggest calling them.
- Cite ONLY facts present in favoriteNotes or memorySnippet. Do not invent generic gift ideas.
Return ONLY JSON: {"title": string, "body": string}.`;

  const raw = await callSarvam105B(sys, JSON.stringify(params), 220, 0.3);
  const parsed = GentleNudgeCopySchema.safeParse(JSON.parse(extractJsonObject(raw)));
  if (!parsed.success) {
    throw new Error(`Invalid nudge JSON from LLM: ${parsed.error.message}`);
  }
  return parsed.data;
}
