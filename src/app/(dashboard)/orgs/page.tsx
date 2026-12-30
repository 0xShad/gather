"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building } from "iconoir-react";
import { LAST_ORG_ID_KEY, listOrganizations, type Organization, type Page } from "@/lib/api-client";
import { peekCache } from "@/lib/client-cache";
import { OrgShellSkeleton } from "@/components/layout/org-workspace-skeleton";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

function readCachedOrgs(): Organization[] | null {
  const cached = peekCache<Organization[] | Page<Organization>>("/api/v1/organizations");
  if (!cached) return null;
  return Array.isArray(cached.data) ? cached.data : cached.data.items;
}

export default function OrgsPage() {
  const router = useRouter();
  const [orgs, setOrgs] = React.useState<Organization[] | null>(() => readCachedOrgs());
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    const cachedOrgs = readCachedOrgs();
    let lastOrgId: string | null = null;
    try {
      lastOrgId = window.sessionStorage.getItem(LAST_ORG_ID_KEY);
    } catch {
      lastOrgId = null;
    }

    if (lastOrgId && (!cachedOrgs || cachedOrgs.some((o) => o.id === lastOrgId))) {
      router.replace(`/orgs/${lastOrgId}`);
      return;
    }
    if (cachedOrgs && cachedOrgs[0]) {
      router.replace(`/orgs/${cachedOrgs[0].id}`);
      return;
    }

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

  if (!error && orgs === null) {
    return <OrgShellSkeleton />;
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <Link href="/" className="mb-8 inline-flex items-center gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/gather_icon.png"
          alt="Gather"
          width={24}
          height={24}
          className="h-6 w-6 rounded-[6px] object-cover"
        />
        <span className="text-[18px] font-bold tracking-[-0.03em] text-[var(--ink-primary)]">
          Gather
        </span>
      </Link>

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
      ) : (
        <EmptyState
          icon={<Building className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />}
          title="You don't belong to an organization yet"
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
