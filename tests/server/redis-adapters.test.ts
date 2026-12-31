import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  UpstashRateLimitStore,
  UpstashRealtimeBroadcaster,
  isRedisConfigured,
} from "@/server/adapters/redis";
import { resetEnvCacheForTests } from "@/server/env";
import { InMemoryRealtimeBroadcaster, getRealtimeBroadcaster } from "@/server/modules/realtime/sse";
import {
  InMemoryRateLimitStore,
  getDefaultRateLimitStore,
  resetRateLimitStore,
} from "@/server/shared/rate-limit";

const ORIGINAL_URL = process.env.UPSTASH_REDIS_REST_URL;
const ORIGINAL_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

function restoreRedisEnv(): void {
  if (ORIGINAL_URL === undefined) {
    delete process.env.UPSTASH_REDIS_REST_URL;
  } else {
    process.env.UPSTASH_REDIS_REST_URL = ORIGINAL_URL;
  }

  if (ORIGINAL_TOKEN === undefined) {
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  } else {
    process.env.UPSTASH_REDIS_REST_TOKEN = ORIGINAL_TOKEN;
  }

  resetEnvCacheForTests();
  resetRateLimitStore();
}

describe("Upstash Redis adapter configuration", () => {
  beforeEach(() => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    resetEnvCacheForTests();
    resetRateLimitStore();
  });

  afterEach(() => {
    restoreRedisEnv();
  });

  it("returns false when Redis env vars are missing or partial", () => {
    expect(isRedisConfigured()).toBe(false);
    expect(getDefaultRateLimitStore()).toBeInstanceOf(InMemoryRateLimitStore);
    expect(getRealtimeBroadcaster()).toBeInstanceOf(InMemoryRealtimeBroadcaster);

    process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
    resetEnvCacheForTests();
    expect(isRedisConfigured()).toBe(false);

    delete process.env.UPSTASH_REDIS_REST_URL;
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
    resetEnvCacheForTests();
    expect(isRedisConfigured()).toBe(false);
  });

  it("returns true and selects Upstash implementations when both env vars are set", () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
    resetEnvCacheForTests();

    expect(isRedisConfigured()).toBe(true);
    expect(getDefaultRateLimitStore()).toBeInstanceOf(UpstashRateLimitStore);
    expect(getRealtimeBroadcaster()).toBeInstanceOf(UpstashRealtimeBroadcaster);
  });
});

describe("UpstashRateLimitStore", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io/";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret-token";
    resetEnvCacheForTests();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    restoreRedisEnv();
  });

  it("enforces limits via Upstash REST pipeline responses", async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ result: 1 }, { result: 1 }, { result: 60000 }]), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ result: 2 }, { result: 0 }, { result: 59500 }]), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ result: 3 }, { result: 0 }, { result: 59000 }]), {
          status: 200,
        })
      );

    const store = new UpstashRateLimitStore();

    const first = await store.consume("auth:1.2.3.4", 2, 60_000);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    const second = await store.consume("auth:1.2.3.4", 2, 60_000);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const third = await store.consume("auth:1.2.3.4", 2, 60_000);
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [requestUrl, requestInit] = fetchMock.mock.calls[0]!;
    expect(requestUrl).toBe("https://example.upstash.io/pipeline");
    expect(requestInit?.method).toBe("POST");
    expect((requestInit?.headers as Record<string, string>)["Authorization"]).toBe(
      "Bearer secret-token"
    );
    expect(JSON.parse(String(requestInit?.body))).toEqual([
      ["INCR", "gather:ratelimit:auth:1.2.3.4"],
      ["PEXPIRE", "gather:ratelimit:auth:1.2.3.4", 60_000, "NX"],
      ["PTTL", "gather:ratelimit:auth:1.2.3.4"],
    ]);
  });

  it("falls back gracefully to InMemoryRateLimitStore when fetch fails", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    fetchMock.mockRejectedValue(new Error("ECONNREFUSED"));

    const fallback = new InMemoryRateLimitStore();
    const store = new UpstashRateLimitStore({ fallbackStore: fallback });

    const first = await store.consume("export:9.9.9.9", 1, 60_000);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(0);

    const second = await store.consume("export:9.9.9.9", 1, 60_000);
    expect(second.allowed).toBe(false);
    expect(second.remaining).toBe(0);
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });
});

describe("UpstashRealtimeBroadcaster", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.useFakeTimers();
    process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret-token";
    resetEnvCacheForTests();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    restoreRedisEnv();
  });

  it("publishes with SET EX 120 and never throws on Redis errors", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify([{ result: "OK" }]), { status: 200 })
    );

    const broadcaster = new UpstashRealtimeBroadcaster();
    await broadcaster.publish("event:evt-123", { checkedInCount: 42 });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [requestUrl, requestInit] = fetchMock.mock.calls[0]!;
    expect(requestUrl).toBe("https://example.upstash.io/pipeline");
    const commands = JSON.parse(String(requestInit?.body)) as Array<Array<string | number>>;
    expect(commands[0]?.[0]).toBe("SET");
    expect(commands[0]?.[1]).toBe("gather:sse:event:evt-123");
    expect(commands[0]?.[3]).toBe("EX");
    expect(commands[0]?.[4]).toBe(120);

    const envelope = JSON.parse(String(commands[0]?.[2])) as {
      ts: number;
      id: string;
      payload: unknown;
    };
    expect(typeof envelope.ts).toBe("number");
    expect(typeof envelope.id).toBe("string");
    expect(envelope.payload).toEqual({ checkedInCount: 42 });

    fetchMock.mockRejectedValueOnce(new Error("Redis timeout"));
    await expect(
      broadcaster.publish("event:evt-123", { checkedInCount: 43 })
    ).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });

  it("polls cross-instance updates every 2s and tears down cleanly on last unsubscribe", async () => {
    const remoteEnvelope = JSON.stringify({
      ts: 1_700_000_000_000,
      id: "remote-msg-1",
      payload: { checkedInCount: 7 },
    });

    fetchMock.mockResolvedValue(
      new Response(JSON.stringify([{ result: remoteEnvelope }]), { status: 200 })
    );

    const broadcaster = new UpstashRealtimeBroadcaster();
    const receivedA: unknown[] = [];
    const receivedB: unknown[] = [];

    const unsubA = broadcaster.subscribe("event:evt-99", (payload) => {
      receivedA.push(payload);
    });
    const unsubB = broadcaster.subscribe("event:evt-99", (payload) => {
      receivedB.push(payload);
    });

    await vi.advanceTimersByTimeAsync(2_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(receivedA).toEqual([{ checkedInCount: 7 }]);
    expect(receivedB).toEqual([{ checkedInCount: 7 }]);

    // Next poll sees the same ts+id and does not duplicate delivery
    await vi.advanceTimersByTimeAsync(2_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(receivedA).toHaveLength(1);

    // Unsubscribing one listener keeps polling for the remaining listener
    unsubA();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Unsubscribing the last listener stops the interval cleanly
    unsubB();
    await vi.advanceTimersByTimeAsync(6_000);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
