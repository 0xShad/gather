export type QueueJob =
  | {
      type: "email.confirmation";
      payload: {
        to: string;
        eventId: string;
        registrationId: string;
        attendeeName?: string;
      };
    }
  | {
      type: "export.attendees";
      payload: {
        eventId: string;
        organizationId: string;
        requestedByUserId: string;
      };
    }
  | {
      type: "certificate.generate";
      payload: {
        eventId: string;
        registrationId: string;
        attendeeUserId: string;
      };
    };

export type QueueJobType = QueueJob["type"];

export interface EnqueueOptions {
  delaySeconds?: number;
  deduplicationId?: string;
  retries?: number;
}

export interface EnqueueResult {
  messageId: string;
  provider: "qstash" | "dev-fallback";
}

export interface QueueProviderStatus {
  provider: "qstash" | "dev-fallback";
  durable: boolean;
  pendingJobs?: number;
  deadLetterCount?: number;
}

export interface QueueProvider {
  enqueue(job: QueueJob, options?: EnqueueOptions): Promise<EnqueueResult>;
  getStatus?(): QueueProviderStatus;
}

/**
 * Durable HTTP queue adapter backed by Upstash QStash REST API.
 * Uses built-in `fetch` with zero extra npm dependencies.
 */
export class QStashQueueProvider implements QueueProvider {
  private readonly token: string;
  private readonly callbackBaseUrl: string;
  private readonly qstashBaseUrl: string;

  constructor(
    token: string,
    callbackBaseUrl: string,
    qstashBaseUrl = "https://qstash.upstash.io/v2"
  ) {
    this.token = token;
    this.callbackBaseUrl = callbackBaseUrl.replace(/\/+$/, "");
    this.qstashBaseUrl = qstashBaseUrl.replace(/\/+$/, "");
  }

  async enqueue(job: QueueJob, options?: EnqueueOptions): Promise<EnqueueResult> {
    const destination = `${this.callbackBaseUrl}/api/v1/internal/jobs/${encodeURIComponent(job.type)}`;
    const publishUrl = `${this.qstashBaseUrl}/publish/${destination}`;

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.token}`,
      "Content-Type": "application/json",
    };

    if (options?.delaySeconds !== undefined && options.delaySeconds > 0) {
      headers["Upstash-Delay"] = `${Math.floor(options.delaySeconds)}s`;
    }
    if (options?.deduplicationId) {
      headers["Upstash-Deduplication-Id"] = options.deduplicationId;
    }
    if (options?.retries !== undefined) {
      headers["Upstash-Retries"] = String(Math.max(0, Math.floor(options.retries)));
    }

    const response = await fetch(publishUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(job),
    });

    if (!response.ok) {
      throw new Error(`QStash publish failed with status ${response.status}.`);
    }

    const body = (await response.json()) as { messageId?: string };
    return {
      messageId: body.messageId ?? `qstash-${Date.now()}`,
      provider: "qstash",
    };
  }

  getStatus(): QueueProviderStatus {
    return {
      provider: "qstash",
      durable: true,
    };
  }
}

export type DevQueueHandler<T extends QueueJob = QueueJob> = (job: T) => Promise<void> | void;

export interface DevDeadLetterEntry {
  job: QueueJob;
  attempts: number;
  error: unknown;
  failedAt: string;
}

export interface DevFallbackQueueOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  onDeadLetter?: (entry: DevDeadLetterEntry) => void;
}

/**
 * Non-durable in-process development fallback queue with exponential-backoff retries.
 *
 * WARNING: Per `docs/06_FREE_DEPLOYMENT_PLAN.md`, this provider is NOT durable across
 * process restarts or serverless invocations. Configure `QSTASH_TOKEN` and
 * `QSTASH_CALLBACK_BASE_URL` in production for durable background job delivery.
 */
export class DevFallbackQueueProvider implements QueueProvider {
  private readonly handlers = new Map<QueueJobType, DevQueueHandler>();
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly onDeadLetter?: (entry: DevDeadLetterEntry) => void;
  private pendingJobs = 0;
  private deadLetterCount = 0;
  private sequence = 0;

  constructor(options: DevFallbackQueueOptions = {}) {
    this.maxRetries = options.maxRetries ?? 3;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.onDeadLetter = options.onDeadLetter;
  }

  registerHandler<T extends QueueJobType>(
    type: T,
    handler: DevQueueHandler<Extract<QueueJob, { type: T }>>
  ): void {
    this.handlers.set(type, handler as DevQueueHandler);
  }

  async enqueue(job: QueueJob, options?: EnqueueOptions): Promise<EnqueueResult> {
    const messageId = `dev-${++this.sequence}`;
    const maxRetries = options?.retries ?? this.maxRetries;
    const initialDelayMs =
      options?.delaySeconds && options.delaySeconds > 0 ? options.delaySeconds * 1000 : 0;

    this.pendingJobs += 1;

    setTimeout(() => {
      void this.executeWithRetries(job, maxRetries);
    }, initialDelayMs);

    return {
      messageId,
      provider: "dev-fallback",
    };
  }

  getStatus(): QueueProviderStatus {
    return {
      provider: "dev-fallback",
      durable: false,
      pendingJobs: this.pendingJobs,
      deadLetterCount: this.deadLetterCount,
    };
  }

  private async executeWithRetries(job: QueueJob, maxRetries: number): Promise<void> {
    let attempt = 0;

    try {
      while (true) {
        attempt += 1;
        try {
          const handler = this.handlers.get(job.type);
          if (handler) {
            await handler(job);
          } else if (process.env.NODE_ENV !== "test") {
            console.info(`[DevFallbackQueueProvider] no handler registered for ${job.type}`);
          }
          return;
        } catch (error) {
          if (attempt > maxRetries) {
            this.deadLetterCount += 1;
            const entry: DevDeadLetterEntry = {
              job,
              attempts: attempt,
              error,
              failedAt: new Date().toISOString(),
            };
            if (this.onDeadLetter) {
              this.onDeadLetter(entry);
            } else if (process.env.NODE_ENV !== "test") {
              console.error(
                `[DevFallbackQueueProvider] dead-letter job=${job.type} attempts=${attempt}`,
                error
              );
            }
            return;
          }

          const delayMs = this.baseDelayMs * Math.pow(2, attempt - 1);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    } finally {
      this.pendingJobs = Math.max(0, this.pendingJobs - 1);
    }
  }
}

let defaultDevQueueProvider: DevFallbackQueueProvider | null = null;

export function getQueueProvider(): QueueProvider {
  const token = process.env.QSTASH_TOKEN?.trim();
  const callbackBaseUrl = process.env.QSTASH_CALLBACK_BASE_URL?.trim();

  if (token && callbackBaseUrl) {
    return new QStashQueueProvider(token, callbackBaseUrl);
  }

  if (!defaultDevQueueProvider) {
    defaultDevQueueProvider = new DevFallbackQueueProvider();
  }
  return defaultDevQueueProvider;
}
