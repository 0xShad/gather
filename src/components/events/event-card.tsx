import Link from "next/link";
import { Calendar, MapPin, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { EventStatusBadge } from "@/components/events/event-status-badge";
import { TimezoneDate } from "@/components/events/timezone-date";
import type { EventItem } from "@/lib/events-client";

interface EventCardProps {
  event: EventItem;
  href: string;
  showStatus?: boolean;
}

export function EventCard({ event, href, showStatus = false }: EventCardProps) {
  const remaining =
    event.remainingSlots ??
    (event.registeredCount !== undefined
      ? Math.max(0, event.capacity - event.registeredCount)
      : event.capacity);

  return (
    <Link
      href={href}
      className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
    >
      <Card className="h-full transition-colors group-hover:border-indigo-300 group-hover:bg-slate-50/40">
        <CardContent className="flex h-full flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="line-clamp-2 text-base font-semibold text-slate-900 group-hover:text-indigo-700">
                {event.title}
              </h3>
              {showStatus ? <EventStatusBadge status={event.status} /> : null}
            </div>

            {event.organization?.name ? (
              <p className="text-xs font-medium text-indigo-700">{event.organization.name}</p>
            ) : null}

            {event.description ? (
              <p className="line-clamp-2 text-sm text-slate-600">{event.description}</p>
            ) : null}
          </div>

          <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <TimezoneDate iso={event.startsAt} />
            </div>
            {event.venueName ? (
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="truncate">{event.venueName}</span>
              </div>
            ) : null}
            <div className="flex items-center gap-2">
              <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>
                {remaining} of {event.capacity} spots left
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
