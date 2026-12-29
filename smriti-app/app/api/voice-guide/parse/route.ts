import { z } from "zod";
import { NextResponse } from "next/server";
import { HttpError, jsonError } from "@/lib/auth/guards";
import { extractJsonObject, getSarvamConfig, requireSarvamKey } from "@/lib/sarvam/config";
import { ALL_LANG_CODES } from "@/lib/types";

export const runtime = "nodejs";

const ParseRequestSchema = z.object({
  transcript: z.string().trim().min(1).max(600),
  step: z
    .enum([
      "choose_intent",
      "create_family_name",
      "confirm_family_name",
      "create_your_name",
      "confirm_your_name",
      "create_phone",
      "confirm_phone",
      "join_your_name",
      "confirm_join_name",
      "join_code",
      "confirm_join",
    ])
    .default("choose_intent"),
  lang: z.enum(ALL_LANG_CODES).default("en-IN"),
  current_fields: z
    .object({
      family_name: z.string().max(80).optional(),
      your_name: z.string().max(80).optional(),
      phone: z.string().max(32).optional(),
      invite_code: z.string().max(40).optional(),
    })
    .optional(),
});

const ParsedVoiceResultSchema = z.object({
  intent: z.enum(["create", "join", "yes", "no", "skip", "provide_value", "update_other_field", "unclear"]),
  family_name: z.string().max(80).nullable().default(null),
  your_name: z.string().max(80).nullable().default(null),
  phone: z.string().max(32).nullable().default(null),
  invite_code: z.string().max(40).nullable().default(null),
  confirmed: z.boolean().default(false),
  spoken_reply: z.string().max(260).nullable().default(null),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsedReq = ParseRequestSchema.safeParse(body);
    if (!parsedReq.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsedReq.error.issues[0]?.message ?? "Invalid voice parse request."
      );
    }

    const { apiKey, baseUrl } = requireSarvamKey();
    const cfg = getSarvamConfig();

    const sys = `You extract clean form values from a user's spoken sentence during Smriti family setup.
CRITICAL RULES:
- Extract ONLY the clean entity value, NEVER the filler phrasing!
  Example 1: "I want my family to be named as Test" -> family_name: "Test" (NOT "I want my family to be named as").
  Example 2: "Please call our album The Sen Family" -> family_name: "The Sen Family".
  Example 3: "My name is Riya" / "আমার নাম রিয়া" / "मेरा नाम रिया है" -> your_name: "Riya" / "রিয়া" / "रिया".
  Example 4: "You can reach me at plus nine one nine eight seven six five four three two one zero" -> phone: "+919876543210".
  Example 5: "No phone" / "skip" / "পরে দেব" / "छोड़ दो" -> intent: "skip", phone: null.
  Example 6: "Yes that's right" / "হ্যাঁ ঠিক আছে" / "हाँ सही है" -> intent: "yes", confirmed: true.
  Example 7: "No, wrong, repeat" / "না ভুল" / "नहीं गलत" -> intent: "no", confirmed: false.
- Understand all 11 Indian languages (English, Bengali, Hindi, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu).
- If the user mentions BOTH family_name and your_name in one breath, fill both!
- CROSS-FIELD CORRECTION RULE (CRITICAL!):
  If current_step is "create_your_name" or "confirm_your_name" (or any other step) and the user asks to change a DIFFERENT field (e.g. "change the phone number to 9876543210", "actually make my family name Sharma", "update number to..."), set intent: "update_other_field", populate ONLY the field they asked to change (phone / family_name / invite_code), leave the CURRENT step's field null, and write spoken_reply confirming the change while politely re-asking the current step!
- Example 8: On create_your_name, "change my number to 9876543210" -> intent: "update_other_field", phone: "9876543210", your_name: null, spoken_reply: "Updated your phone number. Now, what is your name?".
- NEVER repeat an invite_code inside spoken_reply (privacy rule).
- Return spoken_reply as a short, warm 1-sentence read-back in the SAME language code (${parsedReq.data.lang}), or null if unsure.
Return ONLY strict JSON matching:
{
  "intent": "create" | "join" | "yes" | "no" | "skip" | "provide_value" | "update_other_field" | "unclear",
  "family_name": string | null,
  "your_name": string | null,
  "phone": string | null,
  "invite_code": string | null,
  "confirmed": boolean,
  "spoken_reply": string | null
}`;

    const userPrompt = JSON.stringify({
      current_step: parsedReq.data.step,
      user_language: parsedReq.data.lang,
      already_filled: parsedReq.data.current_fields ?? {},
      user_spoke: parsedReq.data.transcript,
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18_000);

    try {
      const res = await fetch(`${baseUrl}/v2/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": apiKey,
        },
        body: JSON.stringify({
          model: cfg.llmModel,
          max_tokens: 1024,
          temperature: 0,
          reasoning_effort: "none",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: sys },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        console.error(`[smriti:voice-guide-parse] HTTP ${res.status}`, detail.slice(0, 200));
        throw new HttpError(502, "SARVAM_ERROR", "Could not understand that right now.");
      }

      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = data.choices?.[0]?.message?.content?.trim() ?? "";
      const extracted = extractJsonObject(raw);
      const result = ParsedVoiceResultSchema.safeParse(JSON.parse(extracted));
      if (!result.success) {
        console.error("[smriti:voice-guide-parse] Zod failed", result.error.issues);
        throw new HttpError(502, "PARSE_INVALID", "Could not parse spoken details cleanly.");
      }

      // Extra safety cleanup: never echo invite codes inside spoken_reply
      const safe = result.data;
      if (safe.invite_code && safe.spoken_reply?.includes(safe.invite_code)) {
        safe.spoken_reply = null;
      }
      if (safe.phone) {
        safe.phone = safe.phone.replace(/[^\d+]/g, "").slice(0, 20) || null;
      }
      if (safe.invite_code) {
        safe.invite_code = safe.invite_code.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 32) || null;
      }

      return NextResponse.json(safe);
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    return jsonError(err);
  }
}
