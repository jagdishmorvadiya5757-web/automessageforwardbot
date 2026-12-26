import { describe, expect, it } from "vitest";
import { channelInSection, channelMatches } from "./channel-sections";
import type { ChannelRow } from "./rules.functions";

const chat: ChannelRow = { id: "a", chat_id: "-100123456", title: "New channel name", username: null, kind: "channel", can_post: false };
describe("channel sections", () => {
  it("private channels need no public link", () => {
    expect(channelInSection(chat, "private-channels")).toBe(true);
    expect(channelInSection(chat, "public-channels")).toBe(false);
  });
  it("public channels have a username", () => {
    expect(channelInSection({ ...chat, username: "news" }, "public-channels")).toBe(true);
    expect(channelInSection({ ...chat, username: "news" }, "private-channels")).toBe(false);
  });
  it("groups are separate from channels, public or private", () => {
    expect(channelInSection({ ...chat, kind: "group" }, "private-groups")).toBe(true);
    expect(channelInSection({ ...chat, kind: "group", username: "group" }, "public-groups")).toBe(true);
    expect(channelInSection(chat, "private-groups")).toBe(false);
  });
  it("bot usernames do not put bots in public channels", () => {
    const bot = { ...chat, kind: "bot", username: "helperbot" };
    expect(channelInSection(bot, "bots")).toBe(true);
    expect(channelInSection(bot, "public-channels")).toBe(false);
  });
  it("posting sections use recorded posting permissions, not an assumed admin role", () => {
    expect(channelInSection(chat, "posting-channels")).toBe(false);
    expect(channelInSection({ ...chat, can_post: true }, "posting-channels")).toBe(true);
    expect(channelInSection({ ...chat, kind: "group", can_post: true }, "posting-groups")).toBe(true);
  });
  it("search finds title, username or permanent id after a rename", () => {
    expect(channelMatches(chat, " new channel ")).toBe(true);
    expect(channelMatches(chat, "-100123456")).toBe(true);
    expect(channelMatches({ ...chat, username: "news" }, "@NEWS")).toBe(true);
    expect(channelMatches(chat, "missing")).toBe(false);
  });
});