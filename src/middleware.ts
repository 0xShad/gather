import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAMES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
] as const;

const PROTECTED_PREFIXES = ["/orgs", "/onboarding", "/me"] as const;
export const AUTH_GUEST_ONLY_PATHS = ["/", "/login", "/signup"] as const;

export function isGuestOnlyPath(pathname: string): boolean {
  return (AUTH_GUEST_ONLY_PATHS as readonly string[]).includes(pathname);
}

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function sanitizeNextPath(next: string | null | undefined, fallback = "/orgs"): string {
  if (!next) return fallback;
  if (/[\t\r\n\\]/.test(next)) return fallback;
  return next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

export function hasSessionCookie(request: NextRequest): boolean {
  return SESSION_COOKIE_NAMES.some((name) => {
    const value = request.cookies.get(name)?.value;
    return typeof value === "string" && value.trim().length > 0;
  });
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const authenticated = hasSessionCookie(request);

  if (authenticated && isGuestOnlyPath(pathname)) {
    return NextResponse.redirect(new URL("/orgs", request.url));
  }

  if (!isProtectedPath(pathname)) {
    return NextResponse.next();
  }

  if (authenticated) {
    return NextResponse.next();
  }

  const nextPath = sanitizeNextPath(`${pathname}${search}`);
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", nextPath);

  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/", "/login", "/signup", "/orgs/:path*", "/onboarding/:path*", "/me/:path*"],
};
