import "server-only";
import { getSarvamConfig } from "./config";

export interface PrismCheckResult {
  checked: boolean;
  passed: boolean;
  score: number | null;
  reason: string | null;
}

/**
 * Optional post-105B grounding check via Sarvam Prism (`POST /v2/systemone`).
 * Text/JSON only (32,768-token cap). Strictly disabled unless ENABLE_PRISM_GATE=true.
 * Enforces a hard 3.5-second AbortController timeout fallback so /api/ask never stalls.
 */
export async function verifyAnswerWithPrism(params: {
  question: string;
  draftAnswer: string;
  citedTranscripts: string[];
}): Promise<PrismCheckResult> {
  const cfg = getSarvamConfig();
  if (!cfg.enablePrismGate || !cfg.apiKey) {
    return { checked: false, passed: true, score: null, reason: "disabled" };
  }

  const state = JSON.stringify({
    question: params.question.slice(0, 600),
    draft_answer: params.draftAnswer.slice(0, 800),
    confirmed_transcripts: params.citedTranscripts
      .map((t) => t.slice(0, 2000))
      .slice(0, 6),
  }).slice(0, 24_000);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(`${cfg.baseUrl}/v2/systemone`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": cfg.apiKey,
      },
      body: JSON.stringify({
        model: cfg.prismModel,
        state,
        questions: {
          grounded: {
            type: "noul",
            instructions:
              "Is draft_answer strictly supported by confirmed_transcripts with no invented people, places, or dates?",
            criteria: {
              true: "Every person, place, date, and event in draft_answer appears in confirmed_transcripts.",
              false: "draft_answer invents, exaggerates, or references details absent from confirmed_transcripts.",
            },
          },
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      console.warn("[smriti:prism-http-error]", res.status);
      return { checked: false, passed: true, score: null, reason: `http_${res.status}` };
    }

    const data = (await res.json()) as {
      answers?: {
        grounded?: { type?: string; noul?: number };
      };
    };

    const score =
      typeof data.answers?.grounded?.noul === "number"
        ? data.answers.grounded.noul
        : null;

    if (score === null) {
      return { checked: false, passed: true, score: null, reason: "missing_score" };
    }

    return {
      checked: true,
      passed: score >= cfg.prismThreshold,
      score,
      reason: score >= cfg.prismThreshold ? null : "below_threshold",
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    console.warn("[smriti:prism-fallback]", isAbort ? "timeout_3500ms" : err);
    return {
      checked: false,
      passed: true,
      score: null,
      reason: isAbort ? "timeout" : "unavailable",
    };
  } finally {
    clearTimeout(timeout);
  }
}
