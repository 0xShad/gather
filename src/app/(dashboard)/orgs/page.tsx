"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { listOrganizations, type Organization } from "@/lib/api-client";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

export default function OrgsPage() {
  const router = useRouter();
  const [orgs, setOrgs] = React.useState<Organization[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    const ctrl = new AbortController();
    listOrganizations(ctrl.signal)
      .then((list) => {
        const first = list[0];
        if (first) router.replace(`/orgs/${first.id}`);
        else setOrgs(list);
      })
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setError((e as Error).message);
      });
    return () => ctrl.abort();
  }, [router, attempt]);

  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      {error ? (
        <div className="space-y-3">
          <Alert kind="error" title="Could not load organizations">
            {error}
          </Alert>
          <Button
            variant="outline"
            onClick={() => {
              setError(null);
              setAttempt((a) => a + 1);
            }}
          >
            Retry
          </Button>
        </div>
      ) : orgs === null ? (
        <div aria-busy="true" aria-label="Loading organizations" className="space-y-3">
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        <EmptyState
          icon={<Building2 className="h-10 w-10" aria-hidden="true" />}
          title="You don’t belong to an organization yet"
          description="Create one to start managing events, or accept an invitation sent to your email."
          action={
            <Link href="/onboarding" className={buttonClasses("primary")}>
              Create organization
            </Link>
          }
        />
      )}
    </main>
  );
}
