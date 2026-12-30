"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { AUTH_USER_HINT_KEY, clearSessionHints, getMe, type User } from "@/lib/api-client";
import { peekCache, subscribeCache } from "@/lib/client-cache";
import { Skeleton } from "@/components/ui/skeleton";

const UserContext = React.createContext<User | null>(null);
export const useUser = () => React.useContext(UserContext);

function unwrapMe(raw: User | { user: User }): User {
  return raw && typeof raw === "object" && "user" in raw ? raw.user : raw;
}

function readCachedUser(): User | null {
  const cached = peekCache<User | { user: User }>("/api/v1/me");
  return cached ? unwrapMe(cached.data) : null;
}

function readSessionUserHint(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(AUTH_USER_HINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<User> | null;
    if (parsed && typeof parsed.id === "string" && typeof parsed.email === "string") {
      return {
        id: parsed.id,
        email: parsed.email,
        name: parsed.name ?? null,
        image: parsed.image ?? null,
        createdAt: parsed.createdAt,
      };
    }
  } catch {
    // Ignore invalid storage payload.
  }
  return null;
}

function writeSessionUserHint(user: User): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      AUTH_USER_HINT_KEY,
      JSON.stringify({
        id: user.id,
        email: user.email,
        name: user.name ?? null,
        image: user.image ?? null,
        createdAt: user.createdAt,
      })
    );
  } catch {
    // Ignore storage access errors.
  }
}

/** Client-side session gate: loads /me, redirects to /login?next=... when unauthenticated. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = React.useRef(pathname);
  pathnameRef.current = pathname;

  const [user, setUser] = React.useState<User | null>(() => readCachedUser());
  const [failed, setFailed] = React.useState<string | null>(null);

  React.useEffect(() => {
    const ctrl = new AbortController();

    if (!user) {
      const hint = readSessionUserHint();
      if (hint) {
        setUser(hint);
      }
    }

    const unsub = subscribeCache<User | { user: User }>("/api/v1/me", (raw) => {
      const nextUser = unwrapMe(raw);
      setUser(nextUser);
      writeSessionUserHint(nextUser);
    });

    getMe(ctrl.signal)
      .then((nextUser) => {
        setUser(nextUser);
        writeSessionUserHint(nextUser);
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return;
        const err = e as { status?: number; message?: string };
        if (err.status === 401) {
          clearSessionHints();
          router.replace(`/login?next=${encodeURIComponent(pathnameRef.current)}`);
        } else {
          setFailed(err.message ?? "Unable to load your session.");
        }
      });
    return () => {
      ctrl.abort();
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  if (failed) {
    return (
      <div role="alert" className="mx-auto max-w-md p-8 text-center text-sm text-red-700">
        {failed}
      </div>
    );
  }
  if (!user) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-8" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }
  return <UserContext.Provider value={user}>{children}</UserContext.Provider>;
}

export function safeNext(next: string | null, fallback: string): string {
  return next &&
    next.startsWith("/") &&
    !next.startsWith("//") &&
    !next.startsWith("/\\") &&
    !/[\t\r\n\\]/.test(next)
    ? next
    : fallback;
}
