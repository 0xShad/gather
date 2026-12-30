export interface IcsEventInput {
  id: string;
  title: string;
  description?: string | null;
  venueName?: string | null;
  venueAddress?: string | null;
  startsAt: Date | string;
  endsAt: Date | string;
  url?: string | null;
  dtStamp?: Date | string;
}

const MAX_ICS_LINE_OCTETS = 75;
const utf8Encoder = new TextEncoder();

/**
 * Formats a Date or ISO-8601 timestamp into RFC 5545 UTC format (`YYYYMMDDTHHMMSSZ`).
 */
export function formatIcsUtcDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date provided for ICS export: ${String(value)}`);
  }

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Escapes RFC 5545 TEXT property values (`\\`, `\,`, `\;`, and `\n`).
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

/**
 * Folds a single RFC 5545 content line at 75 UTF-8 octets using CRLF + space.
 */
export function foldIcsLine(line: string): string {
  if (utf8Encoder.encode(line).length <= MAX_ICS_LINE_OCTETS) {
    return line;
  }

  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;
  let maxBytes = MAX_ICS_LINE_OCTETS;

  for (const char of line) {
    const charBytes = utf8Encoder.encode(char).length;
    if (currentBytes + charBytes > maxBytes && current.length > 0) {
      chunks.push(current);
      current = ` ${char}`;
      currentBytes = 1 + charBytes;
      maxBytes = MAX_ICS_LINE_OCTETS;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks.join("\r\n");
}

/**
 * Builds an RFC 5545 `VCALENDAR` / `VEVENT` string with UTC timestamps and CRLF folding.
 */
export function buildEventIcs(event: IcsEventInput): string {
  const location = [event.venueName?.trim(), event.venueAddress?.trim()]
    .filter((part): part is string => Boolean(part))
    .join(", ");

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Gather//Event Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(event.id)}@gather`,
    `DTSTAMP:${formatIcsUtcDate(event.dtStamp ?? new Date())}`,
    `DTSTART:${formatIcsUtcDate(event.startsAt)}`,
    `DTEND:${formatIcsUtcDate(event.endsAt)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
  ];

  const description = event.description?.trim();
  if (description) {
    lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
  }

  if (location) {
    lines.push(`LOCATION:${escapeIcsText(location)}`);
  }

  const url = event.url?.trim();
  if (url) {
    lines.push(`URL:${url}`);
  }

  lines.push("END:VEVENT", "END:VCALENDAR");

  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}

function sanitizeFilename(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

/**
 * Triggers a browser `.ics` file download for the given event.
 */
export function downloadEventIcs(event: IcsEventInput): void {
  const ics = buildEventIcs(event);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `${sanitizeFilename(event.title) || "event"}.ics`;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
