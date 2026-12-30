"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Calendar, Clock, NavArrowLeft, NavArrowRight, Xmark } from "iconoir-react";
import { ICON_SPRING, REDUCED_FADE } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface LocalDateTimeParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
}

export interface CalendarDayCell {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  inCurrentMonth: boolean;
  dateKey: string; // YYYY-MM-DD
}

const WEEKDAY_HEADERS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const MINUTE_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatDateKey(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Parses a local datetime string (`YYYY-MM-DDTHH:mm`) into numeric parts.
 * Returns `null` if the string does not match the format or represents an invalid calendar date/time.
 */
export function parseLocalDateTime(value: string): LocalDateTimeParts | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  if (month < 1 || month > 12) return null;
  if (hour < 0 || hour > 23) return null;
  if (minute < 0 || minute > 59) return null;

  const daysInMonth = new Date(year, month, 0).getDate();
  if (day < 1 || day > daysInMonth) return null;

  return { year, month, day, hour, minute };
}

/**
 * Formats numeric local datetime parts into `YYYY-MM-DDTHH:mm`.
 */
export function formatLocalDateTime(parts: LocalDateTimeParts): string {
  return `${formatDateKey(parts.year, parts.month, parts.day)}T${pad2(parts.hour)}:${pad2(
    parts.minute
  )}`;
}

/**
 * Builds a 42-cell (6x7, Sunday-first) monthly calendar grid for a 1-indexed month.
 */
export function buildMonthGrid(year: number, month: number): CalendarDayCell[] {
  const firstDayWeekday = new Date(year, month - 1, 1).getDay();
  const daysInCurrentMonth = new Date(year, month, 0).getDate();

  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const daysInPrevMonth = new Date(prevYear, prevMonth, 0).getDate();

  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;

  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < firstDayWeekday; i += 1) {
    const day = daysInPrevMonth - firstDayWeekday + 1 + i;
    cells.push({
      year: prevYear,
      month: prevMonth,
      day,
      inCurrentMonth: false,
      dateKey: formatDateKey(prevYear, prevMonth, day),
    });
  }

  for (let day = 1; day <= daysInCurrentMonth; day += 1) {
    cells.push({
      year,
      month,
      day,
      inCurrentMonth: true,
      dateKey: formatDateKey(year, month, day),
    });
  }

  const remaining = 42 - cells.length;
  for (let day = 1; day <= remaining; day += 1) {
    cells.push({
      year: nextYear,
      month: nextMonth,
      day,
      inCurrentMonth: false,
      dateKey: formatDateKey(nextYear, nextMonth, day),
    });
  }

  return cells;
}

/**
 * Adds a number of minutes to a local datetime string (`YYYY-MM-DDTHH:mm`),
 * returning the updated `YYYY-MM-DDTHH:mm` string or `null` if invalid.
 */
export function addMinutesToLocalDateTime(value: string, minutesToAdd: number): string | null {
  const parsed = parseLocalDateTime(value);
  if (!parsed || !Number.isFinite(minutesToAdd)) return null;

  const date = new Date(parsed.year, parsed.month - 1, parsed.day, parsed.hour, parsed.minute);
  date.setMinutes(date.getMinutes() + Math.trunc(minutesToAdd));

  return formatLocalDateTime({
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
  });
}

function formatDisplayDateTime(parts: LocalDateTimeParts): string {
  const monthLabel = SHORT_MONTH_NAMES[parts.month - 1] ?? "";
  const period = parts.hour >= 12 ? "PM" : "AM";
  const hour12 = parts.hour % 12 === 0 ? 12 : parts.hour % 12;
  return `${monthLabel} ${parts.day}, ${parts.year} · ${hour12}:${pad2(parts.minute)} ${period}`;
}

function getDefaultTimeParts(defaultTime: string): { hour: number; minute: number } {
  const match = /^(\d{2}):(\d{2})$/.exec(defaultTime.trim());
  if (!match) return { hour: 18, minute: 0 };
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return { hour: 18, minute: 0 };
  return { hour, minute };
}

export interface CalendarDateTimePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  allowClear?: boolean;
  defaultTime?: string;
  className?: string;
  ariaLabel?: string;
}

export function CalendarDateTimePicker({
  id,
  value,
  onChange,
  placeholder = "Select date & time",
  disabled = false,
  invalid = false,
  allowClear = false,
  defaultTime = "18:00",
  className,
  ariaLabel,
}: CalendarDateTimePickerProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);

  const parsedValue = React.useMemo(() => parseLocalDateTime(value), [value]);
  const fallbackTime = React.useMemo(() => getDefaultTimeParts(defaultTime), [defaultTime]);

  const [todayParts] = React.useState(() => {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
    };
  });

  const [viewYear, setViewYear] = React.useState(() => parsedValue?.year ?? todayParts.year);
  const [viewMonth, setViewMonth] = React.useState(() => parsedValue?.month ?? todayParts.month);

  React.useEffect(() => {
    if (parsedValue) {
      setViewYear(parsedValue.year);
      setViewMonth(parsedValue.month);
    }
  }, [parsedValue]);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const gridCells = React.useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const todayKey = formatDateKey(todayParts.year, todayParts.month, todayParts.day);
  const selectedKey = parsedValue
    ? formatDateKey(parsedValue.year, parsedValue.month, parsedValue.day)
    : null;

  const activeHour = parsedValue?.hour ?? fallbackTime.hour;
  const activeMinute = parsedValue?.minute ?? fallbackTime.minute;
  const activeHour12 = activeHour % 12 === 0 ? 12 : activeHour % 12;
  const activePeriod: "AM" | "PM" = activeHour >= 12 ? "PM" : "AM";

  const minuteChoices = React.useMemo(() => {
    const base = new Set<number>(MINUTE_OPTIONS);
    base.add(activeMinute);
    return Array.from(base).sort((a, b) => a - b);
  }, [activeMinute]);

  function commitDateParts(next: Partial<LocalDateTimeParts>) {
    const base: LocalDateTimeParts = parsedValue ?? {
      year: todayParts.year,
      month: todayParts.month,
      day: todayParts.day,
      hour: fallbackTime.hour,
      minute: fallbackTime.minute,
    };
    onChange(formatLocalDateTime({ ...base, ...next }));
  }

  function handlePrevMonth() {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleSelectDay(cell: CalendarDayCell) {
    commitDateParts({ year: cell.year, month: cell.month, day: cell.day });
    if (!cell.inCurrentMonth) {
      setViewYear(cell.year);
      setViewMonth(cell.month);
    }
  }

  function handleSelectToday() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    setViewYear(year);
    setViewMonth(month);
    commitDateParts({ year, month, day });
  }

  function handleTimeChange(nextHour12: number, nextMinute: number, nextPeriod: "AM" | "PM") {
    let hour24 = nextHour12 % 12;
    if (nextPeriod === "PM") hour24 += 12;
    commitDateParts({ hour: hour24, minute: nextMinute });
  }

  const showClear = allowClear && Boolean(value) && !disabled;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <div className="relative flex items-center">
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => !disabled && setOpen((o) => !o)}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-left text-sm transition-colors focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/15 disabled:cursor-not-allowed disabled:opacity-60",
            showClear ? "pr-10" : "",
            invalid
              ? "border-[var(--status-danger)] focus:border-[var(--status-danger)] focus:ring-[var(--status-danger)]/15"
              : "",
            open ? "border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/15" : ""
          )}
        >
          <Calendar
            className="h-4 w-4 shrink-0 text-[var(--ink-muted)]"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <span
            className={cn(
              "min-w-0 flex-1 truncate",
              parsedValue ? "font-medium text-[var(--ink-primary)]" : "text-[var(--ink-tertiary)]"
            )}
          >
            {parsedValue ? formatDisplayDateTime(parsedValue) : placeholder}
          </span>
        </button>

        {showClear ? (
          <button
            type="button"
            aria-label="Clear date and time"
            onClick={() => {
              onChange("");
              setOpen(false);
            }}
            className="absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
          >
            <Xmark className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-label="Choose date and time"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
            transition={prefersReducedMotion ? REDUCED_FADE : ICON_SPRING}
            className="absolute left-0 z-40 mt-2 w-[312px] max-w-[calc(100vw-2rem)] rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4 shadow-[var(--shadow-modal)]"
          >
            {/* Month Header */}
            <div className="mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={handlePrevMonth}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
              >
                <NavArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>

              <span className="text-sm font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
                {MONTH_NAMES[viewMonth - 1]} {viewYear}
              </span>

              <button
                type="button"
                aria-label="Next month"
                onClick={handleNextMonth}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
              >
                <NavArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            {/* Weekday Headers */}
            <div className="mb-1 grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_HEADERS.map((dayLabel) => (
                <span
                  key={dayLabel}
                  className="py-1 text-[11px] font-semibold tracking-[0.02em] text-[var(--ink-muted)]"
                >
                  {dayLabel}
                </span>
              ))}
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-1">
              {gridCells.map((cell) => {
                const isSelected = selectedKey === cell.dateKey;
                const isToday = todayKey === cell.dateKey;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => handleSelectDay(cell)}
                    aria-pressed={isSelected}
                    aria-label={`${MONTH_NAMES[cell.month - 1]} ${cell.day}, ${cell.year}`}
                    className={cn(
                      "flex h-9 w-full items-center justify-center rounded-[10px] text-xs font-medium tabular-nums transition-colors",
                      isSelected
                        ? "bg-[var(--accent-primary)] font-semibold text-[var(--ink-inverse)]"
                        : isToday
                          ? "border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-soft)]"
                          : cell.inCurrentMonth
                            ? "text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                            : "text-[var(--ink-tertiary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-secondary)]"
                    )}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            {/* Time Picker Footer */}
            <div className="mt-3.5 border-t border-[var(--border-hairline)] pt-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]">
                  <Clock
                    className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  <span>Time</span>
                </div>

                <div className="flex items-center gap-1">
                  <select
                    aria-label="Hour"
                    value={activeHour12}
                    onChange={(e) =>
                      handleTimeChange(Number(e.target.value), activeMinute, activePeriod)
                    }
                    className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2 py-1 text-xs font-semibold text-[var(--ink-primary)] tabular-nums focus:border-[var(--accent-primary)] focus:outline-none"
                  >
                    {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((hr) => (
                      <option key={hr} value={hr}>
                        {hr}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">:</span>
                  <select
                    aria-label="Minute"
                    value={activeMinute}
                    onChange={(e) =>
                      handleTimeChange(activeHour12, Number(e.target.value), activePeriod)
                    }
                    className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2 py-1 text-xs font-semibold text-[var(--ink-primary)] tabular-nums focus:border-[var(--accent-primary)] focus:outline-none"
                  >
                    {minuteChoices.map((min) => (
                      <option key={min} value={min}>
                        {pad2(min)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="AM or PM"
                    value={activePeriod}
                    onChange={(e) =>
                      handleTimeChange(activeHour12, activeMinute, e.target.value as "AM" | "PM")
                    }
                    className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2 py-1 text-xs font-semibold text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  >
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleSelectToday}
                  className="rounded-[10px] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-[10px] bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-inverse)] transition-colors hover:bg-[var(--accent-primary-hover)]"
                >
                  Done
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
