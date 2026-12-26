import "server-only";

/**
 * Pluggable per-family isolated face embedding adapter.
 * Stays cleanly disabled unless ENABLE_FACE_CLUSTERING=true and both
 * FACE_EMBEDDING_API_URL + FACE_EMBEDDING_API_KEY are configured.
 * Strictly isolated by `familyId` — never queries a cross-family index.
 */

export interface SuggestedFaceCluster {
  embeddingRef: string;
  bbox: { x: number; y: number; w: number; h: number };
  suggestedMemberId: string | null;
  confidence: number;
}

export function isFaceClusteringEnabled(): boolean {
  return (
    process.env.ENABLE_FACE_CLUSTERING === "true" &&
    Boolean(process.env.FACE_EMBEDDING_API_URL) &&
    Boolean(process.env.FACE_EMBEDDING_API_KEY)
  );
}

export async function indexPhotoFacesForFamily(
  familyId: string,
  photoId: string,
  signedImageUrl: string
): Promise<SuggestedFaceCluster[]> {
  if (!isFaceClusteringEnabled()) {
    return [];
  }

  const endpoint = process.env.FACE_EMBEDDING_API_URL!;
  const apiKey = process.env.FACE_EMBEDDING_API_KEY!;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(`${endpoint.replace(/\/$/, "")}/index`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        namespace: `family_${familyId}`,
        photo_id: photoId,
        image_url: signedImageUrl,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      console.warn("[smriti:faces-worker-error]", res.status);
      return [];
    }

    const payload = (await res.json()) as { faces?: SuggestedFaceCluster[] };
    return Array.isArray(payload.faces) ? payload.faces : [];
  } catch (err) {
    console.warn("[smriti:faces-worker-unavailable]", err);
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function purgeFamilyBiometricIndex(familyId: string): Promise<boolean> {
  if (!isFaceClusteringEnabled()) {
    return true;
  }

  const endpoint = process.env.FACE_EMBEDDING_API_URL!;
  const apiKey = process.env.FACE_EMBEDDING_API_KEY!;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(
      `${endpoint.replace(/\/$/, "")}/namespaces/${encodeURIComponent(`family_${familyId}`)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
      }
    );
    return res.ok;
  } catch (err) {
    console.warn("[smriti:faces-purge-warn]", err);
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
