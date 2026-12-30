"use client";

import * as React from "react";
import { useReducedMotion } from "motion/react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TopEventMetric } from "@/lib/attendance-client";
import { BoardChartCard } from "./board-chart-card";

interface EventsBarChartProps {
  events: TopEventMetric[];
  eyebrow?: string;
  subtitle?: string;
  loading?: boolean;
}

interface BarTooltipPayload {
  dataKey?: string;
  value?: number;
  payload?: TopEventMetric;
}

interface BarTooltipProps {
  active?: boolean;
  payload?: BarTooltipPayload[];
}

function EventsBarTooltip({ active, payload }: BarTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="max-w-[220px] rounded-[14px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 shadow-[var(--shadow-card)]">
      <p className="mb-1.5 truncate text-[11px] font-semibold text-[var(--ink-primary)]">
        {item.title}
      </p>
      <div className="space-y-1 text-[11px]">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: "var(--accent-ink)" }}
            />
            Registrations
          </span>
          <span className="font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
            {item.registrations}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: "var(--status-positive)" }}
            />
            Check-ins
          </span>
          <span className="font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
            {item.checkIns}
          </span>
        </div>
      </div>
    </div>
  );
}

function truncateLabel(value: string): string {
  if (value.length <= 12) return value;
  return `${value.slice(0, 11)}…`;
}

export function EventsBarChart({
  events,
  eyebrow = "Top Events",
  subtitle = "Registrations vs. check-ins by event",
  loading = false,
}: EventsBarChartProps) {
  const prefersReducedMotion = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const totalRegs = events.reduce((sum, ev) => sum + ev.registrations, 0);

  const legend = (
    <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--ink-muted)]">
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: "var(--accent-ink)" }}
        />
        Reg
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: "var(--status-positive)" }}
        />
        In
      </span>
    </div>
  );

  return (
    <BoardChartCard
      eyebrow={eyebrow}
      headline={`${events.length} ${events.length === 1 ? "event" : "events"}`}
      delta={
        events.length > 0
          ? `${totalRegs.toLocaleString()} registrations across top events`
          : subtitle
      }
      headerRight={legend}
      loading={loading}
    >
      <div className="h-[220px] w-full">
        {!mounted ? (
          <div className="h-full w-full rounded-[16px] bg-[var(--surface-elevated)]/60" />
        ) : events.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-[16px] bg-[var(--surface-elevated)] px-4 text-center text-xs text-[var(--ink-muted)]">
            Create and publish an event to compare attendance across events.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={events} margin={{ top: 8, right: 8, left: -22, bottom: 0 }} barGap={4}>
              <CartesianGrid
                stroke="var(--border-hairline)"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="title"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--ink-muted)", fontSize: 11 }}
                tickFormatter={truncateLabel}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--ink-muted)", fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: "var(--surface-muted)", opacity: 0.45 }}
                content={<EventsBarTooltip />}
              />
              <Bar
                dataKey="registrations"
                fill="var(--accent-ink)"
                radius={[6, 6, 0, 0]}
                maxBarSize={26}
                isAnimationActive={!prefersReducedMotion}
              />
              <Bar
                dataKey="checkIns"
                fill="var(--status-positive)"
                radius={[6, 6, 0, 0]}
                maxBarSize={26}
                isAnimationActive={!prefersReducedMotion}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </BoardChartCard>
  );
}
