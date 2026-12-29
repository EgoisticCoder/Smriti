import "server-only";

export interface ServerWavChunk {
  index: number;
  offsetMs: number;
  durationMs: number;
  bytes: Uint8Array;
}

/**
 * Pure-TypeScript PCM WAV splitter for server-side parallel Sarvam Dictate processing
 * (zero ffmpeg native binary required on Vercel Serverless).
 * Returns null if the input is not a standard uncompressed PCM WAV or is already <= maxSeconds.
 */
export function splitPcmWavIntoChunks(
  wavBytes: Uint8Array,
  chunkSeconds = 28
): ServerWavChunk[] | null {
  if (wavBytes.byteLength < 44) return null;
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);

  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  if (riff !== "RIFF" || wave !== "WAVE") return null;

  let offset = 12;
  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataStart = 0;
  let dataSize = 0;

  while (offset + 8 <= wavBytes.byteLength) {
    const id = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;

    if (id === "fmt " && size >= 16 && body + 16 <= wavBytes.byteLength) {
      audioFormat = view.getUint16(body, true);
      numChannels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      bitsPerSample = view.getUint16(body + 14, true);
    } else if (id === "data") {
      dataStart = body;
      dataSize = Math.min(size, wavBytes.byteLength - body);
      break;
    }
    offset = body + size + (size % 2);
  }

  if (audioFormat !== 1 || !numChannels || !sampleRate || !bitsPerSample || !dataSize) {
    return null;
  }

  const bytesPerFrame = numChannels * (bitsPerSample / 8);
  const byteRate = sampleRate * bytesPerFrame;
  if (!byteRate) return null;

  const totalDurationMs = Math.round((dataSize / byteRate) * 1000);
  if (totalDurationMs <= chunkSeconds * 1000 + 1000) return null;

  const chunkFrames = Math.max(1, Math.floor(sampleRate * chunkSeconds));
  const chunkDataBytes = chunkFrames * bytesPerFrame;
  const out: ServerWavChunk[] = [];

  for (let pos = 0, idx = 0; pos < dataSize && idx < 8; pos += chunkDataBytes, idx += 1) {
    const sliceLen = Math.min(chunkDataBytes, dataSize - pos);
    const alignedLen = sliceLen - (sliceLen % bytesPerFrame);
    if (alignedLen <= 0) break;

    const buf = new Uint8Array(44 + alignedLen);
    const dv = new DataView(buf.buffer);
    const put = (o: number, s: string) => {
      for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i));
    };

    put(0, "RIFF");
    dv.setUint32(4, 36 + alignedLen, true);
    put(8, "WAVE");
    put(12, "fmt ");
    dv.setUint32(16, 16, true);
    dv.setUint16(20, 1, true);
    dv.setUint16(22, numChannels, true);
    dv.setUint32(24, sampleRate, true);
    dv.setUint32(28, byteRate, true);
    dv.setUint16(32, bytesPerFrame, true);
    dv.setUint16(34, bitsPerSample, true);
    put(36, "data");
    dv.setUint32(40, alignedLen, true);
    buf.set(wavBytes.subarray(dataStart + pos, dataStart + pos + alignedLen), 44);

    out.push({
      index: idx,
      offsetMs: Math.round((pos / byteRate) * 1000),
      durationMs: Math.round((alignedLen / byteRate) * 1000),
      bytes: buf,
    });
  }

  return out;
}
