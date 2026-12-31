import { isRedisConfigured, UpstashRateLimitStore } from "@/server/adapters/redis";
import { errorResponse } from "./http";

export interface RateLimitConsumeResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export interface RateLimitStore {
  consume(key: string, limit: number, windowMs: number): Promise<RateLimitConsumeResult>;
}

export interface RateLimitPolicy {
  limit: number;
  windowMs: number;
}

export const RATE_LIMIT_POLICIES = {
  auth: { limit: 20, windowMs: 60_000 },
  registration: { limit: 30, windowMs: 60_000 },
  ticketVerify: { limit: 60, windowMs: 60_000 },
  checkIn: { limit: 120, windowMs: 60_000 },
  export: { limit: 10, windowMs: 60_000 },
  upload: { limit: 20, windowMs: 60_000 },
} as const satisfies Record<string, RateLimitPolicy>;

export type RateLimitPolicyName = keyof typeof RATE_LIMIT_POLICIES;

interface WindowEntry {
  count: number;
  resetAt: number;
}

/**
 * In-memory fixed-window rate limit store for local development and single-instance deployments.
 *
 * NOTE: Multi-instance / serverless production deployments should plug in a shared
 * distributed store (e.g. Redis / Upstash) implementing `RateLimitStore` so limits
 * are enforced consistently across all instances.
 */
export class InMemoryRateLimitStore implements RateLimitStore {
  private readonly entries = new Map<string, WindowEntry>();
  private lastPruneAt = Date.now();
  private readonly pruneIntervalMs: number;

  constructor(pruneIntervalMs = 60_000) {
    this.pruneIntervalMs = pruneIntervalMs;
  }

  async consume(key: string, limit: number, windowMs: number): Promise<RateLimitConsumeResult> {
    const now = Date.now();
    this.pruneIfNeeded(now);

    const existing = this.entries.get(key);
    if (!existing || now >= existing.resetAt) {
      const resetAt = now + windowMs;
      this.entries.set(key, { count: 1, resetAt });
      return {
        allowed: true,
        remaining: Math.max(0, limit - 1),
        resetAt,
      };
    }

    if (existing.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: existing.resetAt,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, limit - existing.count),
      resetAt: existing.resetAt,
    };
  }

  clear(): void {
    this.entries.clear();
  }

  private pruneIfNeeded(now: number): void {
    if (now - this.lastPruneAt < this.pruneIntervalMs) {
      return;
    }
    this.lastPruneAt = now;
    for (const [key, entry] of this.entries.entries()) {
      if (now >= entry.resetAt) {
        this.entries.delete(key);
      }
    }
  }
}

export const defaultRateLimitStore = new InMemoryRateLimitStore();
let upstashRateLimitStore: UpstashRateLimitStore | null = null;

export function getDefaultRateLimitStore(): RateLimitStore {
  if (isRedisConfigured()) {
    if (!upstashRateLimitStore) {
      upstashRateLimitStore = new UpstashRateLimitStore({
        fallbackStore: defaultRateLimitStore,
      });
    }
    return upstashRateLimitStore;
  }

  return defaultRateLimitStore;
}

export function resetRateLimitStore(): void {
  defaultRateLimitStore.clear();
  upstashRateLimitStore = null;
}

export function getClientIdentifier(request: Request): string {
  const vercelForwardedFor = request.headers.get("x-vercel-forwarded-for");
  if (vercelForwardedFor) {
    const firstIp = vercelForwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
}

export interface RateLimitCheckResult {
  allowed: boolean;
  headers: {
    "X-RateLimit-Limit": string;
    "X-RateLimit-Remaining": string;
    "X-RateLimit-Reset": string;
    "Retry-After"?: string;
  };
  response?: Response;
}

export async function checkRateLimit(
  request: Request,
  policyName: RateLimitPolicyName,
  scopeKey?: string,
  store: RateLimitStore = getDefaultRateLimitStore()
): Promise<RateLimitCheckResult> {
  const policy = RATE_LIMIT_POLICIES[policyName];

  const isProductionOrVercel = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);

  if (!isProductionOrVercel && process.env.DISABLE_RATE_LIMIT === "true") {
    const resetSeconds = Math.ceil((Date.now() + policy.windowMs) / 1000);
    return {
      allowed: true,
      headers: {
        "X-RateLimit-Limit": String(policy.limit),
        "X-RateLimit-Remaining": String(policy.limit),
        "X-RateLimit-Reset": String(resetSeconds),
      },
    };
  }

  const clientIp = getClientIdentifier(request);
  const key = scopeKey ? `${policyName}:${scopeKey}:${clientIp}` : `${policyName}:${clientIp}`;

  const result = await store.consume(key, policy.limit, policy.windowMs);
  const resetSeconds = Math.ceil(result.resetAt / 1000);

  const headers: RateLimitCheckResult["headers"] = {
    "X-RateLimit-Limit": String(policy.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(resetSeconds),
  };

  if (!result.allowed) {
    const retryAfterSeconds = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
    headers["Retry-After"] = String(retryAfterSeconds);

    return {
      allowed: false,
      headers,
      response: errorResponse("RATE_LIMITED", "Too many requests. Please try again later.", {
        status: 429,
        request,
        headers,
      }),
    };
  }

  return {
    allowed: true,
    headers,
  };
}
