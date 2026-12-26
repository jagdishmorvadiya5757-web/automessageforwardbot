import type { ChannelRow } from "./rules.functions";

export const CHANNEL_SECTIONS = [
  { key: "all", label: "All chats" },
  { key: "private-channels", label: "Private channels" },
  { key: "public-channels", label: "Public channels" },
  { key: "private-groups", label: "Private groups" },
  { key: "public-groups", label: "Public groups" },
  { key: "bots", label: "Bots" },
  { key: "posting-channels", label: "Can post · Channels" },
  { key: "posting-groups", label: "Can post · Groups" },
] as const;
export type ChannelSection = (typeof CHANNEL_SECTIONS)[number]["key"];

export function channelInSection(c: ChannelRow, section: string): boolean {
  const publicChat = !!c.username?.trim();
  switch (section) {
    case "private-channels": return c.kind === "channel" && !publicChat;
    case "public-channels": return c.kind === "channel" && publicChat;
    case "private-groups": return c.kind === "group" && !publicChat;
    case "public-groups": return c.kind === "group" && publicChat;
    case "bots": return c.kind === "bot";
    case "posting-channels": return c.kind === "channel" && c.can_post;
    case "posting-groups": return c.kind === "group" && c.can_post;
    default: return true;
  }
}

export function channelMatches(c: ChannelRow, query: string): boolean {
  const text = query.trim().toLowerCase().replace(/^@/, "");
  return [c.title, c.username ?? "", c.chat_id].some(value => value.toLowerCase().includes(text));
}