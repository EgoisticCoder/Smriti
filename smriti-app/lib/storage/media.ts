import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const MEDIA_BUCKET = "smriti-media";
export const DEMO_ASSETS_BUCKET = "smriti-demo-assets";

export async function createSignedUploadUrl(path: string): Promise<{
  signedUrl: string;
  token: string;
  path: string;
}> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage
    .from(MEDIA_BUCKET)
    .createSignedUploadUrl(path);

  if (error || !data) {
    throw new Error(`Could not create signed upload URL: ${error?.message ?? "unknown"}`);
  }

  return { signedUrl: data.signedUrl, token: data.token, path: data.path };
}

const DEMO_FALLBACK_IMAGES: Record<string, string> = {
  "puri-train.jpg": "/demo/puri-train.jpg",
  "durga-puja-courtyard.jpg": "/demo/durga-puja-courtyard.jpg",
  "sunday-kitchen.jpg": "/demo/sunday-kitchen.jpg",
};

/** Returns signed Storage URL if valid, or crisp local bundled photo for demo sandbox paths. */
export function resolvePhotoUrl(
  storagePath: string | null | undefined,
  signedUrl: string | null | undefined
): string | null {
  if (storagePath && storagePath.includes("/demo/")) {
    const file = storagePath.split("/").pop() ?? "";
    if (DEMO_FALLBACK_IMAGES[file]) {
      return DEMO_FALLBACK_IMAGES[file]!;
    }
  }
  return signedUrl ?? null;
}

export async function createSignedReadUrl(
  path: string | null | undefined,
  expiresInSec = 1800
): Promise<string | null> {
  if (!path) return null;
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(path, expiresInSec);

  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}

export async function createSignedReadUrlsBatch(
  paths: Array<string | null | undefined>,
  expiresInSec = 1800
): Promise<Map<string, string>> {
  const unique = Array.from(
    new Set(paths.filter((p): p is string => typeof p === "string" && p.length > 0))
  );
  const result = new Map<string, string>();
  if (unique.length === 0) return result;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage
    .from(MEDIA_BUCKET)
    .createSignedUrls(unique, expiresInSec);

  if (error || !data) {
    console.warn("[smriti:sign-batch-warn]", error?.message);
    return result;
  }

  for (const item of data) {
    if (item.path && item.signedUrl) {
      result.set(item.path, item.signedUrl);
    }
  }
  return result;
}

export async function downloadPrivateBytes(path: string): Promise<Uint8Array> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage.from(MEDIA_BUCKET).download(path);
  if (error || !data) {
    throw new Error(`Storage object missing (${path}): ${error?.message ?? "not found"}`);
  }
  return new Uint8Array(await data.arrayBuffer());
}

export async function uploadPrivateBytes(
  path: string,
  bytes: Uint8Array,
  contentType: string
): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.storage.from(MEDIA_BUCKET).upload(path, bytes, {
    contentType,
    upsert: true,
  });
  if (error) {
    throw new Error(`Storage upload failed (${path}): ${error.message}`);
  }
}

export async function verifyStorageObjectExists(path: string): Promise<boolean> {
  const slashIdx = path.lastIndexOf("/");
  if (slashIdx <= 0) return false;
  const folder = path.slice(0, slashIdx);
  const name = path.slice(slashIdx + 1);
  if (!name) return false;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage.from(MEDIA_BUCKET).list(folder, {
    search: name,
    limit: 10,
  });
  if (error || !data) return false;
  return data.some((item) => item.name === name);
}

export async function removeStoragePaths(paths: string[]): Promise<string[]> {
  const clean = Array.from(new Set(paths.filter(Boolean)));
  if (clean.length === 0) return [];

  const failed: string[] = [];
  const admin = createSupabaseAdminClient();

  for (let i = 0; i < clean.length; i += 100) {
    const batch = clean.slice(i, i + 100);
    const { error } = await admin.storage.from(MEDIA_BUCKET).remove(batch);
    if (error) {
      console.error("[smriti:storage-remove-error]", batch, error.message);
      failed.push(...batch);
    }
  }
  return failed;
}

/**
 * Lists every storage object under a family prefix (`{familyId}/...`) recursively
 * so sandbox expiration wipes all media files BEFORE deleting DB rows.
 */
export async function listAllFilesUnderPrefix(prefix: string): Promise<string[]> {
  const admin = createSupabaseAdminClient();
  const files: string[] = [];
  const queue: string[] = [prefix.replace(/\/$/, "")];

  while (queue.length > 0) {
    const current = queue.shift()!;
    let offset = 0;
    const limit = 100;

    while (true) {
      const { data, error } = await admin.storage.from(MEDIA_BUCKET).list(current, {
        limit,
        offset,
      });
      if (error || !data || data.length === 0) break;

      for (const entry of data) {
        const fullPath = `${current}/${entry.name}`;
        // Supabase returns null metadata/id for virtual folders
        if (entry.id === null) {
          queue.push(fullPath);
        } else {
          files.push(fullPath);
        }
      }

      if (data.length < limit) break;
      offset += limit;
    }
  }

  return files;
}

/**
 * Attempts to copy a seed asset from `smriti-demo-assets` into `{familyId}/demo/...`.
 * Returns true if copied, false if the seed asset has not been uploaded yet.
 */
export async function copyDemoAssetIfPresent(
  sourcePath: string,
  destPath: string
): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage
    .from(DEMO_ASSETS_BUCKET)
    .download(sourcePath);

  if (error || !data) {
    return false;
  }

  const ext = sourcePath.split(".").pop()?.toLowerCase() || "";
  const contentType =
    ext === "jpg" || ext === "jpeg"
      ? "image/jpeg"
      : ext === "webp"
        ? "image/webp"
        : ext === "mp3"
          ? "audio/mpeg"
          : ext === "wav"
            ? "audio/wav"
            : ext === "m4a"
              ? "audio/mp4"
              : "application/octet-stream";

  const bytes = new Uint8Array(await data.arrayBuffer());
  const { error: uploadError } = await admin.storage
    .from(MEDIA_BUCKET)
    .upload(destPath, bytes, { contentType, upsert: true });

  return !uploadError;
}

/**
 * Generates a tiny silent WAV strictly as a last-resort fallback when
 * `smriti-demo-assets` is empty and Sarvam TTS is unconfigured.
 * Pure silence — never plays a humming sine-wave drone.
 */
export function buildDemoFallbackWav(): Uint8Array {
  const sampleRate = 8000;
  const numSamples = sampleRate; // 1 second silent PCM
  const bytesPerSample = 2;
  const dataSize = numSamples * bytesPerSample;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);
  return new Uint8Array(buf);
}
