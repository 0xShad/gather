import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  AUTH_GUEST_ONLY_PATHS,
  config,
  isGuestOnlyPath,
  isProtectedPath,
  middleware,
  sanitizeNextPath,
} from "@/middleware";

function makeRequest(url: string, cookies?: Record<string, string>) {
  const headers = new Headers();
  if (cookies) {
    const cookieHeader = Object.entries(cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
    headers.set("cookie", cookieHeader);
  }
  return new NextRequest(url, { headers });
}

describe("auth middleware", () => {
  it("configures matcher for guest-only auth routes and protected route prefixes", () => {
    expect(AUTH_GUEST_ONLY_PATHS).toEqual(["/", "/login", "/signup"]);
    expect(config.matcher).toEqual([
      "/",
      "/login",
      "/signup",
      "/orgs/:path*",
      "/onboarding/:path*",
      "/me/:path*",
    ]);
  });

  it("identifies guest-only paths accurately", () => {
    expect(isGuestOnlyPath("/")).toBe(true);
    expect(isGuestOnlyPath("/login")).toBe(true);
    expect(isGuestOnlyPath("/signup")).toBe(true);

    expect(isGuestOnlyPath("/events")).toBe(false);
    expect(isGuestOnlyPath("/orgs")).toBe(false);
    expect(isGuestOnlyPath("/login/reset")).toBe(false);
  });

  it("identifies protected paths accurately", () => {
    expect(isProtectedPath("/orgs")).toBe(true);
    expect(isProtectedPath("/orgs/org_123/events")).toBe(true);
    expect(isProtectedPath("/onboarding")).toBe(true);
    expect(isProtectedPath("/me/registrations")).toBe(true);

    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/events")).toBe(false);
    expect(isProtectedPath("/login")).toBe(false);
    expect(isProtectedPath("/privacy")).toBe(false);
    expect(isProtectedPath("/organizations")).toBe(false);
  });

  it("sanitizes next path against open redirects", () => {
    expect(sanitizeNextPath("/orgs/123")).toBe("/orgs/123");
    expect(sanitizeNextPath("/me/registrations?tab=past")).toBe("/me/registrations?tab=past");
    expect(sanitizeNextPath("//evil.com")).toBe("/orgs");
    expect(sanitizeNextPath("/\\evil.com")).toBe("/orgs");
    expect(sanitizeNextPath("/orgs\\evil.com")).toBe("/orgs");
    expect(sanitizeNextPath("/orgs\tevil")).toBe("/orgs");
    expect(sanitizeNextPath("/orgs\revil")).toBe("/orgs");
    expect(sanitizeNextPath("/orgs\nevil")).toBe("/orgs");
    expect(sanitizeNextPath("https://evil.com")).toBe("/orgs");
    expect(sanitizeNextPath(null)).toBe("/orgs");
  });

  it("redirects unauthenticated requests on /orgs to /login?next=...", () => {
    const req = makeRequest("https://gather.example/orgs/org_1/events?status=PUBLISHED");
    const res = middleware(req);

    expect(res.status).toBe(307);
    const location = res.headers.get("location");
    expect(location).toBe(
      "https://gather.example/login?next=%2Forgs%2Forg_1%2Fevents%3Fstatus%3DPUBLISHED"
    );
  });

  it("redirects unauthenticated requests on /onboarding and /me/registrations", () => {
    const onboardingRes = middleware(makeRequest("https://gather.example/onboarding"));
    expect(onboardingRes.status).toBe(307);
    expect(onboardingRes.headers.get("location")).toBe(
      "https://gather.example/login?next=%2Fonboarding"
    );

    const meRes = middleware(makeRequest("https://gather.example/me/registrations"));
    expect(meRes.status).toBe(307);
    expect(meRes.headers.get("location")).toBe(
      "https://gather.example/login?next=%2Fme%2Fregistrations"
    );
  });

  it("allows authenticated requests with dev session cookie", () => {
    const req = makeRequest("https://gather.example/orgs/org_1", {
      "better-auth.session_token": "tok_dev_123",
    });
    const res = middleware(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("allows authenticated requests with __Secure- production session cookie", () => {
    const req = makeRequest("https://gather.example/me/registrations", {
      "__Secure-better-auth.session_token": "tok_prod_456",
    });
    const res = middleware(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("rejects empty session cookie values", () => {
    const req = makeRequest("https://gather.example/orgs", {
      "better-auth.session_token": "   ",
    });
    const res = middleware(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://gather.example/login?next=%2Forgs");
  });

  it("passes through public and guest-only routes without session cookie", () => {
    for (const path of ["/", "/login", "/signup", "/events"]) {
      const req = makeRequest(`https://gather.example${path}`);
      const res = middleware(req);

      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    }
  });

  it("redirects authenticated requests on /, /login, and /signup to /orgs", () => {
    for (const path of ["/", "/login", "/signup"]) {
      const req = makeRequest(`https://gather.example${path}`, {
        "better-auth.session_token": "tok_dev_123",
      });
      const res = middleware(req);

      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("https://gather.example/orgs");
    }
  });

  it("redirects authenticated requests with __Secure- cookie on /login to /orgs", () => {
    const req = makeRequest("https://gather.example/login?next=%2Forgs", {
      "__Secure-better-auth.session_token": "tok_prod_456",
    });
    const res = middleware(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://gather.example/orgs");
  });

  it("does not redirect guest-only routes when session cookie is whitespace-only", () => {
    const req = makeRequest("https://gather.example/", {
      "better-auth.session_token": "   ",
    });
    const res = middleware(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });
});
