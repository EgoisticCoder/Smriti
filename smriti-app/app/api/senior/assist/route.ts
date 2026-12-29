import { z } from "zod";
import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  maskMemberContact,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { extractJsonObject, getSarvamConfig, getTtsSpeakerForLang, requireSarvamKey } from "@/lib/sarvam/config";
import { resolveReplyLanguage } from "@/lib/sarvam/detectScript";
import { dictateAudio, DICTATE_MAX_BYTES } from "@/lib/sarvam/dictate";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ALL_LANG_CODES, type FamilyMemberRow, type StarterLang } from "@/lib/types";

export const runtime = "nodejs";

const JsonAssistSchema = z.object({
  family_id: z.string().uuid(),
  query_text: z.string().trim().min(1).max(600),
  target_lang: z.enum(ALL_LANG_CODES).default("en-IN"),
});

const IntentSchema = z.object({
  intent: z.enum([
    "memory_search",
    "switch_lang",
    "family_info",
    "small_talk",
    "helpline",
    "open_questions",
    "navigate",
  ]),
  target_lang: z.enum(ALL_LANG_CODES).nullable().default(null),
  navigate_to: z.enum(["/dashboard", "/calendar", "/trips", "/people", "/add", "/listen", "/"]).nullable().default(null),
  spoken_reply: z.string().min(1).max(340),
  needs_followup_mic: z.boolean().default(false),
});

async function synthVoice(text: string, lang: StarterLang): Promise<string | null> {
  try {
    const { apiKey, baseUrl } = requireSarvamKey();
    const { model, speaker } = getTtsSpeakerForLang(lang);
    const res = await fetch(`${baseUrl}/text-to-speech`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "api-subscription-key": apiKey },
      body: JSON.stringify({
        text: text.slice(0, 320),
        target_language_code: lang,
        model,
        speaker,
        pace: 1,
        speech_sample_rate: 24000,
        output_audio_codec: "mp3",
      }),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { audios?: string[] };
    return (j.audios ?? []).join("") || null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const ct = request.headers.get("content-type") ?? "";
    let familyId = "";
    let queryText = "";
    let targetLang: StarterLang = "en-IN";
    let isAudio = false;
    let dictatedLang: string | null = null;

    if (ct.includes("multipart/form-data")) {
      isAudio = true;
      const form = await request.formData();
      const fid = form.get("family_id");
      const langRaw = form.get("target_lang");
      const audio = form.get("audio");
      if (typeof fid !== "string" || !fid) throw new HttpError(400, "MISSING_FAMILY", "Open a family first.");
      familyId = fid;
      if (typeof langRaw === "string" && (ALL_LANG_CODES as readonly string[]).includes(langRaw)) {
        targetLang = langRaw as StarterLang;
      }
      await requireFamilyRole(user.id, familyId, ["admin", "contributor", "listener"]);
      if (!(audio instanceof File)) throw new HttpError(400, "MISSING_AUDIO", "Please record a short voice message.");
      if (audio.size > DICTATE_MAX_BYTES) throw new HttpError(413, "AUDIO_TOO_LARGE", "Audio is too large.");
      const bytes = new Uint8Array(await audio.arrayBuffer());
      const dictated = await dictateAudio({
        audioBytes: bytes,
        mimeType: audio.type || "audio/webm",
        languageCode: "auto",
        contextHint: "Senior Mode voice command: ask about memories, family members, birthdays, helpline, change language, or greeting.",
      });
      queryText = (dictated.text || dictated.transcriptRaw).trim();
      dictatedLang = dictated.detectedLang;
      if (!queryText) {
        return NextResponse.json({
          intent: "small_talk",
          query_text: "",
          target_lang: targetLang,
          spoken_reply: "I couldn't hear that clearly. Please tap and try again.",
          audio_base64: await synthVoice("I couldn't hear that clearly. Please tap and try again.", targetLang),
          needs_followup_mic: true,
        });
      }
    } else {
      const body = await request.json().catch(() => null);
      const parsed = JsonAssistSchema.safeParse(body);
      if (!parsed.success) {
        throw new HttpError(400, "VALIDATION_ERROR", "Please say or type what you need.");
      }
      familyId = parsed.data.family_id;
      queryText = parsed.data.query_text;
      targetLang = parsed.data.target_lang;
      await requireFamilyRole(user.id, familyId, ["admin", "contributor", "listener"]);
    }

    const viewer = await requireFamilyRole(user.id, familyId, ["admin", "contributor", "listener"]);
    const admin = createSupabaseAdminClient();
    const [famRes, membersRes, tripsRes, qsRes, storiesRes] = await Promise.all([
      admin.from("families").select("display_name, admin_support_name, admin_support_phone").eq("id", familyId).single(),
      admin.from("family_members").select("*").eq("family_id", familyId),
      admin.from("trips").select("title, start_date, coarse_location").eq("family_id", familyId).limit(10),
      admin.from("questions").select("id, question_text, status").eq("family_id", familyId).eq("status", "open").limit(10),
      admin.from("photo_stories").select("id").eq("family_id", familyId).not("confirmed_at", "is", null).is("trashed_at", null),
    ]);

    const members = ((membersRes.data ?? []) as FamilyMemberRow[]).map((m) =>
      maskMemberContact(m, viewer.role, user.id)
    );
    const contextJson = {
      family_name: famRes.data?.display_name ?? "Family",
      helpline: famRes.data?.admin_support_phone
        ? { name: famRes.data.admin_support_name || "Family Admin", phone: famRes.data.admin_support_phone }
        : null,
      saved_story_count: (storiesRes.data ?? []).length,
      trips: (tripsRes.data ?? []).map((tr) => `${tr.title}${tr.coarse_location ? ` (${tr.coarse_location})` : ""}`),
      open_questions: (qsRes.data ?? []).map((q) => q.question_text || "Spoken question"),
      members: members.map((m) => ({
        name: m.display_name,
        role: m.role,
        in_loving_memory: m.is_deceased,
        birthday: m.dob,
        can_call: !m.is_deceased && m.can_call,
      })),
    };

    // Detect the user's actual spoken/written language so saying Hindi on an English UI replies in Hindi TTS!
    const spokenLang = resolveReplyLanguage({
      uiLang: targetLang,
      queryText,
      isAudio,
      dictatedLang,
    });

    const { apiKey, baseUrl } = requireSarvamKey();
    const cfg = getSarvamConfig();

    const sys = `You are Smriti's calm Senior Mode voice assistant.
Classify the user's spoken input and reply in pure, natural, respectful script matching reply_lang (${spokenLang}).
AVAILABLE LANGUAGE CODES: en-IN (English), bn-IN (Bengali), hi-IN (Hindi), gu-IN (Gujarati), kn-IN (Kannada), ml-IN (Malayalam), mr-IN (Marathi), od-IN (Odia), pa-IN (Punjabi), ta-IN (Tamil), te-IN (Telugu).

INTENT RULES:
1. "switch_lang": User asks to change language (e.g. "switch to Bengali", "हिंदी में बोलो", "বাংলায় বলো", "talk in Tamil"). Set target_lang to the requested code and write spoken_reply in THAT NEW language confirming the switch!
2. "small_talk": Greetings, "how are you", "आप कैसे हैं", "কেমন আছো", "thank you", "who are you", off-topic chit-chat. NEVER search memories for small talk! Answer warmly in ${spokenLang} (e.g., "I'm doing well! What family memory would you like to hear?") and set needs_followup_mic=true.
3. "family_info": User asks who is in the family, birthdays, trips list, how many stories are saved, or about a member. Answer strictly from context_json in ${spokenLang}. NEVER suggest calling someone whose in_loving_memory=true!
4. "helpline": User asks for help, phone number, or to call admin. Read helpline strictly from context_json in ${spokenLang}.
5. "open_questions": User asks if anyone asked a question or pending queries. Read open_questions strictly from context_json in ${spokenLang}.
6. "navigate": User explicitly asks to open Dashboard, Calendar, Trips, People, Add Story, or Home. Set navigate_to.
7. "memory_search": User genuinely asks about a memory, trip event, recipe, photo, chai, train, festival, or story.

Return ONLY strict JSON:
{
  "intent": "memory_search" | "switch_lang" | "family_info" | "small_talk" | "helpline" | "open_questions" | "navigate",
  "target_lang": "xx-IN" | null,
  "navigate_to": "/dashboard" | "/calendar" | "/trips" | "/people" | "/add" | "/listen" | "/" | null,
  "spoken_reply": "Warm concise 1-2 sentence reply in the spoken (or newly switched) language",
  "needs_followup_mic": boolean
}`;

    const llmRes = await fetch(`${baseUrl}/v2/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "api-subscription-key": apiKey },
      body: JSON.stringify({
        model: cfg.llmModel,
        max_tokens: 1024,
        temperature: 0.1,
        reasoning_effort: "none",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: sys },
          { role: "user", content: JSON.stringify({ user_spoke: queryText, current_lang: targetLang, reply_lang: spokenLang, context: contextJson }) },
        ],
      }),
    });

    if (!llmRes.ok) {
      throw new HttpError(502, "ASSISTANT_UNAVAILABLE", "Couldn't reach voice assistant right now.");
    }
    const llmData = (await llmRes.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const raw = llmData.choices?.[0]?.message?.content?.trim() ?? "";
    const parsedIntent = IntentSchema.safeParse(JSON.parse(extractJsonObject(raw)));
    if (!parsedIntent.success) {
      throw new HttpError(502, "ASSISTANT_PARSE_ERROR", "Please try asking one more time.");
    }

    const out = parsedIntent.data;
    const replyLang: StarterLang =
      out.intent === "switch_lang" && out.target_lang ? out.target_lang : spokenLang;

    const audioBase64 =
      out.intent === "memory_search" ? null : await synthVoice(out.spoken_reply, replyLang);

    return NextResponse.json({
      ...out,
      query_text: queryText,
      reply_lang: replyLang,
      audio_base64: audioBase64,
      helpline: famRes.data?.admin_support_phone
        ? { name: famRes.data.admin_support_name || "Family Admin", phone: famRes.data.admin_support_phone }
        : null,
    });
  } catch (err) {
    return jsonError(err);
  }
}
