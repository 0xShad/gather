"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Globe, Lock, NavArrowDown } from "iconoir-react";
import { ActionButton, useActionFeedback } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import {
  addMinutesToLocalDateTime,
  CalendarDateTimePicker,
} from "@/components/ui/calendar-date-time-picker";
import { Input, inputBaseClasses } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import type { CreateEventInput, EventItem, EventVisibility } from "@/lib/events-client";
import { ICON_SPRING, REDUCED_FADE } from "@/lib/motion";
import { cn } from "@/lib/utils";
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

const DURATION_SHORTCUTS = [
  { label: "+1 hr", minutes: 60 },
  { label: "+2 hrs", minutes: 120 },
  { label: "+3 hrs", minutes: 180 },
] as const;

interface EventFormProps {
  initial?: Partial<EventItem>;
  submitLabel: string;
  onSubmit: (data: CreateEventInput) => Promise<void>;
  disabled?: boolean;
}

export function EventForm({ initial, submitLabel, onSubmit, disabled = false }: EventFormProps) {
  const prefersReducedMotion = useReducedMotion();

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
  const [capacity, setCapacity] = React.useState(
    initial?.capacity != null ? String(initial.capacity) : ""
  );
  const [visibility, setVisibility] = React.useState<EventVisibility>(
    initial?.visibility ?? "PUBLIC"
  );
  const [regWindowOpen, setRegWindowOpen] = React.useState(
    Boolean(initial?.registrationOpensAt || initial?.registrationClosesAt)
  );

  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitState, setSubmitState] = useActionFeedback();
  const submitting = submitState === "loading";

  function handleTitleChange(val: string) {
    setTitle(val);
    if (!slugTouched) {
      setSlug(slugify(val).slice(0, INPUT_LIMITS.event.slugMax));
    }
  }

  function handleDurationShortcut(minutes: number) {
    if (!startsAt) return;
    const computedEnd = addMinutesToLocalDateTime(startsAt, minutes);
    if (computedEnd) {
      setEndsAt(computedEnd);
      if (fieldErrors.endsAt) {
        setFieldErrors((prev) => {
          const next = { ...prev };
          delete next.endsAt;
          return next;
        });
      }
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
      if (validation.errors.registrationOpensAt || validation.errors.registrationClosesAt) {
        setRegWindowOpen(true);
      }
      setSubmitState("error");
      return;
    }

    setFieldErrors({});
    setSubmitState("loading");
    try {
      const trimmedCapacity = capacity.trim();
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
        capacity: (trimmedCapacity
          ? Number(trimmedCapacity)
          : null) as unknown as CreateEventInput["capacity"],
        visibility,
      });
      setSubmitState("success");
    } catch (err) {
      setFormError((err as Error).message || "Failed to save event");
      setSubmitState("error");
    }
  }

  const fieldSurfaceClass = "bg-[var(--surface-elevated)]";

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {formError ? <Alert kind="error">{formError}</Alert> : null}

      {/* 01 · Basics */}
      <section className="rounded-[22px] bg-[var(--surface-subtle)] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-mono text-[11px] font-semibold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
            01 · Basics
          </h2>
        </div>

        <div className="space-y-4">
          <div>
            <Label htmlFor="event-title">Event title</Label>
            <Input
              id="event-title"
              value={title}
              maxLength={INPUT_LIMITS.event.titleMax}
              invalid={!!fieldErrors.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g. Gather Product Summit 2026"
              disabled={disabled || submitting}
              className={cn(fieldSurfaceClass, "h-12 text-base font-medium")}
              required
            />
            <FieldError>{fieldErrors.title}</FieldError>
          </div>

          <div>
            <Label htmlFor="event-slug">URL slug</Label>
            <div
              className={cn(
                "flex items-center overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] transition-colors focus-within:border-[var(--accent-primary)] focus-within:ring-2 focus-within:ring-[var(--accent-primary)]/15",
                fieldErrors.slug
                  ? "border-[var(--status-danger)] focus-within:border-[var(--status-danger)] focus-within:ring-[var(--status-danger)]/15"
                  : ""
              )}
            >
              <span className="shrink-0 border-r border-[var(--border-hairline)] bg-[var(--surface-muted)]/60 px-3 py-2.5 font-mono text-xs text-[var(--ink-muted)] select-none">
                gather.app/events/
              </span>
              <input
                id="event-slug"
                value={slug}
                maxLength={INPUT_LIMITS.event.slugMax}
                aria-invalid={!!fieldErrors.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="gather-product-summit-2026"
                disabled={disabled || submitting}
                required
                className="min-w-0 flex-1 bg-transparent px-3 py-2.5 font-mono text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
            <FieldError>{fieldErrors.slug}</FieldError>
          </div>

          <div>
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
              className={cn(inputBaseClasses, fieldSurfaceClass)}
            />
            <FieldError>{fieldErrors.description}</FieldError>
          </div>
        </div>
      </section>

      {/* 02 · Date & Schedule */}
      <section className="rounded-[22px] bg-[var(--surface-subtle)] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-mono text-[11px] font-semibold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
            02 · Date &amp; Schedule
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="event-starts-at">Starts</Label>
            <CalendarDateTimePicker
              id="event-starts-at"
              value={startsAt}
              onChange={setStartsAt}
              invalid={!!fieldErrors.startsAt}
              disabled={disabled || submitting}
              placeholder="Select start date & time"
              defaultTime="18:00"
            />
            <FieldError>{fieldErrors.startsAt}</FieldError>
          </div>

          <div>
            <Label htmlFor="event-ends-at">Ends</Label>
            <CalendarDateTimePicker
              id="event-ends-at"
              value={endsAt}
              onChange={setEndsAt}
              invalid={!!fieldErrors.endsAt}
              disabled={disabled || submitting}
              placeholder="Select end date & time"
              defaultTime="20:00"
            />
            <FieldError>{fieldErrors.endsAt}</FieldError>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[var(--ink-muted)]">Quick duration:</span>
          {DURATION_SHORTCUTS.map((shortcut) => (
            <button
              key={shortcut.label}
              type="button"
              disabled={!startsAt || disabled || submitting}
              onClick={() => handleDurationShortcut(shortcut.minutes)}
              className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-primary)]/40 hover:text-[var(--ink-primary)] disabled:pointer-events-none disabled:opacity-45"
            >
              {shortcut.label}
            </button>
          ))}
        </div>
      </section>

      {/* 03 · Venue & Capacity */}
      <section className="rounded-[22px] bg-[var(--surface-subtle)] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-mono text-[11px] font-semibold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
            03 · Venue &amp; Capacity
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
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
              className={fieldSurfaceClass}
            />
            <FieldError>{fieldErrors.venueName}</FieldError>
          </div>

          <div>
            <Label htmlFor="event-capacity">Capacity</Label>
            <Input
              id="event-capacity"
              type="number"
              min={1}
              max={100000}
              value={capacity}
              invalid={!!fieldErrors.capacity}
              onChange={(e) => setCapacity(e.target.value)}
              placeholder="Leave empty for unlimited"
              disabled={disabled || submitting}
              className={fieldSurfaceClass}
            />
            <FieldError>{fieldErrors.capacity}</FieldError>
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="event-venue-address">Venue address (optional)</Label>
            <Input
              id="event-venue-address"
              value={venueAddress}
              maxLength={INPUT_LIMITS.event.venueAddressMax}
              invalid={!!fieldErrors.venueAddress}
              onChange={(e) => setVenueAddress(e.target.value)}
              placeholder="e.g. 120 Market St, San Francisco"
              disabled={disabled || submitting}
              className={fieldSurfaceClass}
            />
            <FieldError>{fieldErrors.venueAddress}</FieldError>
          </div>
        </div>
      </section>

      {/* 04 · Visibility & Registration Window */}
      <section className="rounded-[22px] bg-[var(--surface-subtle)] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-mono text-[11px] font-semibold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
            04 · Visibility &amp; Registration Window
          </h2>
        </div>

        <div role="radiogroup" aria-label="Event visibility" className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            role="radio"
            aria-checked={visibility === "PUBLIC"}
            disabled={disabled || submitting}
            onClick={() => setVisibility("PUBLIC")}
            className={cn(
              "flex items-start gap-3 rounded-[16px] border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
              visibility === "PUBLIC"
                ? "border-[var(--accent-primary)] bg-[var(--surface-elevated)] ring-2 ring-[var(--accent-primary)]/15"
                : "border-[var(--border-hairline)] bg-[var(--surface-elevated)]/60 hover:bg-[var(--surface-elevated)]"
            )}
          >
            <span
              className={cn(
                "mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]",
                visibility === "PUBLIC"
                  ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                  : "bg-[var(--surface-subtle)] text-[var(--ink-muted)]"
              )}
            >
              <Globe className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[var(--ink-primary)]">Public</span>
              <span className="mt-0.5 block text-xs text-[var(--ink-muted)]">
                Listed in public directory
              </span>
            </span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={visibility === "UNLISTED"}
            disabled={disabled || submitting}
            onClick={() => setVisibility("UNLISTED")}
            className={cn(
              "flex items-start gap-3 rounded-[16px] border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
              visibility === "UNLISTED"
                ? "border-[var(--accent-primary)] bg-[var(--surface-elevated)] ring-2 ring-[var(--accent-primary)]/15"
                : "border-[var(--border-hairline)] bg-[var(--surface-elevated)]/60 hover:bg-[var(--surface-elevated)]"
            )}
          >
            <span
              className={cn(
                "mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]",
                visibility === "UNLISTED"
                  ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                  : "bg-[var(--surface-subtle)] text-[var(--ink-muted)]"
              )}
            >
              <Lock className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[var(--ink-primary)]">
                Unlisted
              </span>
              <span className="mt-0.5 block text-xs text-[var(--ink-muted)]">Invite link only</span>
            </span>
          </button>
        </div>
        <FieldError>{fieldErrors.visibility}</FieldError>

        <div className="mt-4 border-t border-[var(--border-hairline)] pt-4">
          <button
            type="button"
            aria-expanded={regWindowOpen}
            onClick={() => setRegWindowOpen((open) => !open)}
            className="flex w-full items-center justify-between gap-2 rounded-[12px] py-1 text-left text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
          >
            <span>Registration window (optional)</span>
            <NavArrowDown
              className={cn(
                "h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform duration-200",
                regWindowOpen ? "rotate-180" : ""
              )}
              strokeWidth={2}
              aria-hidden="true"
            />
          </button>

          <AnimatePresence initial={false}>
            {regWindowOpen ? (
              <motion.div
                initial={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                animate={prefersReducedMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={prefersReducedMotion ? REDUCED_FADE : ICON_SPRING}
                className="overflow-hidden"
              >
                <div className="grid gap-4 pt-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="event-reg-opens">Registration opens</Label>
                    <CalendarDateTimePicker
                      id="event-reg-opens"
                      value={registrationOpensAt}
                      onChange={setRegistrationOpensAt}
                      invalid={!!fieldErrors.registrationOpensAt}
                      disabled={disabled || submitting}
                      placeholder="Immediately"
                      defaultTime="09:00"
                      allowClear
                    />
                    <FieldError>{fieldErrors.registrationOpensAt}</FieldError>
                  </div>

                  <div>
                    <Label htmlFor="event-reg-closes">Registration closes</Label>
                    <CalendarDateTimePicker
                      id="event-reg-closes"
                      value={registrationClosesAt}
                      onChange={setRegistrationClosesAt}
                      invalid={!!fieldErrors.registrationClosesAt}
                      disabled={disabled || submitting}
                      placeholder="Until event ends"
                      defaultTime="17:00"
                      allowClear
                    />
                    <FieldError>{fieldErrors.registrationClosesAt}</FieldError>
                  </div>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </section>

      <div className="flex justify-end pt-1">
        <ActionButton
          type="submit"
          state={submitState}
          loadingLabel="Saving..."
          successLabel="Saved"
          errorLabel="Check details"
          disabled={disabled}
        >
          {submitLabel}
        </ActionButton>
      </div>
    </form>
  );
}
