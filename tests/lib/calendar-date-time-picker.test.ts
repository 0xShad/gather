import { describe, expect, it } from "vitest";
import {
  addMinutesToLocalDateTime,
  buildMonthGrid,
  formatLocalDateTime,
  parseLocalDateTime,
} from "@/components/ui/calendar-date-time-picker";

describe("parseLocalDateTime", () => {
  it("parses valid YYYY-MM-DDTHH:mm strings", () => {
    expect(parseLocalDateTime("2026-12-30T18:00")).toEqual({
      year: 2026,
      month: 12,
      day: 30,
      hour: 18,
      minute: 0,
    });
    expect(parseLocalDateTime("2024-02-29T00:05")).toEqual({
      year: 2024,
      month: 2,
      day: 29,
      hour: 0,
      minute: 5,
    });
    expect(parseLocalDateTime("2026-01-01T23:59")).toEqual({
      year: 2026,
      month: 1,
      day: 1,
      hour: 23,
      minute: 59,
    });
  });

  it("rejects malformed strings and invalid calendar dates or times", () => {
    expect(parseLocalDateTime("")).toBeNull();
    expect(parseLocalDateTime("2026-12-30")).toBeNull();
    expect(parseLocalDateTime("2026-12-30 18:00")).toBeNull();
    expect(parseLocalDateTime("2026-12-30T18:00:00")).toBeNull();
    expect(parseLocalDateTime("not-a-date")).toBeNull();

    // Out-of-range month/day/time
    expect(parseLocalDateTime("2026-00-10T10:00")).toBeNull();
    expect(parseLocalDateTime("2026-13-01T10:00")).toBeNull();
    expect(parseLocalDateTime("2026-02-29T10:00")).toBeNull(); // 2026 is not a leap year
    expect(parseLocalDateTime("2026-04-31T10:00")).toBeNull();
    expect(parseLocalDateTime("2026-12-30T24:00")).toBeNull();
    expect(parseLocalDateTime("2026-12-30T12:60")).toBeNull();
  });
});

describe("formatLocalDateTime", () => {
  it("formats parts with zero-padding", () => {
    expect(
      formatLocalDateTime({
        year: 2026,
        month: 3,
        day: 5,
        hour: 9,
        minute: 5,
      })
    ).toBe("2026-03-05T09:05");

    expect(
      formatLocalDateTime({
        year: 2026,
        month: 12,
        day: 31,
        hour: 23,
        minute: 59,
      })
    ).toBe("2026-12-31T23:59");
  });
});

describe("buildMonthGrid", () => {
  it("builds a 42-cell grid with leading previous-month and trailing next-month days", () => {
    // Dec 1, 2026 is a Tuesday (weekday index 2)
    const grid = buildMonthGrid(2026, 12);
    expect(grid).toHaveLength(42);

    // Leading days from Nov 2026
    expect(grid[0]).toEqual({
      year: 2026,
      month: 11,
      day: 29,
      inCurrentMonth: false,
      dateKey: "2026-11-29",
    });
    expect(grid[1]).toEqual({
      year: 2026,
      month: 11,
      day: 30,
      inCurrentMonth: false,
      dateKey: "2026-11-30",
    });

    // First and last days of Dec 2026
    expect(grid[2]).toEqual({
      year: 2026,
      month: 12,
      day: 1,
      inCurrentMonth: true,
      dateKey: "2026-12-01",
    });
    expect(grid[32]).toEqual({
      year: 2026,
      month: 12,
      day: 31,
      inCurrentMonth: true,
      dateKey: "2026-12-31",
    });

    // Trailing days roll over to Jan 2027
    expect(grid[33]).toEqual({
      year: 2027,
      month: 1,
      day: 1,
      inCurrentMonth: false,
      dateKey: "2027-01-01",
    });
    expect(grid[41]).toEqual({
      year: 2027,
      month: 1,
      day: 9,
      inCurrentMonth: false,
      dateKey: "2027-01-09",
    });
  });

  it("handles January year rollback to previous December", () => {
    // Jan 1, 2026 is a Thursday (weekday index 4)
    const grid = buildMonthGrid(2026, 1);
    expect(grid).toHaveLength(42);
    expect(grid[0]).toEqual({
      year: 2025,
      month: 12,
      day: 28,
      inCurrentMonth: false,
      dateKey: "2025-12-28",
    });
    expect(grid[3]).toEqual({
      year: 2025,
      month: 12,
      day: 31,
      inCurrentMonth: false,
      dateKey: "2025-12-31",
    });
    expect(grid[4]).toEqual({
      year: 2026,
      month: 1,
      day: 1,
      inCurrentMonth: true,
      dateKey: "2026-01-01",
    });
  });

  it("handles leap year February vs non-leap year February", () => {
    const leapGrid = buildMonthGrid(2024, 2);
    const leapDays = leapGrid.filter((c) => c.inCurrentMonth);
    expect(leapDays).toHaveLength(29);
    expect(leapDays[28]?.dateKey).toBe("2024-02-29");

    const nonLeapGrid = buildMonthGrid(2026, 2);
    const nonLeapDays = nonLeapGrid.filter((c) => c.inCurrentMonth);
    expect(nonLeapDays).toHaveLength(28);
    expect(nonLeapDays[27]?.dateKey).toBe("2026-02-28");
  });
});

describe("addMinutesToLocalDateTime", () => {
  it("adds duration minutes within the same day", () => {
    expect(addMinutesToLocalDateTime("2026-12-30T18:00", 60)).toBe("2026-12-30T19:00");
    expect(addMinutesToLocalDateTime("2026-12-30T18:15", 120)).toBe("2026-12-30T20:15");
    expect(addMinutesToLocalDateTime("2026-12-30T10:30", 180)).toBe("2026-12-30T13:30");
  });

  it("rolls over across midnight, month, and year boundaries", () => {
    expect(addMinutesToLocalDateTime("2026-12-30T23:30", 60)).toBe("2026-12-31T00:30");
    expect(addMinutesToLocalDateTime("2026-12-31T23:00", 120)).toBe("2027-01-01T01:00");
    expect(addMinutesToLocalDateTime("2026-01-01T00:30", -60)).toBe("2025-12-31T23:30");
  });

  it("returns null for invalid inputs", () => {
    expect(addMinutesToLocalDateTime("", 60)).toBeNull();
    expect(addMinutesToLocalDateTime("2026-02-30T12:00", 60)).toBeNull();
    expect(addMinutesToLocalDateTime("2026-12-30T18:00", Number.NaN)).toBeNull();
  });
});
