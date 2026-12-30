import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRequestLogger, logger, redactContext } from "../logger";

describe("logger", () => {
  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("outputs single-line JSON with timestamp, level, message, and context", () => {
    logger.info("User signed in", { userId: "usr_123", orgId: "org_456" });

    expect(console.info).toHaveBeenCalledTimes(1);
    const raw = (console.info as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as string;
    const parsed = JSON.parse(raw);

    expect(parsed.level).toBe("info");
    expect(parsed.message).toBe("User signed in");
    expect(parsed.userId).toBe("usr_123");
    expect(parsed.orgId).toBe("org_456");
    expect(typeof parsed.timestamp).toBe("string");
  });

  it("deeply redacts sensitive keys across nested objects and arrays", () => {
    const context = {
      token: "tok_123",
      user: {
        password: "my-password",
        apiKey: "key_abc",
        api_key: "key_def",
        nested: {
          privateKey: "-----BEGIN PRIVATE KEY-----",
          encrypted_token: "enc_xyz",
          safeField: "visible",
        },
      },
      headers: [{ authorization: "Bearer secret", cookie: "session=abc" }, { "x-custom": "ok" }],
      clientSecret: "sec_999",
    };

    const redacted = redactContext(context) as Record<string, unknown>;
    expect(redacted.token).toBe("[REDACTED]");
    expect(redacted.clientSecret).toBe("[REDACTED]");

    const user = redacted.user as Record<string, unknown>;
    expect(user.password).toBe("[REDACTED]");
    expect(user.apiKey).toBe("[REDACTED]");
    expect(user.api_key).toBe("[REDACTED]");

    const nested = user.nested as Record<string, unknown>;
    expect(nested.privateKey).toBe("[REDACTED]");
    expect(nested.encrypted_token).toBe("[REDACTED]");
    expect(nested.safeField).toBe("visible");

    const headers = redacted.headers as Array<Record<string, unknown>>;
    expect(headers[0]?.authorization).toBe("[REDACTED]");
    expect(headers[0]?.cookie).toBe("[REDACTED]");
    expect(headers[1]?.["x-custom"]).toBe("ok");
  });

  it("handles circular references safely without throwing", () => {
    const circular: Record<string, unknown> = { name: "node", secret: "top-secret" };
    circular.self = circular;

    logger.warn("Circular object logged", { data: circular });

    expect(console.warn).toHaveBeenCalledTimes(1);
    const raw = (console.warn as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as string;
    const parsed = JSON.parse(raw);

    expect(parsed.level).toBe("warn");
    expect(parsed.data.name).toBe("node");
    expect(parsed.data.secret).toBe("[REDACTED]");
    expect(parsed.data.self).toBe("[Circular]");
  });

  it("includes requestId when using createRequestLogger", () => {
    const reqLogger = createRequestLogger("req_abc_123");
    reqLogger.error("Something failed", { action: "checkout", token: "secret-tok" });

    expect(console.error).toHaveBeenCalledTimes(1);
    const raw = (console.error as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as string;
    const parsed = JSON.parse(raw);

    expect(parsed.level).toBe("error");
    expect(parsed.requestId).toBe("req_abc_123");
    expect(parsed.action).toBe("checkout");
    expect(parsed.token).toBe("[REDACTED]");
  });
});
