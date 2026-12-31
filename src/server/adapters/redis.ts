import { randomUUID } from "crypto";
import { getEnv } from "@/server/env";
import type { RealtimeBroadcaster, RealtimeHandler } from "@/server/modules/realtime/sse";
import {
  InMemoryRateLimitStore,
  type RateLimitConsumeResult,
  type RateLimitStore,
} from "@/server/shared/rate-limit";

const DEFAULT_REDIS_TIMEOUT_MS = 2_500;
const DEFAULT_SSE_POLL_INTERVAL_MS = 2_000;
const DEFAULT_SSE_KEY_TTL_SECONDS = 120;

export interface RedisClientConfig {
  url?: string;
  token?: string;
  timeoutMs?: number;
}

export interface RedisPipelineResultItem<T = unknown> {
  result?: T;
  error?: string;
}

function resolveRedisConfig(config?: RedisClientConfig): {
  url: string;
  token: string;
  timeoutMs: number;
} {
  const env = getEnv();
  const url = (config?.url ?? env.UPSTASH_REDIS_REST_URL)?.replace(/\/+$/, "");
  const token = config?.token ?? env.UPSTASH_REDIS_REST_TOKEN;
  const timeoutMs = config?.timeoutMs ?? DEFAULT_REDIS_TIMEOUT_MS;

  if (!url || !token) {
    throw new Error("Upstash Redis is not configured.");
  }

  return { url, token, timeoutMs };
}

/**
 * Returns true when both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set.
 */
export function isRedisConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN);
}

/**
 * Executes a batch of Redis commands via the Upstash REST `/pipeline` endpoint.
 */
export async function redisPipeline(
  commands: Array<Array<string | number>>,
  config?: RedisClientConfig
): Promise<RedisPipelineResultItem[]> {
  const { url, token, timeoutMs } = resolveRedisConfig(config);

  const response = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Upstash Redis pipeline failed with status ${response.status}.`);
  }

  const data: unknown = await response.json();
  if (!Array.isArray(data)) {
    throw new Error("Upstash Redis pipeline returned a non-array response.");
  }

  return data as RedisPipelineResultItem[];
}

export interface UpstashRateLimitStoreOptions extends RedisClientConfig {
  keyPrefix?: string;
  fallbackStore?: RateLimitStore;
}

/**
 * Distributed fixed-window rate limit store backed by Upstash Redis REST.
 * Falls back gracefully to `InMemoryRateLimitStore` on transient Redis errors.
 */
export class UpstashRateLimitStore implements RateLimitStore {
  private readonly keyPrefix: string;
  private readonly config: RedisClientConfig;
  private fallbackStore: RateLimitStore | undefined;

  constructor(options: UpstashRateLimitStoreOptions = {}) {
    this.keyPrefix = options.keyPrefix ?? "gather:ratelimit:";
    this.config = {
      url: options.url,
      token: options.token,
      timeoutMs: options.timeoutMs,
    };
    this.fallbackStore = options.fallbackStore;
  }

  private getFallbackStore(): RateLimitStore {
    if (!this.fallbackStore) {
      this.fallbackStore = new InMemoryRateLimitStore();
    }
    return this.fallbackStore;
  }

  async consume(key: string, limit: number, windowMs: number): Promise<RateLimitConsumeResult> {
    const redisKey = `${this.keyPrefix}${key}`;

    try {
      const results = await redisPipeline(
        [
          ["INCR", redisKey],
          ["PEXPIRE", redisKey, windowMs, "NX"],
          ["PTTL", redisKey],
        ],
        this.config
      );

      const incrItem = results[0];
      if (!incrItem || incrItem.error) {
        throw new Error(incrItem?.error ?? "Missing INCR result from Upstash Redis.");
      }

      const count = Number(incrItem.result);
      if (!Number.isFinite(count) || count < 1) {
        throw new Error("Invalid INCR count returned from Upstash Redis.");
      }

      const pttlRaw = Number(results[2]?.result);
      const ttlMs = Number.isFinite(pttlRaw) && pttlRaw > 0 ? pttlRaw : windowMs;
      const resetAt = Date.now() + ttlMs;

      if (count > limit) {
        return {
          allowed: false,
          remaining: 0,
          resetAt,
        };
      }

      return {
        allowed: true,
        remaining: Math.max(0, limit - count),
        resetAt,
      };
    } catch (error) {
      console.warn(
        "[redis] Rate limit check failed, falling back to in-memory store:",
        error instanceof Error ? error.message : String(error)
      );
      return this.getFallbackStore().consume(key, limit, windowMs);
    }
  }
}

interface RedisSseEnvelope {
  ts: number;
  id: string;
  payload: unknown;
}

interface ChannelSubscriptionState {
  handlers: Set<RealtimeHandler>;
  timer: ReturnType<typeof setInterval>;
  lastSeenKey: string | null;
  inFlight: boolean;
}

export interface UpstashRealtimeBroadcasterOptions extends RedisClientConfig {
  pollIntervalMs?: number;
  ttlSeconds?: number;
}

function toRedisSseKey(channel: string): string {
  const eventId = channel.startsWith("event:") ? channel.slice("event:".length) : channel;
  return `gather:sse:event:${eventId}`;
}

/**
 * Cross-instance SSE broadcaster backed by Upstash Redis REST.
 * Stores the latest event payload with a 120s TTL and polls every 2s only while
 * at least one local SSE client is subscribed to that channel.
 */
export class UpstashRealtimeBroadcaster implements RealtimeBroadcaster {
  private readonly channels = new Map<string, ChannelSubscriptionState>();
  private readonly config: RedisClientConfig;
  private readonly pollIntervalMs: number;
  private readonly ttlSeconds: number;
  private lastPublishedTs = 0;

  constructor(options: UpstashRealtimeBroadcasterOptions = {}) {
    this.config = {
      url: options.url,
      token: options.token,
      timeoutMs: options.timeoutMs,
    };
    this.pollIntervalMs = options.pollIntervalMs ?? DEFAULT_SSE_POLL_INTERVAL_MS;
    this.ttlSeconds = options.ttlSeconds ?? DEFAULT_SSE_KEY_TTL_SECONDS;
  }

  async publish(channel: string, payload: unknown): Promise<void> {
    const ts = Math.max(Date.now(), this.lastPublishedTs + 1);
    this.lastPublishedTs = ts;
    const id = randomUUID();
    const envelope: RedisSseEnvelope = { ts, id, payload };
    const seenKey = `${ts}:${id}`;

    const localState = this.channels.get(channel);
    if (localState) {
      localState.lastSeenKey = seenKey;
      this.deliverToHandlers(localState.handlers, payload);
    }

    try {
      await redisPipeline(
        [["SET", toRedisSseKey(channel), JSON.stringify(envelope), "EX", this.ttlSeconds]],
        this.config
      );
    } catch (error) {
      console.warn(
        "[redis] Failed to publish SSE update:",
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  subscribe(channel: string, handler: RealtimeHandler): () => void {
    let state = this.channels.get(channel);
    if (!state) {
      const timer = setInterval(() => {
        void this.pollChannel(channel);
      }, this.pollIntervalMs);
      timer.unref?.();

      state = {
        handlers: new Set(),
        timer,
        lastSeenKey: null,
        inFlight: false,
      };
      this.channels.set(channel, state);
    }

    state.handlers.add(handler);

    return () => {
      const current = this.channels.get(channel);
      if (!current) return;

      current.handlers.delete(handler);
      if (current.handlers.size === 0) {
        clearInterval(current.timer);
        this.channels.delete(channel);
      }
    };
  }

  private async pollChannel(channel: string): Promise<void> {
    const state = this.channels.get(channel);
    if (!state || state.handlers.size === 0 || state.inFlight) {
      return;
    }

    state.inFlight = true;
    try {
      const results = await redisPipeline([["GET", toRedisSseKey(channel)]], this.config);
      const raw = results[0]?.result;
      if (typeof raw !== "string" || raw.length === 0) {
        return;
      }

      const parsed = JSON.parse(raw) as Partial<RedisSseEnvelope>;
      if (typeof parsed.ts !== "number" || typeof parsed.id !== "string") {
        return;
      }

      const seenKey = `${parsed.ts}:${parsed.id}`;
      if (seenKey === state.lastSeenKey) {
        return;
      }

      state.lastSeenKey = seenKey;
      this.deliverToHandlers(state.handlers, parsed.payload);
    } catch {
      // Transient Redis errors or malformed payloads should not break the poll loop.
    } finally {
      state.inFlight = false;
    }
  }

  private deliverToHandlers(handlers: Set<RealtimeHandler>, payload: unknown): void {
    for (const handler of handlers) {
      try {
        handler(payload);
      } catch {
        // Isolate subscriber errors so one failing listener does not break others.
      }
    }
  }
}
