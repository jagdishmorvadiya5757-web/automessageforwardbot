import { describe, expect, it } from "vitest";
import { addDismissed, linkify, readDismissed } from "./linkify";

describe("announcement links", () => {
  it("makes web links, Telegram links and usernames clickable", () => {
    expect(linkify("Join @MyChannel or t.me/mygroup, see https://example.com/a.")).toEqual([
      { text: "Join " },
      { text: "@MyChannel", href: "https://t.me/MyChannel" },
      { text: " or " },
      { text: "t.me/mygroup", href: "https://t.me/mygroup" },
      { text: ", see " },
      { text: "https://example.com/a", href: "https://example.com/a" },
      { text: "." },
    ]);
  });
  it("leaves emails and script text as plain text", () => {
    expect(linkify("mail@example.com javascript:alert(1)")).toEqual([{ text: "mail@example.com javascript:alert(1)" }]);
  });
});

describe("closed announcements", () => {
  it("stay closed after a reload", () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    expect(readDismissed(storage)).toEqual([]);
    addDismissed(storage, "a1");
    addDismissed(storage, "a1");
    expect(readDismissed(storage)).toEqual(["a1"]);
  });
  it("ignores broken stored data", () => {
    expect(readDismissed({ getItem: () => "{oops" })).toEqual([]);
  });
});
