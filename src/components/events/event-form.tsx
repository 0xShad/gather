"use client";

import * as React from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, inputBaseClasses } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import type { CreateEventInput, EventItem, EventVisibility } from "@/lib/events-client";
import { INPUT_LIMITS, slugify, validateEventForm } from "@/lib/validation";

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
      setSlug(slugify(val).slice(0, INPUT_LIMITS.event.slugMax));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const validation = validateEventForm({
      title,
      slug,
      description,
      venueName,
      venueAddress,
      startsAt,
      endsAt,
      registrationOpensAt: registrationOpensAt || null,
      registrationClosesAt: registrationClosesAt || null,
      capacity,
      visibility,
    });

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        slug: slug.trim(),
        description: description.trim() || null,
        venueName: venueName.trim() || null,
        venueAddress: venueAddress.trim() || null,
        startsAt: toUtcIso(startsAt),
        endsAt: toUtcIso(endsAt),
        registrationOpensAt: registrationOpensAt ? toUtcIso(registrationOpensAt) : null,
        registrationClosesAt: registrationClosesAt ? toUtcIso(registrationClosesAt) : null,
        capacity: Number(capacity),
        visibility,
      });
    } catch (err) {
      setFormError((err as Error).message || "Failed to save event");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {formError ? <Alert kind="error">{formError}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="event-title">Event title</Label>
          <Input
            id="event-title"
            value={title}
            maxLength={INPUT_LIMITS.event.titleMax}
            invalid={!!fieldErrors.title}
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
            maxLength={INPUT_LIMITS.event.slugMax}
            invalid={!!fieldErrors.slug}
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
            maxLength={INPUT_LIMITS.event.descriptionMax}
            aria-invalid={!!fieldErrors.description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Share agenda highlights, speakers, and what attendees should know."
            disabled={disabled || submitting}
            className={inputBaseClasses}
          />
          <FieldError>{fieldErrors.description}</FieldError>
        </div>

        <div>
          <Label htmlFor="event-venue-name">Venue name</Label>
          <Input
            id="event-venue-name"
            value={venueName}
            maxLength={INPUT_LIMITS.event.venueNameMax}
            invalid={!!fieldErrors.venueName}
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
            maxLength={INPUT_LIMITS.event.venueAddressMax}
            invalid={!!fieldErrors.venueAddress}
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
            className={inputBaseClasses}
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
