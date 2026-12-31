export interface CacheEntry<T = unknown> {
  data: T;
  expiresAt: number;
  staleUntil: number;
}

export interface CacheTtl {
  freshMs: number;
  staleMs: number;
}

export interface ClientCacheStore {
  entries: Map<string, CacheEntry>;
  inFlight: Map<string, Promise<unknown>>;
  listeners: Map<string, Set<(data: unknown) => void>>;
}

export interface CachedFetchOptions {
  signal?: AbortSignal;
  store?: ClientCacheStore;
  now?: () => number;
}

const EXCLUDED_PATH_SEGMENTS = [
  "/ticket",
  "/audit-logs",
  "/stream",
  "/exports",
  "/api/auth",
  "/verify",
] as const;

const CACHE_TTL_RULES: ReadonlyArray<{ pattern: RegExp; ttl: CacheTtl }> = [
  { pattern: /^\/api\/v1\/me$/, ttl: { freshMs: 60_000, staleMs: 300_000 } },
  {
    pattern: /^\/api\/v1\/organizations(?:\/[^/]+)?$/,
    ttl: { freshMs: 30_000, staleMs: 120_000 },
  },
  {
    pattern: /^\/api\/v1\/organizations\/[^/]+\/analytics$/,
    ttl: { freshMs: 15_000, staleMs: 60_000 },
  },
  {
    pattern: /^\/api\/v1\/organizations\/[^/]+\/(?:events|members)$/,
    ttl: { freshMs: 20_000, staleMs: 120_000 },
  },
  { pattern: /^\/api\/v1\/public\/events$/, ttl: { freshMs: 30_000, staleMs: 120_000 } },
  {
    pattern:
      /^\/api\/v1\/events\/[^/]+(?:\/(?:analytics\/summary|attendees|check-ins\/recent|staff))?$/,
    ttl: { freshMs: 15_000, staleMs: 60_000 },
  },
  { pattern: /^\/api\/v1\/me\/registrations$/, ttl: { freshMs: 15_000, staleMs: 60_000 } },
];

const defaultStore: ClientCacheStore = createClientCacheStore();
let testCacheOverride: boolean | null = null;

export function createClientCacheStore(): ClientCacheStore {
  return {
    entries: new Map(),
    inFlight: new Map(),
    listeners: new Map(),
  };
}

/**
 * Enables or disables the singleton client cache during Vitest runs.
 * By default in Node/SSR and `NODE_ENV === "test"`, the cache is bypassed to prevent
 * cross-test pollution when `global.fetch` is mocked.
 */
export function enableClientCacheForTests(enabled: boolean | null = true): void {
  testCacheOverride = enabled;
}

export function isClientCacheEnabled(): boolean {
  if (testCacheOverride !== null) {
    return testCacheOverride;
  }
  if (typeof window === "undefined" || process.env.NODE_ENV === "test") {
    return false;
  }
  return true;
}

export function getCacheTtlForPath(fullPath: string): CacheTtl | null {
  const qIndex = fullPath.indexOf("?");
  const pathname = qIndex === -1 ? fullPath : fullPath.slice(0, qIndex);

  for (const segment of EXCLUDED_PATH_SEGMENTS) {
    if (pathname.includes(segment) || fullPath.includes(segment)) {
      return null;
    }
  }

  for (const rule of CACHE_TTL_RULES) {
    if (rule.pattern.test(pathname)) {
      return rule.ttl;
    }
  }

  return null;
}

export function isCacheableGetPath(fullPath: string): boolean {
  return getCacheTtlForPath(fullPath) !== null;
}

export function invalidateCacheByPrefix(
  prefix: string,
  store: ClientCacheStore = defaultStore
): void {
  for (const key of store.entries.keys()) {
    if (key.startsWith(prefix)) {
      store.entries.delete(key);
    }
  }
  for (const key of store.inFlight.keys()) {
    if (key.startsWith(prefix)) {
      store.inFlight.delete(key);
    }
  }
}

export function invalidateAllEventAndOrgCaches(store: ClientCacheStore = defaultStore): void {
  invalidateCacheByPrefix("/api/v1/organizations", store);
  invalidateCacheByPrefix("/api/v1/events", store);
  invalidateCacheByPrefix("/api/v1/public/events", store);
  invalidateCacheByPrefix("/api/v1/me/registrations", store);
}

export function clearClientCache(store: ClientCacheStore = defaultStore): void {
  store.entries.clear();
  store.inFlight.clear();
}

export function peekCache<T>(
  key: string,
  store: ClientCacheStore = defaultStore,
  now: () => number = Date.now
): { data: T; isStale: boolean } | null {
  const usingExplicitStore = store !== defaultStore;
  if (!usingExplicitStore && !isClientCacheEnabled()) {
    return null;
  }
  if (!getCacheTtlForPath(key)) {
    return null;
  }

  const entry = store.entries.get(key) as CacheEntry<T> | undefined;
  if (!entry) {
    return null;
  }

  const ts = now();
  if (ts >= entry.staleUntil) {
    return null;
  }

  return {
    data: entry.data,
    isStale: ts >= entry.expiresAt,
  };
}

function notifySubscribers<T>(key: string, data: T, store: ClientCacheStore): void {
  const subs = store.listeners.get(key);
  if (!subs) return;
  for (const cb of subs) {
    try {
      cb(data);
    } catch {
      // Isolate subscriber errors from cache population.
    }
  }
}

export function setCacheValue<T>(
  key: string,
  data: T,
  store: ClientCacheStore = defaultStore
): void {
  const usingExplicitStore = store !== defaultStore;
  if (usingExplicitStore || isClientCacheEnabled()) {
    const ttl = getCacheTtlForPath(key) ?? { freshMs: 15_000, staleMs: 60_000 };
    const ts = Date.now();
    store.entries.set(key, {
      data,
      expiresAt: ts + ttl.freshMs,
      staleUntil: ts + ttl.staleMs,
    });
  }
  notifySubscribers(key, data, store);
}

export function subscribeCache<T>(
  key: string,
  cb: (data: T) => void,
  store: ClientCacheStore = defaultStore
): () => void {
  let subs = store.listeners.get(key);
  if (!subs) {
    subs = new Set();
    store.listeners.set(key, subs);
  }
  const listener = cb as (data: unknown) => void;
  subs.add(listener);

  return () => {
    const current = store.listeners.get(key);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      store.listeners.delete(key);
    }
  };
}

function createAbortError(): Error {
  const err = new Error("Aborted");
  err.name = "AbortError";
  return err;
}

function awaitWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) {
    return promise;
  }
  if (signal.aborted) {
    return Promise.reject(createAbortError());
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(createAbortError());
    };
    signal.addEventListener("abort", onAbort, { once: true });

    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (err: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(err);
      }
    );
  });
}

function startRevalidation<T>(
  key: string,
  ttl: CacheTtl,
  fetcher: () => Promise<T>,
  store: ClientCacheStore,
  now: () => number
): Promise<T> {
  const existing = store.inFlight.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }

  const promise = fetcher()
    .then((data) => {
      const ts = now();
      store.entries.set(key, {
        data,
        expiresAt: ts + ttl.freshMs,
        staleUntil: ts + ttl.staleMs,
      });
      notifySubscribers(key, data, store);
      return data;
    })
    .finally(() => {
      if (store.inFlight.get(key) === promise) {
        store.inFlight.delete(key);
      }
    });

  store.inFlight.set(key, promise);
  return promise;
}

/**
 * Executes a GET request with SWR caching and in-flight deduplication when cacheable
 * and enabled. Uses `options.store` when provided (useful for isolated unit tests).
 */
export async function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: CachedFetchOptions = {}
): Promise<T> {
  const ttl = getCacheTtlForPath(key);
  const usingExplicitStore = options.store !== undefined;
  const cacheEnabled = usingExplicitStore || isClientCacheEnabled();

  if (!cacheEnabled || !ttl) {
    return awaitWithSignal(fetcher(), options.signal);
  }

  if (options.signal?.aborted) {
    return Promise.reject(createAbortError());
  }

  const store = options.store ?? defaultStore;
  const now = options.now ?? Date.now;
  const ts = now();
  const entry = store.entries.get(key) as CacheEntry<T> | undefined;

  if (entry) {
    if (ts < entry.expiresAt) {
      return entry.data;
    }
    if (ts < entry.staleUntil) {
      void startRevalidation(key, ttl, fetcher, store, now).catch(() => {
        // Swallow background SWR revalidation errors; stale data was already served.
      });
      return entry.data;
    }
  }

  const promise = startRevalidation(key, ttl, fetcher, store, now);
  return awaitWithSignal(promise, options.signal);
}
