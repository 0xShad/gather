"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Calendar, NavArrowLeft, NavArrowRight } from "iconoir-react";
import { EventStatusBadge } from "@/components/events/event-status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { EventItem } from "@/lib/events-client";

interface EventCalendarProps {
  orgId: string;
  events: EventItem[];
  loading?: boolean;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatMonthYear(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, monthIndex, 1));
}

function formatSelectedDateHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
}

function formatEventTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

export function EventCalendar({ orgId, events, loading = false }: EventCalendarProps) {
  const today = React.useMemo(() => new Date(), []);
  const todayKey = React.useMemo(() => toLocalDateKey(today), [today]);

  const [viewYear, setViewYear] = React.useState(() => today.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(() => today.getMonth());
  const [selectedDateKey, setSelectedDateKey] = React.useState<string>(() => todayKey);

  const eventsByDay = React.useMemo(() => {
    const map = new Map<string, EventItem[]>();
    for (const ev of events) {
      const start = new Date(ev.startsAt);
      if (Number.isNaN(start.getTime())) continue;
      const key = toLocalDateKey(start);
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    }
    return map;
  }, [events]);

  const calendarCells = React.useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateKey: string | null }> = [];

    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ day: null, dateKey: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const key = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      cells.push({ day, dateKey: key });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const selectedEvents = eventsByDay.get(selectedDateKey) ?? [];

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleToday() {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDateKey(todayKey);
  }

  if (loading) {
    return (
      <section aria-busy="true" className="space-y-4 rounded-[22px] bg-[var(--surface-subtle)] p-5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-40 bg-[var(--surface-elevated)]" />
          <Skeleton className="h-8 w-32 rounded-[10px] bg-[var(--surface-elevated)]" />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <Skeleton className="h-[260px] rounded-[16px] bg-[var(--surface-elevated)]" />
          <Skeleton className="h-[260px] rounded-[16px] bg-[var(--surface-elevated)]" />
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4 rounded-[22px] bg-[var(--surface-subtle)] p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <span className="block text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
            Schedule Calendar
          </span>
          <h2 className="text-xl font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
            {formatMonthYear(viewYear, viewMonth)}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToday}
            className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            Today
          </button>
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            <NavArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            <NavArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Calendar Grid + Selected Day Events */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="rounded-[16px] bg-[var(--surface-elevated)] p-3.5">
          <div className="mb-2 grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((day) => (
              <span
                key={day}
                className="py-1 text-[10px] font-semibold tracking-[0.06em] text-[var(--ink-muted)] uppercase"
              >
                {day}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.dateKey) {
                return <div key={`empty-${idx}`} className="h-11 rounded-[10px]" />;
              }

              const dayEvents = eventsByDay.get(cell.dateKey) ?? [];
              const hasEvents = dayEvents.length > 0;
              const isToday = cell.dateKey === todayKey;
              const isSelected = cell.dateKey === selectedDateKey;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(cell.dateKey!)}
                  aria-label={`${cell.dateKey}${hasEvents ? `, ${dayEvents.length} events` : ""}`}
                  aria-pressed={isSelected}
                  className={`relative flex h-11 flex-col items-center justify-center rounded-[10px] text-xs font-medium transition-colors ${
                    isSelected
                      ? "bg-[var(--accent-primary)] font-semibold text-[var(--ink-inverse)]"
                      : isToday
                        ? "border border-[var(--accent-border)] bg-[var(--accent-soft)] font-semibold text-[var(--accent-ink)]"
                        : "text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                  }`}
                >
                  <span className="tabular-nums">{cell.day}</span>
                  {hasEvents ? (
                    <span className="mt-0.5 flex items-center gap-0.5">
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          isSelected ? "bg-[var(--ink-inverse)]" : "bg-[var(--accent-ink)]"
                        }`}
                      />
                      {dayEvents.length > 1 ? (
                        <span
                          className={`font-mono text-[9px] leading-none tabular-nums ${
                            isSelected ? "text-[var(--ink-inverse)]" : "text-[var(--ink-muted)]"
                          }`}
                        >
                          {dayEvents.length}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Agenda */}
        <div className="flex flex-col justify-between gap-3 rounded-[16px] bg-[var(--surface-elevated)] p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
              <div className="flex items-center gap-2">
                <Calendar
                  className="h-4 w-4 text-[var(--ink-muted)]"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  {formatSelectedDateHeading(selectedDateKey)}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                {selectedEvents.length} {selectedEvents.length === 1 ? "event" : "events"}
              </span>
            </div>

            {selectedEvents.length === 0 ? (
              <div className="flex min-h-[168px] flex-col items-center justify-center gap-1.5 text-center">
                <p className="text-xs font-medium text-[var(--ink-secondary)]">
                  No events scheduled
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Select a highlighted date to inspect its events.
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {selectedEvents.map((ev) => (
                  <li key={ev.id}>
                    <Link
                      href={`/orgs/${orgId}/events/${ev.id}`}
                      className="group flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2.5 transition-colors hover:border-[var(--border-strong)]"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                          {ev.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                          <span className="font-mono tabular-nums">
                            {formatEventTime(ev.startsAt)}
                          </span>
                          <EventStatusBadge status={ev.status} />
                        </div>
                      </div>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--ink-primary)]"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            href={`/orgs/${orgId}/events/new`}
            className="inline-flex items-center justify-between rounded-[12px] border border-[var(--border-hairline)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
          >
            <span>Schedule new event</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
