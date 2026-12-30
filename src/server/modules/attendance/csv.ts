const FORMULA_PREFIX_PATTERN = /^[=+\-@\t\r]/;
const RFC4180_NEEDS_QUOTES_PATTERN = /[",\r\n]/;

export interface AttendeeExportRow {
  registrationId: string;
  attendeeName: string;
  attendeeEmail: string;
  registrationStatus: string;
  registeredAt: string;
  ticketStatus: string;
  checkedIn: boolean;
  checkedInAt: string | null;
}

const CSV_HEADERS = [
  "registration_id",
  "attendee_name",
  "attendee_email",
  "registration_status",
  "registered_at",
  "ticket_status",
  "checked_in",
  "checked_in_at",
] as const;

/**
 * Escapes a single CSV cell per RFC-4180 and neutralizes spreadsheet formula injection
 * by prefixing leading `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote (`'`).
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }

  let text = String(value);
  if (FORMULA_PREFIX_PATTERN.test(text)) {
    text = `'${text}`;
  }

  if (RFC4180_NEEDS_QUOTES_PATTERN.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

export function buildAttendeesCsv(rows: AttendeeExportRow[]): string {
  const lines: string[] = [CSV_HEADERS.join(",")];

  for (const row of rows) {
    lines.push(
      [
        escapeCsvCell(row.registrationId),
        escapeCsvCell(row.attendeeName),
        escapeCsvCell(row.attendeeEmail),
        escapeCsvCell(row.registrationStatus),
        escapeCsvCell(row.registeredAt),
        escapeCsvCell(row.ticketStatus),
        escapeCsvCell(row.checkedIn ? "true" : "false"),
        escapeCsvCell(row.checkedInAt ?? ""),
      ].join(",")
    );
  }

  return lines.join("\r\n");
}
