import { afterEach, describe, expect, it, vi } from "vitest";
import { request, signOut } from "@/lib/api-client";
import {
  cachedFetch,
  clearClientCache,
  createClientCacheStore,
  enableClientCacheForTests,
  invalidateAllEventAndOrgCaches,
  invalidateCacheByPrefix,
  isCacheableGetPath,
} from "@/lib/client-cache";

describe("client-cache", () => {
  afterEach(() => {
    enableClientCacheForTests(null);
    clearClientCache();
    vi.restoreAllMocks();
  });

  it("allows safe read endpoints and strictly rejects sensitive paths", () => {
    expect(isCacheableGetPath("/api/v1/organizations")).toBe(true);
    expect(isCacheableGetPath("/api/v1/organizations/org-1")).toBe(true);
    expect(isCacheableGetPath("/api/v1/organizations/org-1/events?status=PUBLISHED")).toBe(true);
    expect(isCacheableGetPath("/api/v1/organizations/org-1/members?limit=25")).toBe(true);
    expect(isCacheableGetPath("/api/v1/public/events?upcomingOnly=true&limit=6")).toBe(true);
    expect(isCacheableGetPath("/api/v1/me")).toBe(true);
    expect(isCacheableGetPath("/api/v1/me/registrations")).toBe(true);
    expect(isCacheableGetPath("/api/v1/events/evt-1")).toBe(true);
    expect(isCacheableGetPath("/api/v1/events/evt-1/analytics/summary")).toBe(true);
    expect(isCacheableGetPath("/api/v1/events/evt-1/attendees")).toBe(true);
    expect(isCacheableGetPath("/api/v1/events/evt-1/check-ins/recent")).toBe(true);
    expect(isCacheableGetPath("/api/v1/events/evt-1/staff")).toBe(true);

    expect(isCacheableGetPath("/api/v1/registrations/123/ticket")).toBe(false);
    expect(isCacheableGetPath("/api/v1/organizations/1/audit-logs")).toBe(false);
    expect(isCacheableGetPath("/api/v1/events/1/stream")).toBe(false);
    expect(isCacheableGetPath("/api/v1/events/1/exports/attendees")).toBe(false);
    expect(isCacheableGetPath("/api/auth/session")).toBe(false);
    expect(isCacheableGetPath("/api/v1/events/1/check-ins/verify")).toBe(false);
  });

  it("deduplicates concurrent in-flight requests and isolates caller AbortSignals", async () => {
    const store = createClientCacheStore();
    let resolveFetch!: (val: { items: string[] }) => void;
    const fetcher = vi.fn(
      () =>
        new Promise<{ items: string[] }>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const ctrl1 = new AbortController();
    const ctrl2 = new AbortController();

    const p1 = cachedFetch("/api/v1/public/events", fetcher, { store, signal: ctrl1.signal });
    const p2 = cachedFetch("/api/v1/public/events", fetcher, { store, signal: ctrl2.signal });

    expect(fetcher).toHaveBeenCalledTimes(1);

    ctrl1.abort();
    await expect(p1).rejects.toMatchObject({ name: "AbortError" });

    resolveFetch({ items: ["evt-1"] });
    await expect(p2).resolves.toEqual({ items: ["evt-1"] });
  });

  it("returns fresh cache hit without calling fetcher again within fresh TTL", async () => {
    const store = createClientCacheStore();
    let now = 1_000;
    const fetcher = vi.fn().mockResolvedValue({ ok: true, count: 1 });

    const first = await cachedFetch("/api/v1/me", fetcher, { store, now: () => now });
    now += 10_000; // 10s < 60s fresh TTL
    const second = await cachedFetch("/api/v1/me", fetcher, { store, now: () => now });

    expect(first).toEqual({ ok: true, count: 1 });
    expect(second).toEqual({ ok: true, count: 1 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("serves stale data immediately and triggers deduplicated background refresh", async () => {
    const store = createClientCacheStore();
    let now = 1_000;
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ version: 1 })
      .mockResolvedValueOnce({ version: 2 });

    const first = await cachedFetch("/api/v1/public/events", fetcher, { store, now: () => now });
    expect(first).toEqual({ version: 1 });

    // Advance past 30s fresh TTL, within 2m stale TTL
    now += 40_000;
    const staleHit = await cachedFetch("/api/v1/public/events", fetcher, {
      store,
      now: () => now,
    });
    expect(staleHit).toEqual({ version: 1 });
    expect(fetcher).toHaveBeenCalledTimes(2);

    // Wait a microtask for background revalidation to settle
    await Promise.resolve();
    await Promise.resolve();

    const refreshed = await cachedFetch("/api/v1/public/events", fetcher, {
      store,
      now: () => now,
    });
    expect(refreshed).toEqual({ version: 2 });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("supports invalidateCacheByPrefix, invalidateAllEventAndOrgCaches, and clearClientCache", async () => {
    const store = createClientCacheStore();
    const fetcher = vi.fn().mockResolvedValue({ data: "ok" });

    await cachedFetch("/api/v1/organizations", fetcher, { store });
    await cachedFetch("/api/v1/organizations/1/events", fetcher, { store });
    await cachedFetch("/api/v1/me", fetcher, { store });
    expect(store.entries.size).toBe(3);

    invalidateCacheByPrefix("/api/v1/organizations/1", store);
    expect(store.entries.has("/api/v1/organizations/1/events")).toBe(false);
    expect(store.entries.has("/api/v1/organizations")).toBe(true);
    expect(store.entries.has("/api/v1/me")).toBe(true);

    invalidateAllEventAndOrgCaches(store);
    expect(store.entries.has("/api/v1/organizations")).toBe(false);
    expect(store.entries.has("/api/v1/me")).toBe(true);

    clearClientCache(store);
    expect(store.entries.size).toBe(0);
  });

  it("wires into api-client request() for caching, mutation invalidation, and signOut clear", async () => {
    enableClientCacheForTests(true);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, data: { items: [{ id: "1" }] } }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, data: { id: "org-2" } }), { status: 201 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, data: { items: [{ id: "1" }, { id: "2" }] } }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    vi.stubGlobal("fetch", fetchMock);

    // First GET hits network, second GET hits cache
    await request("/api/v1/organizations");
    await request("/api/v1/organizations");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Mutation invalidates /api/v1/organizations
    await request("/api/v1/organizations", {
      method: "POST",
      body: { name: "Acme", slug: "acme" },
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Next GET fetches fresh data
    const afterMutation = await request<{ items: Array<{ id: string }> }>("/api/v1/organizations");
    expect(afterMutation.items).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // signOut clears the entire cache
    await signOut();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
