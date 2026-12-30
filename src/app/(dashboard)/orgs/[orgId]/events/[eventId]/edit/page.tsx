"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { EventForm } from "@/components/events/event-form";
import { EventStatusBadge, EventVisibilityBadge } from "@/components/events/event-status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  cancelEvent,
  getEvent,
  publishEvent,
  updateEvent,
  type CreateEventInput,
  type EventItem,
} from "@/lib/events-client";

export default function EditOrgEventPage() {
  const { orgId, eventId } = useParams<{ orgId: string; eventId: string }>();
  const [event, setEvent] = React.useState<EventItem | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [publishing, setPublishing] = React.useState(false);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [cancelling, setCancelling] = React.useState(false);

  React.useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    getEvent(eventId, ctrl.signal)
      .then((data) => {
        setEvent(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) {
          setError((err as Error).message || "Failed to load event");
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [eventId]);

  async function handleUpdate(input: CreateEventInput) {
    setNotice(null);
    setActionError(null);
    const updated = await updateEvent(eventId, input);
    setEvent(updated);
    setNotice("Event details saved.");
  }

  async function handlePublish() {
    setNotice(null);
    setActionError(null);
    setPublishing(true);
    try {
      const updated = await publishEvent(eventId);
      setEvent(updated);
      setNotice("Event published and now live.");
    } catch (err) {
      setActionError((err as Error).message || "Failed to publish event");
    } finally {
      setPublishing(false);
    }
  }

  async function handleConfirmCancel() {
    setNotice(null);
    setActionError(null);
    setCancelling(true);
    try {
      const updated = await cancelEvent(eventId);
      setEvent(updated);
      setCancelOpen(false);
      setNotice("Event has been cancelled.");
    } catch (err) {
      setActionError((err as Error).message || "Failed to cancel event");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href={`/orgs/${orgId}/events`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to events
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {event ? event.title : "Edit Event"}
            </h1>
            {event ? (
              <>
                <EventStatusBadge status={event.status} />
                <EventVisibilityBadge visibility={event.visibility} />
              </>
            ) : null}
          </div>
        </div>

        {event ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/orgs/${orgId}/events/${event.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Dashboard
            </Link>
            <Link
              href={`/events/${event.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Public page
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            {event.status === "DRAFT" ? (
              <Button onClick={handlePublish} loading={publishing}>
                Publish Event
              </Button>
            ) : null}
            {event.status !== "CANCELED" && event.status !== "COMPLETED" ? (
              <Button variant="danger" onClick={() => setCancelOpen(true)}>
                Cancel Event
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {notice ? <Alert kind="success">{notice}</Alert> : null}
      {actionError ? <Alert kind="error">{actionError}</Alert> : null}

      {loading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : error || !event ? (
        <Alert kind="error">{error ?? "Event not found"}</Alert>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Event details</CardTitle>
          </CardHeader>
          <CardContent>
            <EventForm
              initial={event}
              submitLabel="Save Changes"
              onSubmit={handleUpdate}
              disabled={event.status === "CANCELED"}
            />
          </CardContent>
        </Card>
      )}

      <Dialog
        open={cancelOpen}
        onClose={() => !cancelling && setCancelOpen(false)}
        title="Cancel this event?"
        description="Cancelling stops new registrations and marks the event as cancelled. This action cannot be undone."
      >
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setCancelOpen(false)} disabled={cancelling}>
            Keep Event
          </Button>
          <Button variant="danger" onClick={handleConfirmCancel} loading={cancelling}>
            Confirm Cancel
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
