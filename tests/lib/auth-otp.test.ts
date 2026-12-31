import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, sendVerificationOtp, signInEmail, verifyEmailOtp } from "@/lib/api-client";

const { mockGetEnv } = vi.hoisted(() => ({
  mockGetEnv: vi.fn(() => ({
    RESEND_API_KEY: "re_test_key",
    EMAIL_FROM: "Gather <no-reply@gather.test>",
  })),
}));

vi.mock("@/server/env", () => ({
  getEnv: mockGetEnv,
}));

import { escapeHtml, sendEmailVerificationOtp } from "@/server/adapters/email";

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    })
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("sendEmailVerificationOtp", () => {
  it("escapes HTML special characters safely", () => {
    expect(escapeHtml(`<script>alert("x'&")</script>`)).toBe(
      "&lt;script&gt;alert(&quot;x&#39;&amp;&quot;)&lt;/script&gt;"
    );
  });

  it("sends a branded HTML and plain-text 6-digit OTP email with 10-minute expiry", async () => {
    const fetchMock = mockFetch(200, { id: "email_123" });

    await sendEmailVerificationOtp({
      to: "ada+test@example.com",
      otp: "482910",
      type: "email-verification",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");

    const payload = JSON.parse(init.body as string) as {
      from: string;
      to: string[];
      subject: string;
      html: string;
      text: string;
    };

    expect(payload.from).toBe("Gather <no-reply@gather.test>");
    expect(payload.to).toEqual(["ada+test@example.com"]);
    expect(payload.subject).toBe("Verify your Gather email address");
    expect(payload.html).toContain("482910");
    expect(payload.html).toContain("10 minutes");
    expect(payload.html).toContain("ada+test@example.com");
    expect(payload.text).toContain("Verification code: 482910");
    expect(payload.text).toContain("10 minutes");
  });

  it("escapes untrusted characters in HTML output", async () => {
    const fetchMock = mockFetch(200, { id: "email_456" });

    await sendEmailVerificationOtp({
      to: `"evil"<script>@example.com`,
      otp: "<b>123456</b>",
      type: "email-verification",
    });

    const payload = JSON.parse(fetchMock.mock.calls[0]![1].body as string) as { html: string };
    expect(payload.html).not.toContain("<script>");
    expect(payload.html).not.toContain("<b>123456</b>");
    expect(payload.html).toContain("&lt;b&gt;123456&lt;/b&gt;");
    expect(payload.html).toContain("&quot;evil&quot;&lt;script&gt;@example.com");
  });
});

describe("Email OTP client helpers", () => {
  it("verifyEmailOtp posts email and otp to Better Auth endpoint", async () => {
    const fetchMock = mockFetch(200, { status: true, token: "tok_123" });

    const res = await verifyEmailOtp("ada@example.com", "654321");
    expect(res).toEqual({ status: true, token: "tok_123" });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/auth/email-otp/verify-email");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(JSON.parse(init.body as string)).toEqual({
      email: "ada@example.com",
      otp: "654321",
    });
  });

  it("sendVerificationOtp posts email-verification type to Better Auth endpoint", async () => {
    const fetchMock = mockFetch(200, { success: true });

    const res = await sendVerificationOtp("ada@example.com");
    expect(res).toEqual({ success: true });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/auth/email-otp/send-verification-otp");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(JSON.parse(init.body as string)).toEqual({
      email: "ada@example.com",
      type: "email-verification",
    });
  });

  it("surfaces EMAIL_NOT_VERIFIED errors from signInEmail cleanly", async () => {
    mockFetch(403, { code: "EMAIL_NOT_VERIFIED", message: "Email not verified" });

    const err = await signInEmail({ email: "ada@example.com", password: "Password!1" }).catch(
      (e) => e
    );
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      code: "EMAIL_NOT_VERIFIED",
      status: 403,
      message: "Email not verified",
    });
  });
});
