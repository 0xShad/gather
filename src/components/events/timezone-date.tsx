"use client";

import * as React from "react";

interface TimezoneDateProps {
  iso: string;
  showTime?: boolean;
  showUtcTooltip?: boolean;
  className?: string;
}

function formatLocal(iso: string, showTime: boolean): { text: string; utc: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return { text: iso, utc: iso };
  }

  const text = new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(showTime
      ? {
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short",
        }
      : {}),
  }).format(date);

  const utc = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(date);

  return { text, utc };
}

export function TimezoneDate({
  iso,
  showTime = true,
  showUtcTooltip = true,
  className,
}: TimezoneDateProps) {
  const { text, utc } = React.useMemo(() => formatLocal(iso, showTime), [iso, showTime]);

  return (
    <time dateTime={iso} title={showUtcTooltip ? `UTC: ${utc}` : undefined} className={className}>
      {text}
    </time>
  );
}
