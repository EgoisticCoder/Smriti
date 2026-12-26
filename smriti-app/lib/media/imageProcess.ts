/**
 * Client-side single-pass image preprocessing before signed upload:
 * 1. Attempts lightweight local JPEG EXIF DateTimeOriginal read (never sends raw bytes!).
 * 2. Decodes respecting EXIF orientation (`createImageBitmap(..., { imageOrientation: "from-image" })`).
 * 3. Computes 64-bit dHash (9x8 grayscale horizontal gradient -> 16-char hex).
 * 4. Resizes longest edge <= 1600px and re-encodes to JPEG 0.82, stripping ALL EXIF/GPS metadata.
 * 5. Rejects unsupported HEIC cleanly on browsers that cannot decode it.
 */

export interface ProcessedPhoto {
  blob: Blob;
  mimeType: "image/jpeg";
  width: number;
  height: number;
  fileSizeBytes: number;
  phash: string;
  detectedTakenAt: string | null;
  exifStripped: true;
  previewDataUrl: string;
}

const MAX_EDGE_PX = 1600;
const JPEG_QUALITY = 0.82;

/**
 * Lightweight zero-dependency EXIF DateTimeOriginal reader for JPEG APP1 segments.
 * Runs strictly on device before Canvas strips all EXIF/GPS bytes.
 */
async function readJpegExifDate(file: File): Promise<string | null> {
  if (file.type !== "image/jpeg" && !/\.jpe?g$/i.test(file.name)) {
    return null;
  }

  try {
    const slice = await file.slice(0, 128 * 1024).arrayBuffer();
    const view = new DataView(slice);
    if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) {
      return null;
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset);
      offset += 2;
      if (marker === 0xffda || marker === 0xffd9) break;
      const segLength = view.getUint16(offset);
      if (segLength < 2 || offset + segLength > view.byteLength) break;

      if (marker === 0xffe1 && segLength >= 16) {
        const header =
          String.fromCharCode(
            view.getUint8(offset + 2),
            view.getUint8(offset + 3),
            view.getUint8(offset + 4),
            view.getUint8(offset + 5)
          );
        if (header === "Exif") {
          const tiffStart = offset + 8;
          const littleEndian = view.getUint16(tiffStart) === 0x4949;
          const readU16 = (pos: number) => view.getUint16(pos, littleEndian);
          const readU32 = (pos: number) => view.getUint32(pos, littleEndian);

          const ifd0Offset = tiffStart + readU32(tiffStart + 4);
          const parseIfd = (ifdPos: number): { date: string | null; exifSub: number | null } => {
            if (ifdPos + 2 > view.byteLength) return { date: null, exifSub: null };
            const count = readU16(ifdPos);
            let date: string | null = null;
            let exifSub: number | null = null;

            for (let i = 0; i < count; i++) {
              const entry = ifdPos + 2 + i * 12;
              if (entry + 12 > view.byteLength) break;
              const tag = readU16(entry);
              if (tag === 0x8769) {
                exifSub = tiffStart + readU32(entry + 8);
              } else if (tag === 0x9003 || tag === 0x0132) {
                const valueLen = readU32(entry + 4);
                const valuePos = valueLen > 4 ? tiffStart + readU32(entry + 8) : entry + 8;
                if (valuePos + Math.min(valueLen, 19) <= view.byteLength) {
                  let raw = "";
                  for (let c = 0; c < Math.min(valueLen, 19); c++) {
                    const ch = view.getUint8(valuePos + c);
                    if (ch === 0) break;
                    raw += String.fromCharCode(ch);
                  }
                  const match = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(raw);
                  if (match) {
                    const iso = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}Z`;
                    const parsed = Date.parse(iso);
                    if (!Number.isNaN(parsed)) {
                      date = new Date(parsed).toISOString();
                    }
                  }
                }
              }
            }
            return { date, exifSub };
          };

          const root = parseIfd(ifd0Offset);
          if (root.exifSub) {
            const sub = parseIfd(root.exifSub);
            if (sub.date) return sub.date;
          }
          if (root.date) return root.date;
        }
      }
      offset += segLength;
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Computes 64-bit dHash using an offscreen 9x8 canvas (grayscale horizontal gradient).
 */
function computeDhashFromBitmap(bitmap: ImageBitmap): string {
  const hashCanvas = document.createElement("canvas");
  hashCanvas.width = 9;
  hashCanvas.height = 8;
  const ctx = hashCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Could not initialize canvas for perceptual hash.");
  }

  ctx.drawImage(bitmap, 0, 0, 9, 8);
  const { data } = ctx.getImageData(0, 0, 9, 8);

  const luma: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    luma.push(0.299 * r + 0.587 * g + 0.114 * b);
  }

  let hex = "";
  let nibble = 0;
  let bitCount = 0;

  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const left = luma[y * 9 + x] ?? 0;
      const right = luma[y * 9 + x + 1] ?? 0;
      nibble = (nibble << 1) | (left > right ? 1 : 0);
      bitCount++;
      if (bitCount === 4) {
        hex += nibble.toString(16);
        nibble = 0;
        bitCount = 0;
      }
    }
  }

  return hex.padStart(16, "0");
}

export async function processImageBeforeUpload(file: File): Promise<ProcessedPhoto> {
  const isHeic =
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    /\.(heic|heif)$/i.test(file.name);

  if (file.size > 25 * 1024 * 1024) {
    throw new Error("This photo is larger than 25 MB. Please choose a smaller image.");
  }

  const exifDate = await readJpegExifDate(file);
  const fallbackDate =
    file.lastModified && file.lastModified > 0
      ? new Date(file.lastModified).toISOString()
      : null;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
  } catch {
    if (isHeic) {
      throw new Error(
        "This browser cannot decode HEIC photos yet. Please convert to JPEG or PNG (or use Safari / Chrome on a newer device) and try again."
      );
    }
    throw new Error(
      "Could not read this image file. Please select a standard JPEG, PNG, or WebP photo."
    );
  }

  try {
    const phash = computeDhashFromBitmap(bitmap);

    const longest = Math.max(bitmap.width, bitmap.height);
    const scale = longest > MAX_EDGE_PX ? MAX_EDGE_PX / longest : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not initialize canvas to strip image metadata.");
    }

    // White background so transparent PNGs re-encode cleanly as JPEG
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error("Image re-encoding failed."));
        },
        "image/jpeg",
        JPEG_QUALITY
      );
    });

    const previewDataUrl = canvas.toDataURL("image/jpeg", 0.5);

    return {
      blob,
      mimeType: "image/jpeg",
      width,
      height,
      fileSizeBytes: blob.size,
      phash,
      detectedTakenAt: exifDate ?? fallbackDate,
      exifStripped: true,
      previewDataUrl,
    };
  } finally {
    bitmap.close();
  }
}
