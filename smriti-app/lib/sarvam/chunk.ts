/**
 * Sentence-safe chunker for Mayura v1 (1,000-character hard request limit).
 * Default maxLen=900 leaves comfortable headroom for punctuation/whitespace.
 */
export function chunkForMayura(text: string, maxLen = 900): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  // Split on English, Bengali/Devanagari danda (।), and newlines
  const sentences = cleaned
    .split(/(?<=[.!?।॥\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (sentence.length > maxLen) {
      // Flush current buffer first
      if (current) {
        chunks.push(current);
        current = "";
      }
      // Split overly long sentence on whitespace/commas
      const words = sentence.split(/\s+/);
      let piece = "";
      for (const word of words) {
        if (word.length > maxLen) {
          if (piece) {
            chunks.push(piece);
            piece = "";
          }
          for (let i = 0; i < word.length; i += maxLen) {
            chunks.push(word.slice(i, i + maxLen));
          }
          continue;
        }
        const next = piece ? `${piece} ${word}` : word;
        if (next.length > maxLen) {
          chunks.push(piece);
          piece = word;
        } else {
          piece = next;
        }
      }
      if (piece) {
        current = piece;
      }
      continue;
    }

    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length > maxLen) {
      chunks.push(current);
      current = sentence;
    } else {
      current = candidate;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

export interface EstimatedSegmentInput {
  text_snippet: string;
  summary_tag: string;
  keywords: string[];
}

/**
 * Computes proportional character-length offsets from `durationMs` when STT
 * does not supply exact segment timestamps. Always marked `'estimated'`.
 */
export function buildEstimatedSegments(
  transcript: string,
  durationMs: number,
  llmHints?: EstimatedSegmentInput[]
): Array<{
  start_ms: number;
  end_ms: number;
  text_snippet: string;
  summary_tag: string;
  keywords: string[];
  timestamp_source: "estimated";
}> {
  const safeDuration = Math.max(2000, Math.round(durationMs || 15000));
  const clean = transcript.trim();
  if (!clean) return [];

  if (llmHints && llmHints.length > 0) {
    const totalChars = llmHints.reduce(
      (sum, h) => sum + Math.max(1, h.text_snippet.trim().length),
      0
    );
    let cursor = 0;
    return llmHints.map((hint, idx) => {
      const len = Math.max(1, hint.text_snippet.trim().length);
      const startMs = Math.round((cursor / totalChars) * safeDuration);
      cursor += len;
      const endMs =
        idx === llmHints.length - 1
          ? safeDuration
          : Math.max(startMs + 500, Math.round((cursor / totalChars) * safeDuration));
      return {
        start_ms: Math.min(startMs, safeDuration),
        end_ms: Math.min(endMs, safeDuration),
        text_snippet: hint.text_snippet.trim().slice(0, 1400),
        summary_tag: hint.summary_tag.trim().slice(0, 120) || "Memory moment",
        keywords: hint.keywords.slice(0, 12).map((k) => k.trim()).filter(Boolean),
        timestamp_source: "estimated" as const,
      };
    });
  }

  // Fallback sentence splitter when LLM provides no segment breakdown
  const sentences = clean
    .split(/(?<=[.!?।॥])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const parts = sentences.length > 0 ? sentences : [clean];
  const totalChars = parts.reduce((sum, p) => sum + Math.max(1, p.length), 0);
  let cursor = 0;

  return parts.slice(0, 8).map((part, idx, arr) => {
    const startMs = Math.round((cursor / totalChars) * safeDuration);
    cursor += Math.max(1, part.length);
    const endMs =
      idx === arr.length - 1
        ? safeDuration
        : Math.max(startMs + 500, Math.round((cursor / totalChars) * safeDuration));
    const words = part
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4)
      .slice(0, 5);
    return {
      start_ms: Math.min(startMs, safeDuration),
      end_ms: Math.min(endMs, safeDuration),
      text_snippet: part.slice(0, 1400),
      summary_tag: words.slice(0, 3).join(" ") || `Part ${idx + 1}`,
      keywords: words.map((w) => w.toLowerCase()),
      timestamp_source: "estimated" as const,
    };
  });
}
