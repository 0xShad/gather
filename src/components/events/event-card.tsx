"use client";

import * as React from "react";
import Link from "next/link";
import { Calendar, Group, MapPin } from "iconoir-react";
import { EventStatusBadge } from "@/components/events/event-status-badge";
import { TimezoneDate } from "@/components/events/timezone-date";
import { getEvent, type EventItem } from "@/lib/events-client";

interface EventCardProps {
  event: EventItem;
  href: string;
  showStatus?: boolean;
}

export function EventCard({ event, href, showStatus = false }: EventCardProps) {
  const [coverError, setCoverError] = React.useState(false);

  React.useEffect(() => {
    setCoverError(false);
  }, [event.coverImageUrl]);

  const remaining =
    event.remainingSlots ??
    (event.registeredCount !== undefined
      ? Math.max(0, event.capacity - event.registeredCount)
      : event.capacity);

  const showCover = Boolean(event.coverImageUrl && !coverError);

  return (
    <Link
      href={href}
      onMouseEnter={() => {
        void getEvent(event.id).catch(() => undefined);
      }}
      onFocus={() => {
        void getEvent(event.id).catch(() => undefined);
      }}
      className="group block h-full rounded-[22px] bg-[var(--surface-subtle)] p-2 transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
    >
      <div className="flex h-full flex-col justify-between overflow-hidden rounded-[18px] bg-[var(--surface-elevated)]">
        {showCover ? (
          <div className="h-40 w-full overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={event.coverImageUrl!}
              alt={`${event.title} cover`}
              onError={() => setCoverError(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </div>
        ) : null}

        <div className="flex flex-1 flex-col justify-between gap-4 px-5 py-[18px]">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="line-clamp-2 text-base font-semibold tracking-[-0.02em] text-[var(--ink-primary)] transition-colors group-hover:text-[var(--accent-ink)]">
                {event.title}
              </h3>
              {showStatus ? <EventStatusBadge status={event.status} /> : null}
            </div>

            {event.organization?.name ? (
              <p className="text-[11px] font-semibold tracking-[0.02em] text-[var(--accent-ink)]">
                {event.organization.name}
              </p>
            ) : null}

            {event.description ? (
              <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                {event.description}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5 border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--ink-secondary)]">
            <div className="flex items-center gap-2">
              <Calendar
                className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <TimezoneDate iso={event.startsAt} />
            </div>
            {event.venueName ? (
              <div className="flex items-center gap-2">
                <MapPin
                  className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <span className="truncate">{event.venueName}</span>
              </div>
            ) : null}
            <div className="flex items-center gap-2">
              <Group
                className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] tabular-nums">
                {remaining} / {event.capacity} spots left
              </span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
