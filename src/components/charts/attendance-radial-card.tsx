"use client";

import * as React from "react";
import { useReducedMotion } from "motion/react";
import { PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer } from "recharts";
import { BoardChartCard } from "./board-chart-card";

interface AttendanceRadialCardProps {
  checkedIn: number;
  registered: number;
  eyebrow?: string;
  loading?: boolean;
}

export function AttendanceRadialCard({
  checkedIn,
  registered,
  eyebrow = "Check-In Progress",
  loading = false,
}: AttendanceRadialCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const completionPct =
    registered > 0 ? Math.min(100, Math.round((checkedIn / registered) * 100)) : 0;
  const remaining = Math.max(0, registered - checkedIn);

  const chartData = [
    {
      name: "Attendance",
      value: completionPct,
      fill: "var(--status-positive)",
    },
  ];

  return (
    <BoardChartCard
      eyebrow={eyebrow}
      headline={`${completionPct}%`}
      delta={
        registered > 0
          ? `${checkedIn.toLocaleString()} of ${registered.toLocaleString()} checked in`
          : "Waiting for registrations"
      }
      loading={loading}
    >
      <div className="flex flex-col items-center gap-3">
        <div className="relative h-[168px] w-full">
          {!mounted ? (
            <div className="h-full w-full rounded-[16px] bg-[var(--surface-elevated)]/60" />
          ) : (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <RadialBarChart
                cx="50%"
                cy="54%"
                innerRadius="68%"
                outerRadius="94%"
                barSize={12}
                data={chartData}
                startAngle={210}
                endAngle={-30}
              >
                <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                <RadialBar
                  background={{ fill: "var(--surface-muted)" }}
                  dataKey="value"
                  cornerRadius={8}
                  isAnimationActive={!prefersReducedMotion}
                />
              </RadialBarChart>
            </ResponsiveContainer>
          )}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-2">
            <span className="font-mono text-2xl font-bold tracking-[-0.02em] text-[var(--ink-primary)] tabular-nums">
              {completionPct}%
            </span>
            <span className="text-[11px] font-medium text-[var(--ink-muted)]">Arrived</span>
          </div>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 rounded-[16px] bg-[var(--surface-elevated)] p-3">
          <div>
            <span className="block text-[10px] font-semibold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
              Checked In
            </span>
            <span className="font-mono text-base font-semibold text-[var(--status-positive)] tabular-nums">
              {checkedIn.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-semibold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
              Remaining
            </span>
            <span className="font-mono text-base font-semibold text-[var(--ink-primary)] tabular-nums">
              {remaining.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </BoardChartCard>
  );
}
