"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, MediaImage, OpenNewWindow, Upload } from "iconoir-react";
import { toast } from "sonner";
import { EventForm } from "@/components/events/event-form";
import { EventStatusBadge, EventVisibilityBadge } from "@/components/events/event-status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardCallout,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { peekCache, setCacheValue, subscribeCache } from "@/lib/client-cache";
import {
  cancelEvent,
  getEvent,
  publishEvent,
  updateEvent,
  type CreateEventInput,
  type EventItem,
} from "@/lib/events-client";
import { uploadEventCover, type UploadEventCoverResult } from "@/lib/settings-client";
import { cn } from "@/lib/utils";

const ALLOWED_COVER_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_COVER_BYTES = 5 * 1024 * 1024;

function unwrapEvent(raw: EventItem | { event: EventItem }): EventItem {
  return raw && typeof raw === "object" && "event" in raw ? raw.event : raw;
}

export default function EditOrgEventPage() {
  const { orgId, eventId } = useParams<{ orgId: string; eventId: string }>();
  const eventKey = `/api/v1/events/${encodeURIComponent(eventId)}`;
  const [event, setEvent] = React.useState<EventItem | null>(() => {
    const cached = peekCache<EventItem | { event: EventItem }>(eventKey);
    return cached ? unwrapEvent(cached.data) : null;
  });
  const [loading, setLoading] = React.useState(
    () => peekCache<EventItem | { event: EventItem }>(eventKey) === null
  );
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [publishing, setPublishing] = React.useState(false);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [cancelling, setCancelling] = React.useState(false);
  const [coverUploading, setCoverUploading] = React.useState(false);
  const [coverError, setCoverError] = React.useState<string | null>(null);
  const [coverResult, setCoverResult] = React.useState<UploadEventCoverResult | null>(null);
  const [coverImgError, setCoverImgError] = React.useState(false);
  const [dragActive, setDragActive] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const currentCoverUrl = coverResult?.url ?? event?.coverImageUrl ?? null;

  React.useEffect(() => {
    setCoverImgError(false);
  }, [currentCoverUrl]);

  React.useEffect(() => {
    const cached = peekCache<EventItem | { event: EventItem }>(eventKey);
    if (cached) {
      setEvent(unwrapEvent(cached.data));
      setLoading(false);
    } else {
      setLoading(true);
    }

    const ctrl = new AbortController();
    const unsub = subscribeCache<EventItem | { event: EventItem }>(eventKey, (raw) => {
      setEvent(unwrapEvent(raw));
      setError(null);
      setLoading(false);
    });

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
    return () => {
      ctrl.abort();
      unsub();
    };
  }, [eventId, eventKey]);

  async function handleUpdate(input: CreateEventInput) {
    setNotice(null);
    setActionError(null);
    try {
      const updated = await updateEvent(eventId, input);
      setEvent(updated);
      setNotice("Event details saved.");
      toast.success("Event details saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save event details.");
      throw err;
    }
  }

  async function handlePublish() {
    setNotice(null);
    setActionError(null);
    setPublishing(true);
    try {
      const updated = await publishEvent(eventId);
      setEvent(updated);
      setNotice("Event published and now live.");
      toast.success("Event published and now live.");
    } catch (err) {
      const message = (err as Error).message || "Failed to publish event";
      setActionError(message);
      toast.error(message);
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
      toast.success("Event has been cancelled.");
    } catch (err) {
      const message = (err as Error).message || "Failed to cancel event";
      setActionError(message);
      toast.error(message);
    } finally {
      setCancelling(false);
    }
  }

  async function handleCoverFile(file: File | undefined) {
    if (!file || !event || event.status === "CANCELED") return;
    setCoverError(null);

    if (!ALLOWED_COVER_TYPES.has(file.type)) {
      const message = "Unsupported file type. Please choose a PNG, JPEG, or WebP image.";
      setCoverError(message);
      toast.error(message);
      return;
    }

    if (file.size > MAX_COVER_BYTES) {
      const message = "Cover image must be 5 MB or smaller.";
      setCoverError(message);
      toast.error(message);
      return;
    }

    setCoverUploading(true);
    try {
      const uploaded = await uploadEventCover(eventId, file);
      setCoverResult(uploaded);
      setCoverImgError(false);
      const updatedEvent: EventItem = { ...event, coverImageUrl: uploaded.url };
      setEvent(updatedEvent);
      setCacheValue(eventKey, { event: updatedEvent });
      toast.success("Cover image uploaded.");
    } catch (err) {
      const message = (err as Error).message || "Failed to upload cover image.";
      setCoverError(message);
      toast.error(message);
    } finally {
      setCoverUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href={`/orgs/${orgId}/events`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            <span>Back to events</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[38px]">
              {event ? event.title : "Edit Event"}
            </h1>
            {event ? (
              <div className="flex flex-wrap items-center gap-3">
                <EventStatusBadge status={event.status} />
                <EventVisibilityBadge visibility={event.visibility} />
              </div>
            ) : null}
          </div>
        </div>

        {event ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/orgs/${orgId}/events/${event.id}`}
              className="inline-flex items-center gap-1.5 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              Dashboard
            </Link>
            <Link
              href={`/events/${event.id}`}
              className="inline-flex items-center gap-1.5 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              <span>Public page</span>
              <OpenNewWindow
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={1.8}
                aria-hidden="true"
              />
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
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Event cover image</CardTitle>
              <CardDescription>
                Upload a PNG, JPEG, or WebP banner image (max 5 MB) for your event.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {coverError ? <Alert kind="error">{coverError}</Alert> : null}

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!coverUploading && event.status !== "CANCELED") setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (!coverUploading && event.status !== "CANCELED") {
                    void handleCoverFile(e.dataTransfer.files?.[0]);
                  }
                }}
                className={cn(
                  "flex flex-col items-center justify-center rounded-[18px] border border-dashed px-6 py-8 text-center transition-colors",
                  dragActive
                    ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]/40"
                    : "border-[var(--border-strong)] bg-[var(--surface-subtle)]",
                  event.status === "CANCELED" ? "opacity-60" : ""
                )}
              >
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--surface-elevated)] text-[var(--ink-muted)]">
                  <MediaImage className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  Drag and drop your cover image here
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  PNG, JPEG, or WebP up to 5 MB
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={coverUploading || event.status === "CANCELED"}
                  onChange={(e) => void handleCoverFile(e.target.files?.[0])}
                  className="sr-only"
                  aria-label="Choose event cover image"
                />
                <Button
                  variant="outline"
                  size="sm"
                  loading={coverUploading}
                  disabled={event.status === "CANCELED"}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4"
                >
                  <Upload className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                  <span>{coverUploading ? "Uploading..." : "Choose image"}</span>
                </Button>
              </div>

              {currentCoverUrl && !coverImgError ? (
                <CardCallout className="border border-[var(--border-hairline)] space-y-3">
                  <div className="overflow-hidden rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-canvas)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={currentCoverUrl}
                      alt={`${event.title} cover preview`}
                      onError={() => setCoverImgError(true)}
                      className="max-h-56 w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] font-semibold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                      Cover Image URL
                    </p>
                    <p className="truncate font-mono text-xs text-[var(--ink-primary)]">
                      {currentCoverUrl}
                    </p>
                  </div>
                </CardCallout>
              ) : null}
            </CardContent>
          </Card>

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
        </div>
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
