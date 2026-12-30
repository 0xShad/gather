"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError, acceptInvitation, getMe } from "@/lib/api-client";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type State =
  | { kind: "loading" }
  | { kind: "invalid"; message: string }
  | { kind: "expired"; message: string }
  | { kind: "error"; message: string }
  | { kind: "success"; orgId: string | null };

const TITLES = {
  expired: "Invitation expired",
  invalid: "Invalid invitation",
  error: "Something went wrong",
} as const;

export function AcceptInvitation() {
  const router = useRouter();
  const token = useSearchParams().get("token");
  const [state, setState] = React.useState<State>({ kind: "loading" });

  React.useEffect(() => {
    if (!token) {
      setState({ kind: "invalid", message: "This invitation link is missing its token." });
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        await getMe();
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 401) {
          const back = `/invitations/accept?token=${encodeURIComponent(token)}`;
          router.replace(`/login?next=${encodeURIComponent(back)}`);
          return;
        }
        setState({ kind: "error", message: (e as Error).message });
        return;
      }
      try {
        const res = await acceptInvitation(token);
        if (!cancelled) setState({ kind: "success", orgId: res?.organizationId ?? null });
      } catch (e) {
        if (cancelled) return;
        const err = e as ApiError;
        const code = err.code ?? "";
        if (code.includes("EXPIRED")) {
          setState({
            kind: "expired",
            message: "This invitation has expired. Ask an admin to send a new one.",
          });
        } else if (code.includes("INVALID") || code.includes("NOT_FOUND") || err.status === 404) {
          setState({
            kind: "invalid",
            message: "This invitation link is invalid or has already been used.",
          });
        } else {
          setState({ kind: "error", message: err.message });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Organization invitation</CardTitle>
          <CardDescription>Joining your new team on Gather.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {state.kind === "loading" ? (
            <div aria-busy="true" aria-label="Accepting invitation" className="space-y-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-5 w-1/2" />
            </div>
          ) : state.kind === "success" ? (
            <>
              <Alert kind="success" title="Invitation accepted">
                You’ve joined the organization.
              </Alert>
              <Link
                href={state.orgId ? `/orgs/${state.orgId}` : "/orgs"}
                className={buttonClasses("primary", "md", "w-full")}
              >
                Go to organization
              </Link>
            </>
          ) : (
            <>
              <Alert kind="error" title={TITLES[state.kind]}>
                {state.message}
              </Alert>
              <Link href="/orgs" className={buttonClasses("outline", "md", "w-full")}>
                Go to dashboard
              </Link>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
