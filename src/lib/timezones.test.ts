import { describe, expect, it } from "vitest";
import { DEFAULT_TIMEZONE, TIMEZONES, allTimezones, isKnownTimezone, liveScheduleOffset, offsetLabel, tzOffsetMinutes } from "./timezones";

describe("saved time zone", () => {
  it("defaults to India and lists India first", () => {
    expect(DEFAULT_TIMEZONE).toBe("Asia/Kolkata");
    expect(TIMEZONES[0]?.value).toBe("Asia/Kolkata");
  });

  it("turns a zone into the schedule offset in minutes", () => {
    const winter = new Date("2026-01-15T12:00:00Z");
    const summer = new Date("2026-07-15T12:00:00Z");
    expect(tzOffsetMinutes("Asia/Kolkata", winter)).toBe(330);
    expect(tzOffsetMinutes("Asia/Kathmandu", winter)).toBe(345);
    expect(tzOffsetMinutes("UTC", winter)).toBe(0);
    expect(tzOffsetMinutes("America/New_York", winter)).toBe(-300);
    expect(tzOffsetMinutes("America/New_York", summer)).toBe(-240);
  });

  it("accepts any real zone and rejects invented ones", () => {
    expect(isKnownTimezone("Asia/Kolkata")).toBe(true);
    expect(isKnownTimezone("Pacific/Auckland")).toBe(true);
    expect(isKnownTimezone("America/Argentina/Buenos_Aires")).toBe(true);
    expect(isKnownTimezone("Mars/Olympus")).toBe(false);
    expect(isKnownTimezone("")).toBe(false);
  });

  it("offers zones for countries outside the common list", () => {
    const values = allTimezones().map((t) => t.value);
    expect(values[0]).toBe("Asia/Kolkata");
    expect(values).toContain("Pacific/Auckland");
    expect(values).toContain("Africa/Cairo");
    expect(new Set(values).size).toBe(values.length);
    expect(offsetLabel("Asia/Kolkata", new Date("2026-01-15T12:00:00Z"))).toBe("UTC+05:30");
    expect(offsetLabel("America/New_York", new Date("2026-01-15T12:00:00Z"))).toBe("UTC-05:00");
  });

  it("follows daylight saving for a saved zone and keeps the rule's offset otherwise", () => {
    expect(liveScheduleOffset("Europe/London", 0, new Date("2026-01-15T12:00:00Z"))).toBe(0);
    expect(liveScheduleOffset("Europe/London", 0, new Date("2026-07-15T12:00:00Z"))).toBe(60);
    expect(liveScheduleOffset(undefined, 330)).toBe(330);
    expect(liveScheduleOffset("Mars/Olympus", 330)).toBe(330);
  });
});
