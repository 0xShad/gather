"use client";

import * as React from "react";
import { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import type { CreateEventInput, EventItem, EventVisibility } from "@/lib/events-client";

const eventFormSchema = z
  .object({
    title: z.string().trim().min(2, "Title must be at least 2 characters").max(160),
    slug: z
      .string()
      .trim()
      .min(2, "Slug must be at least 2 characters")
      .max(100)
      .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens"),
    description: z.string().max(4000).optional(),
    venueName: z.string().max(200).optional(),
    venueAddress: z.string().max(300).optional(),
    startsAt: z.string().min(1, "Start date & time is required"),
    endsAt: z.string().min(1, "End date & time is required"),
    registrationOpensAt: z.string().optional(),
    registrationClosesAt: z.string().optional(),
    capacity: z.coerce
      .number()
      .int("Capacity must be a whole number")
      .min(1, "Capacity must be at least 1")
      .max(100000, "Capacity cannot exceed 100,000"),
    visibility: z.enum(["PUBLIC", "UNLISTED"]),
  })
  .refine((data) => new Date(data.endsAt) > new Date(data.startsAt), {
    message: "End time must be after start time",
    path: ["endsAt"],
  })
  .refine(
    (data) => {
      if (!data.registrationOpensAt || !data.registrationClosesAt) return true;
      return new Date(data.registrationClosesAt) > new Date(data.registrationOpensAt);
    },
    {
      message: "Registration close time must be after open time",
      path: ["registrationClosesAt"],
    }
  );

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

function toLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function toUtcIso(localValue: string): string {
  return new Date(localValue).toISOString();
}

interface EventFormProps {
  initial?: Partial<EventItem>;
  submitLabel: string;
  onSubmit: (data: CreateEventInput) => Promise<void>;
  disabled?: boolean;
}

export function EventForm({ initial, submitLabel, onSubmit, disabled = false }: EventFormProps) {
  const [title, setTitle] = React.useState(initial?.title ?? "");
  const [slug, setSlug] = React.useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = React.useState(Boolean(initial?.slug));
  const [description, setDescription] = React.useState(initial?.description ?? "");
  const [venueName, setVenueName] = React.useState(initial?.venueName ?? "");
  const [venueAddress, setVenueAddress] = React.useState(initial?.venueAddress ?? "");
  const [startsAt, setStartsAt] = React.useState(toLocalInput(initial?.startsAt));
  const [endsAt, setEndsAt] = React.useState(toLocalInput(initial?.endsAt));
  const [registrationOpensAt, setRegistrationOpensAt] = React.useState(
    toLocalInput(initial?.registrationOpensAt)
  );
  const [registrationClosesAt, setRegistrationClosesAt] = React.useState(
    toLocalInput(initial?.registrationClosesAt)
  );
  const [capacity, setCapacity] = React.useState(String(initial?.capacity ?? 50));
  const [visibility, setVisibility] = React.useState<EventVisibility>(
    initial?.visibility ?? "PUBLIC"
  );

  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  function handleTitleChange(val: string) {
    setTitle(val);
    if (!slugTouched) {
      setSlug(slugify(val));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsed = eventFormSchema.safeParse({
      title,
      slug,
      description: description.trim() || undefined,
      venueName: venueName.trim() || undefined,
      venueAddress: venueAddress.trim() || undefined,
      startsAt,
      endsAt,
      registrationOpensAt: registrationOpensAt || undefined,
      registrationClosesAt: registrationClosesAt || undefined,
      capacity,
      visibility,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await onSubmit({
        title: parsed.data.title,
        slug: parsed.data.slug,
        description: parsed.data.description ?? null,
        venueName: parsed.data.venueName ?? null,
        venueAddress: parsed.data.venueAddress ?? null,
        startsAt: toUtcIso(parsed.data.startsAt),
        endsAt: toUtcIso(parsed.data.endsAt),
        registrationOpensAt: parsed.data.registrationOpensAt
          ? toUtcIso(parsed.data.registrationOpensAt)
          : null,
        registrationClosesAt: parsed.data.registrationClosesAt
          ? toUtcIso(parsed.data.registrationClosesAt)
          : null,
        capacity: parsed.data.capacity,
        visibility: parsed.data.visibility,
      });
    } catch (err) {
      setFormError((err as Error).message || "Failed to save event");
    } finally {
      setSubmitting(false);
    }
  }

  const textareaClass =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:opacity-50";
  const selectClass =
    "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:opacity-50";

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {formError ? <Alert kind="error">{formError}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="event-title">Event title</Label>
          <Input
            id="event-title"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="e.g. Gather Product Summit 2026"
            disabled={disabled || submitting}
            required
          />
          <FieldError>{fieldErrors.title}</FieldError>
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="event-slug">URL slug</Label>
          <Input
            id="event-slug"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            placeholder="gather-product-summit-2026"
            disabled={disabled || submitting}
            required
          />
          <FieldError>{fieldErrors.slug}</FieldError>
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor="event-description">Description</Label>
          <textarea
            id="event-description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Share agenda highlights, speakers, and what attendees should know."
            disabled={disabled || submitting}
            className={textareaClass}
          />
          <FieldError>{fieldErrors.description}</FieldError>
        </div>

        <div>
          <Label htmlFor="event-venue-name">Venue name</Label>
          <Input
            id="event-venue-name"
            value={venueName}
            onChange={(e) => setVenueName(e.target.value)}
            placeholder="e.g. Innovation Hall"
            disabled={disabled || submitting}
          />
          <FieldError>{fieldErrors.venueName}</FieldError>
        </div>

        <div>
          <Label htmlFor="event-venue-address">Venue address</Label>
          <Input
            id="event-venue-address"
            value={venueAddress}
            onChange={(e) => setVenueAddress(e.target.value)}
            placeholder="e.g. 120 Market St, San Francisco"
            disabled={disabled || submitting}
          />
          <FieldError>{fieldErrors.venueAddress}</FieldError>
        </div>

        <div>
          <Label htmlFor="event-starts-at">Starts at (your local time)</Label>
          <Input
            id="event-starts-at"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            disabled={disabled || submitting}
            required
          />
          <FieldError>{fieldErrors.startsAt}</FieldError>
        </div>

        <div>
          <Label htmlFor="event-ends-at">Ends at (your local time)</Label>
          <Input
            id="event-ends-at"
            type="datetime-local"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
            disabled={disabled || submitting}
            required
          />
          <FieldError>{fieldErrors.endsAt}</FieldError>
        </div>

        <div>
          <Label htmlFor="event-reg-opens">Registration opens (optional)</Label>
          <Input
            id="event-reg-opens"
            type="datetime-local"
            value={registrationOpensAt}
            onChange={(e) => setRegistrationOpensAt(e.target.value)}
            disabled={disabled || submitting}
          />
          <FieldError>{fieldErrors.registrationOpensAt}</FieldError>
        </div>

        <div>
          <Label htmlFor="event-reg-closes">Registration closes (optional)</Label>
          <Input
            id="event-reg-closes"
            type="datetime-local"
            value={registrationClosesAt}
            onChange={(e) => setRegistrationClosesAt(e.target.value)}
            disabled={disabled || submitting}
          />
          <FieldError>{fieldErrors.registrationClosesAt}</FieldError>
        </div>

        <div>
          <Label htmlFor="event-capacity">Capacity</Label>
          <Input
            id="event-capacity"
            type="number"
            min={1}
            max={100000}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            disabled={disabled || submitting}
            required
          />
          <FieldError>{fieldErrors.capacity}</FieldError>
        </div>

        <div>
          <Label htmlFor="event-visibility">Visibility</Label>
          <select
            id="event-visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as EventVisibility)}
            disabled={disabled || submitting}
            className={selectClass}
          >
            <option value="PUBLIC">Public (listed in discovery)</option>
            <option value="UNLISTED">Unlisted (direct link only)</option>
          </select>
          <FieldError>{fieldErrors.visibility}</FieldError>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <Button type="submit" loading={submitting} disabled={disabled}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
