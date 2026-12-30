import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildEventIcs,
  downloadEventIcs,
  escapeIcsText,
  foldIcsLine,
  formatIcsUtcDate,
} from "@/lib/ics";

describe("ics calendar generator", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("formats UTC dates in RFC 5545 YYYYMMDDTHHMMSSZ format", () => {
    expect(formatIcsUtcDate("2027-06-15T14:30:05.000Z")).toBe("20270615T143005Z");
    expect(formatIcsUtcDate(new Date("2027-01-02T03:04:05.000Z"))).toBe("20270102T030405Z");
    expect(() => formatIcsUtcDate("not-a-date")).toThrow(/Invalid date/);
  });

  it("escapes backslashes, semicolons, commas, and newlines", () => {
    expect(escapeIcsText("A\\B; C, D\r\nLine 2\nLine 3")).toBe(
      "A\\\\B\\; C\\, D\\nLine 2\\nLine 3"
    );
  });

  it("folds lines longer than 75 UTF-8 octets with CRLF + space without splitting multi-byte chars", () => {
    const encoder = new TextEncoder();
    const longLine = `SUMMARY:${"é".repeat(50)}`;
    const folded = foldIcsLine(longLine);
    const physicalLines = folded.split("\r\n");

    expect(physicalLines.length).toBeGreaterThan(1);
    expect(physicalLines[1]?.startsWith(" ")).toBe(true);
    for (const part of physicalLines) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(folded.replace(/\r\n /g, "")).toBe(longLine);
  });

  it("builds a valid RFC 5545 VCALENDAR / VEVENT with CRLF endings", () => {
    const ics = buildEventIcs({
      id: "evt-123",
      title: "Gather Summit, 2027; Part 1",
      description: "Join us\\learn.\nBring your pass.",
      venueName: "Main Hall",
      venueAddress: "100 Market St, San Francisco",
      startsAt: "2027-06-15T16:00:00.000Z",
      endsAt: "2027-06-15T18:30:00.000Z",
      url: "https://gather.example.com/events/evt-123",
      dtStamp: "2027-06-01T00:00:00.000Z",
    });

    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);

    const unfolded = ics.replace(/\r\n /g, "");
    const lines = unfolded.split("\r\n").filter(Boolean);

    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("VERSION:2.0");
    expect(lines).toContain("CALSCALE:GREGORIAN");
    expect(lines).toContain("METHOD:PUBLISH");
    expect(lines).toContain("BEGIN:VEVENT");
    expect(lines).toContain("UID:evt-123@gather");
    expect(lines).toContain("DTSTAMP:20270601T000000Z");
    expect(lines).toContain("DTSTART:20270615T160000Z");
    expect(lines).toContain("DTEND:20270615T183000Z");
    expect(lines).toContain("SUMMARY:Gather Summit\\, 2027\\; Part 1");
    expect(lines).toContain("DESCRIPTION:Join us\\\\learn.\\nBring your pass.");
    expect(lines).toContain("LOCATION:Main Hall\\, 100 Market St\\, San Francisco");
    expect(lines).toContain("URL:https://gather.example.com/events/evt-123");
    expect(lines).toContain("END:VEVENT");
    expect(lines[lines.length - 1]).toBe("END:VCALENDAR");
  });

  it("omits optional fields when null or empty", () => {
    const ics = buildEventIcs({
      id: "evt-456",
      title: "Minimal Event",
      description: null,
      venueName: null,
      venueAddress: "   ",
      startsAt: "2027-06-15T16:00:00.000Z",
      endsAt: "2027-06-15T18:30:00.000Z",
      url: null,
      dtStamp: "2027-06-01T00:00:00.000Z",
    });

    expect(ics).not.toContain("DESCRIPTION:");
    expect(ics).not.toContain("LOCATION:");
    expect(ics).not.toContain("URL:");
  });

  it("triggers browser blob download and always revokes object URL in finally", () => {
    const createObjectURL = vi.fn().mockReturnValue("blob:gather-ics-1");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

    const click = vi.fn(() => {
      throw new Error("Simulated click failure");
    });
    const remove = vi.fn();
    const anchor = {
      href: "",
      download: "",
      style: { display: "" },
      click,
      remove,
    };

    const createElement = vi.fn().mockReturnValue(anchor);
    const appendChild = vi.fn();
    vi.stubGlobal("document", {
      createElement,
      body: { appendChild },
    });

    expect(() =>
      downloadEventIcs({
        id: "evt-789",
        title: "Design Review!",
        startsAt: "2027-06-15T16:00:00.000Z",
        endsAt: "2027-06-15T17:00:00.000Z",
      })
    ).toThrow("Simulated click failure");

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(anchor.href).toBe("blob:gather-ics-1");
    expect(anchor.download).toBe("design-review.ics");
    expect(appendChild).toHaveBeenCalledWith(anchor);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:gather-ics-1");
  });
});
