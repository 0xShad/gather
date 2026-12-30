"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { getMe, type User } from "@/lib/api-client";
import { Skeleton } from "@/components/ui/skeleton";

const UserContext = React.createContext<User | null>(null);
export const useUser = () => React.useContext(UserContext);

/** Client-side session gate: loads /me, redirects to /login?next=... when unauthenticated. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = React.useRef(pathname);
  pathnameRef.current = pathname;

  const [user, setUser] = React.useState<User | null>(null);
  const [failed, setFailed] = React.useState<string | null>(null);

  React.useEffect(() => {
    const ctrl = new AbortController();
    getMe(ctrl.signal)
      .then(setUser)
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return;
        const err = e as { status?: number; message?: string };
        if (err.status === 401) {
          router.replace(`/login?next=${encodeURIComponent(pathnameRef.current)}`);
        } else {
          setFailed(err.message ?? "Unable to load your session.");
        }
      });
    return () => ctrl.abort();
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
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : fallback;
}
