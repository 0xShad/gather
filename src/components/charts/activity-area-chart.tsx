"use client";

import * as React from "react";
import { useReducedMotion } from "motion/react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailyActivityPoint } from "@/lib/attendance-client";
import { BoardChartCard } from "./board-chart-card";

interface ActivityAreaChartProps {
  data: DailyActivityPoint[];
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  loading?: boolean;
}

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  dataKey?: string;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

function ActivityTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-[14px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 shadow-[var(--shadow-card)]">
      <p className="mb-1.5 text-[11px] font-semibold text-[var(--ink-primary)]">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => {
          const isCheckIn = entry.dataKey === "checkIns";
          return (
            <div
              key={String(entry.dataKey)}
              className="flex items-center justify-between gap-4 text-[11px]"
            >
              <span className="flex items-center gap-1.5 text-[var(--ink-muted)]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: isCheckIn ? "var(--status-positive)" : "var(--accent-ink)",
                  }}
                />
                {isCheckIn ? "Check-ins" : "Registrations"}
              </span>
              <span className="font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
                {entry.value ?? 0}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ActivityAreaChart({
  data,
  eyebrow = "14-Day Activity",
  title,
  subtitle = "Daily registrations vs. verified check-ins",
  loading = false,
}: ActivityAreaChartProps) {
  const prefersReducedMotion = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  const gradientId = React.useId().replace(/:/g, "");

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const totalRegs = data.reduce((sum, pt) => sum + pt.registrations, 0);
  const totalCheckIns = data.reduce((sum, pt) => sum + pt.checkIns, 0);
  const headline =
    title ?? `${totalRegs.toLocaleString()} reg · ${totalCheckIns.toLocaleString()} in`;

  const legend = (
    <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--ink-muted)]">
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: "var(--accent-ink)" }}
        />
        Registrations
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: "var(--status-positive)" }}
        />
        Check-ins
      </span>
    </div>
  );

  return (
    <BoardChartCard
      eyebrow={eyebrow}
      headline={headline}
      delta={subtitle}
      headerRight={legend}
      loading={loading}
    >
      <div className="h-[220px] w-full">
        {!mounted ? (
          <div className="h-full w-full rounded-[16px] bg-[var(--surface-elevated)]/60" />
        ) : data.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-[16px] bg-[var(--surface-elevated)] px-4 text-center text-xs text-[var(--ink-muted)]">
            No activity recorded in the last 14 days.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
              <defs>
                <linearGradient id={`reg-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent-ink)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--accent-ink)" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id={`chk-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--status-positive)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--status-positive)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="var(--border-hairline)"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--ink-muted)", fontSize: 11 }}
                interval="preserveStartEnd"
                minTickGap={18}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--ink-muted)", fontSize: 11 }}
              />
              <Tooltip content={<ActivityTooltip />} />
              <Area
                type="monotone"
                dataKey="registrations"
                stroke="var(--accent-ink)"
                strokeWidth={2}
                fill={`url(#reg-${gradientId})`}
                isAnimationActive={!prefersReducedMotion}
              />
              <Area
                type="monotone"
                dataKey="checkIns"
                stroke="var(--status-positive)"
                strokeWidth={2}
                fill={`url(#chk-${gradientId})`}
                isAnimationActive={!prefersReducedMotion}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </BoardChartCard>
  );
}
