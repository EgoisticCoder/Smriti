/**
 * 64-bit perceptual difference hash (dHash) Hamming distance helpers.
 * Safe to import from both client and server runtimes.
 */

export const DUPLICATE_LIKELY_THRESHOLD = 6;
export const DUPLICATE_POSSIBLE_THRESHOLD = 10;

export function isValidPhashHex(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[0-9a-f]{16}$/i.test(value);
}

/**
 * Computes exact bit-level Hamming distance between two 16-char hex 64-bit hashes.
 * Returns 64 if either input is malformed.
 */
export function hammingDistanceHex(a: string, b: string): number {
  if (!isValidPhashHex(a) || !isValidPhashHex(b)) {
    return 64;
  }

  let distance = 0;
  for (let i = 0; i < 16; i += 2) {
    const byteA = parseInt(a.slice(i, i + 2), 16);
    const byteB = parseInt(b.slice(i, i + 2), 16);
    let xor = byteA ^ byteB;
    while (xor !== 0) {
      distance += xor & 1;
      xor >>= 1;
    }
  }
  return distance;
}

export function classifyDuplicateDistance(
  distance: number
): "likely_duplicate" | "possible_duplicate" | "distinct" {
  if (distance <= DUPLICATE_LIKELY_THRESHOLD) return "likely_duplicate";
  if (distance <= DUPLICATE_POSSIBLE_THRESHOLD) return "possible_duplicate";
  return "distinct";
}
