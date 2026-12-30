"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CalendarPlus, UserPlus } from "lucide-react";
import { getOrganization, type Organization } from "@/lib/api-client";
import { Alert } from "@/components/ui/alert";
import { RoleBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function OrgOverviewPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const [org, setOrg] = React.useState<Organization | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    const ctrl = new AbortController();
    getOrganization(orgId, ctrl.signal)
      .then(setOrg)
      .catch((e: unknown) => !ctrl.signal.aborted && setError((e as Error).message));
    return () => ctrl.abort();
  }, [orgId, attempt]);

  if (error) {
    return (
      <div className="space-y-3">
        <Alert kind="error" title="Could not load organization">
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
    );
  }
  if (!org) {
    return (
      <div aria-busy="true" aria-label="Loading organization" className="space-y-4">
        <Skeleton className="h-9 w-1/3" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-slate-900">{org.name}</h1>
          {org.role ? <RoleBadge role={org.role} /> : null}
        </div>
        <p className="mt-1 text-sm text-slate-600">{org.description || `gather/${org.slug}`}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-indigo-600" aria-hidden="true" /> Invite your team
            </CardTitle>
            <CardDescription>Add organizers and check-in staff.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href={`/orgs/${org.id}/members`}
              className="text-sm font-medium text-indigo-700 hover:underline"
            >
              Manage members →
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarPlus className="h-5 w-5 text-emerald-600" aria-hidden="true" /> Events
            </CardTitle>
            <CardDescription>
              Create, publish, and manage events, attendance, and QR check-in.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Link href={`/orgs/${org.id}/events/new`} className={buttonClasses("primary", "sm")}>
              Create event
            </Link>
            <Link
              href={`/orgs/${org.id}/events`}
              className="text-sm font-medium text-indigo-700 hover:underline"
            >
              Manage events →
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
