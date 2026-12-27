"use client";

/**
 * Lightweight instant stale-while-revalidate client cache.
 * Eliminates blank screens & 10-second Supabase waits when moving between
 * Dashboard, Calendar, Trips, People, Add Story, and Settings.
 */

const memCache = new Map<string, { data: unknown; ts: number }>();

export function readCache<T>(key: string, maxAgeMs = 120_000): T | null {
  const mem = memCache.get(key);
  if (mem && Date.now() - mem.ts < maxAgeMs) {
    return mem.data as T;
  }
  if (typeof window !== "undefined") {
    try {
      const raw = window.sessionStorage.getItem(`smriti_cache:${key}`);
      if (raw) {
        const parsed = JSON.parse(raw) as { data: T; ts: number };
        if (Date.now() - parsed.ts < maxAgeMs) {
          memCache.set(key, parsed);
          return parsed.data;
        }
      }
    } catch {
      // ignore storage quota errors
    }
  }
  return null;
}

export function writeCache<T>(key: string, data: T): void {
  const entry = { data, ts: Date.now() };
  memCache.set(key, entry);
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(`smriti_cache:${key}`, JSON.stringify(entry));
    } catch {
      // ignore quota errors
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
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith(`smriti_cache:${prefix}`)) toDelete.push(k);
      }
      toDelete.forEach((k) => window.sessionStorage.removeItem(k));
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
    // Revalidate in background while returning cached immediately
    fetchPromise.catch(() => {});
    return cached;
  }
  return fetchPromise;
}
