"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EventForm } from "@/components/events/event-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createEvent, type CreateEventInput } from "@/lib/events-client";

export default function NewOrgEventPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const router = useRouter();

  async function handleCreate(input: CreateEventInput) {
    const created = await createEvent(orgId, input);
    router.push(`/orgs/${orgId}/events/${created.id}/edit`);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href={`/orgs/${orgId}/events`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to events
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Create Draft Event
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure your event details. You can review and publish it when ready.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Event details</CardTitle>
        </CardHeader>
        <CardContent>
          <EventForm submitLabel="Create Draft Event" onSubmit={handleCreate} />
        </CardContent>
      </Card>
    </div>
  );
}
