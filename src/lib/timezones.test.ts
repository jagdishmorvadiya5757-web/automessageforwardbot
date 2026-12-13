import { describe, expect, it } from "vitest";
import { DEFAULT_TIMEZONE, TIMEZONES, isKnownTimezone, tzOffsetMinutes } from "./timezones";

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

  it("rejects zones outside the list", () => {
    expect(isKnownTimezone("Asia/Kolkata")).toBe(true);
    expect(isKnownTimezone("Mars/Olympus")).toBe(false);
  });
});
