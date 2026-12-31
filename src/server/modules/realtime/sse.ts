import { z } from "zod";
import { isRedisConfigured, UpstashRealtimeBroadcaster } from "@/server/adapters/redis";
import { prisma } from "@/server/db/prisma";
import { requireOrgMembership } from "@/server/modules/organizations/rbac";
import { NotFoundError } from "@/server/modules/organizations/errors";

const uuidSchema = z.string().uuid();

export interface EventAttendanceSnapshot {
  eventId: string;
  totalRegistrations: number;
  checkedInCount: number;
  capacity: number | null;
  updatedAt: string;
}

export type RealtimeHandler = (payload: unknown) => void;

/**
 * Pub/sub broadcaster interface for real-time event updates.
 *
 * NOTE: The default `InMemoryRealtimeBroadcaster` is single-instance only.
 * Multi-instance deployments (e.g. serverless or horizontally scaled containers)
 * should plug in a Redis pub/sub adapter implementing this interface.
 */
export interface RealtimeBroadcaster {
  publish(channel: string, payload: unknown): Promise<void> | void;
  subscribe(channel: string, handler: RealtimeHandler): () => void;
}

/**
 * In-process single-instance broadcaster.
 * Multi-instance deployments should replace this with a Redis pub/sub adapter.
 */
export class InMemoryRealtimeBroadcaster implements RealtimeBroadcaster {
  private readonly channels = new Map<string, Set<RealtimeHandler>>();

  publish(channel: string, payload: unknown): void {
    const handlers = this.channels.get(channel);
    if (!handlers) return;

    for (const handler of handlers) {
      try {
        handler(payload);
      } catch {
        // Isolate subscriber errors so one failing listener does not break others.
      }
    }
  }

  subscribe(channel: string, handler: RealtimeHandler): () => void {
    let handlers = this.channels.get(channel);
    if (!handlers) {
      handlers = new Set();
      this.channels.set(channel, handlers);
    }
    handlers.add(handler);

    return () => {
      const current = this.channels.get(channel);
      if (!current) return;
      current.delete(handler);
      if (current.size === 0) {
        this.channels.delete(channel);
      }
    };
  }
}

const inMemoryBroadcaster = new InMemoryRealtimeBroadcaster();
let upstashBroadcaster: UpstashRealtimeBroadcaster | null = null;

export function getRealtimeBroadcaster(): RealtimeBroadcaster {
  if (isRedisConfigured()) {
    if (!upstashBroadcaster) {
      upstashBroadcaster = new UpstashRealtimeBroadcaster();
    }
    return upstashBroadcaster;
  }

  return inMemoryBroadcaster;
}

/**
 * Formats an SSE message according to the Server-Sent Events specification.
 */
export function formatSseEvent(event: string, data: unknown, id?: string): string {
  const lines: string[] = [`event: ${event}`];
  if (id !== undefined) {
    lines.push(`id: ${id}`);
  }

  const serialized = typeof data === "string" ? data : JSON.stringify(data);
  for (const line of serialized.split(/\r?\n/)) {
    lines.push(`data: ${line}`);
  }

  return `${lines.join("\n")}\n\n`;
}

export async function getEventAttendanceSnapshot(
  eventId: string,
  capacity: number | null
): Promise<EventAttendanceSnapshot> {
  const [totalRegistrations, checkedInCount] = await Promise.all([
    prisma.registration.count({
      where: {
        eventId,
        status: { not: "CANCELED" },
      },
    }),
    prisma.checkIn.count({
      where: { eventId },
    }),
  ]);

  return {
    eventId,
    totalRegistrations,
    checkedInCount,
    capacity,
    updatedAt: new Date().toISOString(),
  };
}

export interface CreateEventAttendanceStreamOptions {
  userId: string;
  eventId: string;
  signal: AbortSignal;
  heartbeatIntervalMs?: number;
  snapshotIntervalMs?: number;
  maxDurationMs?: number;
  broadcaster?: RealtimeBroadcaster;
}

export async function createEventAttendanceStream(
  options: CreateEventAttendanceStreamOptions
): Promise<ReadableStream<Uint8Array>> {
  const {
    userId,
    eventId,
    signal,
    heartbeatIntervalMs = 25_000,
    snapshotIntervalMs = 15_000,
    maxDurationMs = 50_000,
    broadcaster = getRealtimeBroadcaster(),
  } = options;

  if (!uuidSchema.safeParse(eventId).success) {
    throw new NotFoundError("Event not found.");
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      organizationId: true,
      capacity: true,
    },
  });

  if (!event) {
    throw new NotFoundError("Event not found.");
  }

  await requireOrgMembership(userId, event.organizationId, ["OWNER", "ADMIN", "ORGANIZER"]);

  const initialSnapshot = await getEventAttendanceSnapshot(event.id, event.capacity);
  const encoder = new TextEncoder();

  let cleanup: (() => void) | null = null;

  return new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const safeEnqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // Stream may already be closed by the consumer.
        }
      };

      safeEnqueue(formatSseEvent("snapshot", initialSnapshot));

      const unsubscribe = broadcaster.subscribe(`event:${event.id}`, (payload) => {
        safeEnqueue(formatSseEvent("update", payload));
      });

      const heartbeatTimer = setInterval(() => {
        safeEnqueue(": ping\n\n");
      }, heartbeatIntervalMs);

      const snapshotTimer = setInterval(() => {
        void getEventAttendanceSnapshot(event.id, event.capacity)
          .then((snapshot) => {
            safeEnqueue(formatSseEvent("snapshot", snapshot));
          })
          .catch(() => {
            // Skip failed periodic refresh; next interval or ping will continue.
          });
      }, snapshotIntervalMs);

      const maxDurationTimer = setTimeout(() => {
        safeEnqueue("retry: 5000\n\n");
        cleanup?.();
      }, maxDurationMs);

      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeatTimer);
        clearInterval(snapshotTimer);
        clearTimeout(maxDurationTimer);
        unsubscribe();
        signal.removeEventListener("abort", onAbort);
        try {
          controller.close();
        } catch {
          // Ignore if already closed.
        }
      };

      const onAbort = () => {
        cleanup?.();
      };

      if (signal.aborted) {
        cleanup();
      } else {
        signal.addEventListener("abort", onAbort, { once: true });
      }
    },
    cancel() {
      cleanup?.();
    },
  });
}
