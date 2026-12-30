import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DevFallbackQueueProvider,
  QStashQueueProvider,
  getQueueProvider,
  type DevDeadLetterEntry,
} from "../queue";

describe("DevFallbackQueueProvider", () => {
  it("retries failed jobs with exponential backoff and succeeds when handler recovers", async () => {
    let attempts = 0;
    const deadLetters: DevDeadLetterEntry[] = [];

    const queue = new DevFallbackQueueProvider({
      maxRetries: 2,
      baseDelayMs: 5,
      onDeadLetter: (entry) => deadLetters.push(entry),
    });

    queue.registerHandler("email.confirmation", () => {
      attempts += 1;
      if (attempts < 3) {
        throw new Error("Transient failure");
      }
    });

    const result = await queue.enqueue({
      type: "email.confirmation",
      payload: {
        to: "attendee@example.com",
        eventId: "evt-1",
        registrationId: "reg-1",
      },
    });

    expect(result.provider).toBe("dev-fallback");

    await vi.waitFor(() => {
      expect(attempts).toBe(3);
      expect(queue.getStatus().pendingJobs).toBe(0);
    });

    expect(deadLetters).toHaveLength(0);
  });

  it("moves job to dead-letter callback after exhausting maxRetries", async () => {
    const deadLetters: DevDeadLetterEntry[] = [];

    const queue = new DevFallbackQueueProvider({
      maxRetries: 2,
      baseDelayMs: 5,
      onDeadLetter: (entry) => deadLetters.push(entry),
    });

    queue.registerHandler("export.attendees", () => {
      throw new Error("Permanent failure");
    });

    await queue.enqueue({
      type: "export.attendees",
      payload: {
        eventId: "evt-1",
        organizationId: "org-1",
        requestedByUserId: "user-1",
      },
    });

    await vi.waitFor(() => {
      expect(deadLetters).toHaveLength(1);
    });

    expect(deadLetters[0]?.attempts).toBe(3);
    expect(deadLetters[0]?.job.type).toBe("export.attendees");
    expect(queue.getStatus().deadLetterCount).toBe(1);
  });
});

describe("getQueueProvider", () => {
  const originalToken = process.env.QSTASH_TOKEN;
  const originalBaseUrl = process.env.QSTASH_CALLBACK_BASE_URL;

  afterEach(() => {
    if (originalToken === undefined) {
      delete process.env.QSTASH_TOKEN;
    } else {
      process.env.QSTASH_TOKEN = originalToken;
    }

    if (originalBaseUrl === undefined) {
      delete process.env.QSTASH_CALLBACK_BASE_URL;
    } else {
      process.env.QSTASH_CALLBACK_BASE_URL = originalBaseUrl;
    }
  });

  it("returns DevFallbackQueueProvider when QStash env vars are absent", () => {
    delete process.env.QSTASH_TOKEN;
    delete process.env.QSTASH_CALLBACK_BASE_URL;

    const provider = getQueueProvider();
    expect(provider).toBeInstanceOf(DevFallbackQueueProvider);
    expect(provider.getStatus?.().durable).toBe(false);
  });

  it("returns QStashQueueProvider when QStash env vars are configured", () => {
    process.env.QSTASH_TOKEN = "qstash-test-token";
    process.env.QSTASH_CALLBACK_BASE_URL = "https://gather.example.com";

    const provider = getQueueProvider();
    expect(provider).toBeInstanceOf(QStashQueueProvider);
    expect(provider.getStatus?.().durable).toBe(true);
  });
});
