"use client";

/**
 * Persistent on-device local archive cache (localStorage + in-memory).
 * Saves ONLY non-secret confirmed family metadata & transcripts locally on-device
 * so Dashboard, Calendar, Trips, People, Listen, and Senior Mode open instantaneously
 * and survive refreshes/slow connections — while always refreshing silently in the background.
 * Never stores API keys, service-role tokens, or raw audio/photo binaries.
 */

const STORAGE_PREFIX = "smriti_local_v1:";
const DEFAULT_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours on-device

const memCache = new Map<string, { data: unknown; ts: number }>();

export function readCache<T>(key: string, maxAgeMs = DEFAULT_MAX_AGE_MS): T | null {
  const mem = memCache.get(key);
  if (mem && Date.now() - mem.ts < maxAgeMs) {
    return mem.data as T;
  }
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
      if (raw) {
        const parsed = JSON.parse(raw) as { data: T; ts: number };
        if (Date.now() - parsed.ts < maxAgeMs) {
          memCache.set(key, parsed);
          return parsed.data;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return null;
}

export function writeCache<T>(key: string, data: T): void {
  const entry = { data, ts: Date.now() };
  memCache.set(key, entry);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(entry));
    } catch {
      // If quota is tight, prune oldest Smriti cache keys gracefully
      try {
        const keys: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k && k.startsWith(STORAGE_PREFIX)) keys.push(k);
        }
        keys.slice(0, Math.ceil(keys.length / 2)).forEach((k) => window.localStorage.removeItem(k));
        window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(entry));
      } catch {
        // ignore
      }
    }
  }
}

export function invalidateCachePrefix(prefix: string): void {
  for (const key of memCache.keys()) {
    if (key.startsWith(prefix)) memCache.delete(key);
  }
  if (typeof window !== "undefined") {
    try {
      const toDelete: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(`${STORAGE_PREFIX}${prefix}`)) toDelete.push(k);
      }
      toDelete.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // ignore
    }
  }
}

export async function fetchJsonWithCache<T>(
  cacheKey: string,
  url: string,
  onFresh?: (data: T) => void
): Promise<T> {
  const cached = readCache<T>(cacheKey);
  const fetchPromise = fetch(url, { cache: "no-store" }).then(async (res) => {
    const json = (await res.json()) as T & { error?: string };
    if (!res.ok) {
      throw new Error(json.error || `Request failed (${res.status})`);
    }
    writeCache(cacheKey, json);
    onFresh?.(json);
    return json;
  });

  if (cached) {
    // Serve locally saved archive instantly while refreshing in background
    fetchPromise.catch(() => {});
    return cached;
  }
  return fetchPromise;
}
