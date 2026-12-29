"use client";

/**
 * Pure client-side Web Audio API slicer for recordings longer than Sarvam Dictate's 30s cap.
 * Decodes ANY browser-recorded format (WebM/Opus, MP4/AAC, OGG) into 16 kHz mono 16-bit PCM WAV
 * chunks of 28 seconds (~896 KB each — safely under Vercel's 4.5 MB body limit and Dictate's 30s limit!).
 */

export const CHUNK_SECONDS = 28;
export const TARGET_SAMPLE_RATE = 16_000;
export const MAX_PARALLEL_CHUNKS = 7; // up to ~3 min 16 sec

export interface AudioWavChunk {
  index: number;
  offsetMs: number;
  durationMs: number;
  blob: Blob;
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function encodeMonoWav(samples: Float32Array, sampleRate: number): Blob {
  const bytesPerSample = 2;
  const dataLength = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true); // 16-bit
  writeString(view, 36, "data");
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

function mixDownAndResample(buffer: AudioBuffer, targetRate: number): Float32Array {
  const numChannels = buffer.numberOfChannels;
  const srcRate = buffer.sampleRate;
  const srcLen = buffer.length;
  const mono = new Float32Array(srcLen);

  for (let ch = 0; ch < numChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < srcLen; i++) {
      mono[i] = (mono[i] ?? 0) + (data[i] ?? 0) / numChannels;
    }
  }

  if (srcRate === targetRate) return mono;

  const ratio = srcRate / targetRate;
  const outLen = Math.max(1, Math.round(srcLen / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const srcPos = i * ratio;
    const low = Math.floor(srcPos);
    const high = Math.min(srcLen - 1, low + 1);
    const frac = srcPos - low;
    out[i] = (mono[low] ?? 0) * (1 - frac) + (mono[high] ?? 0) * frac;
  }
  return out;
}

export async function sliceAudioIntoWavChunks(
  audioBlob: Blob,
  chunkSeconds = CHUNK_SECONDS
): Promise<{ chunks: AudioWavChunk[]; totalDurationMs: number }> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error("Audio decoding is unavailable in this browser.");
  }

  const ctx = new AudioCtx();
  try {
    const raw = await audioBlob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(raw);
    const mono = mixDownAndResample(decoded, TARGET_SAMPLE_RATE);
    const totalDurationMs = Math.round((mono.length / TARGET_SAMPLE_RATE) * 1000);
    const chunkSamples = Math.max(1, Math.round(chunkSeconds * TARGET_SAMPLE_RATE));

    const chunks: AudioWavChunk[] = [];
    let index = 0;
    for (let start = 0; start < mono.length && index < MAX_PARALLEL_CHUNKS; start += chunkSamples) {
      const end = Math.min(mono.length, start + chunkSamples);
      const slice = mono.subarray(start, end);
      if (slice.length < TARGET_SAMPLE_RATE * 0.25 && chunks.length > 0) {
        // Ignore tiny trailing silence < 250ms
        break;
      }
      chunks.push({
        index,
        offsetMs: Math.round((start / TARGET_SAMPLE_RATE) * 1000),
        durationMs: Math.round((slice.length / TARGET_SAMPLE_RATE) * 1000),
        blob: encodeMonoWav(slice, TARGET_SAMPLE_RATE),
      });
      index += 1;
    }

    return { chunks, totalDurationMs };
  } finally {
    ctx.close().catch(() => {});
  }
}
