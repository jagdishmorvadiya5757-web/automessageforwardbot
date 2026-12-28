// Turns plain notice text into text and safe link parts (web links, t.me links, @usernames).
export type TextPart = { text: string; href?: string };

const LINK_RE = /https?:\/\/[^\s<>]+|(?:www\.|t\.me\/|telegram\.me\/)[^\s<>]+|@[A-Za-z][A-Za-z0-9_]{4,31}/gi;
const TRAILING = /[.,!?;:)\]}'"]+$/;

export function linkify(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  const push = (value: string) => {
    if (!value) return;
    const prev = parts[parts.length - 1];
    if (prev && !prev.href) prev.text += value;
    else parts.push({ text: value });
  };
  for (const match of text.matchAll(LINK_RE)) {
    const start = match.index ?? 0;
    let value = match[0];
    const before = start > 0 ? (text[start - 1] ?? "") : "";
    // "mail@example.com" and "x/@name" are not Telegram usernames.
    if (/[\w@/.]/.test(before)) continue;
    if (!value.startsWith("@")) value = value.replace(TRAILING, "");
    if (!value) continue;
    const href = value.startsWith("@")
      ? `https://t.me/${value.slice(1)}`
      : /^https?:\/\//i.test(value)
        ? value
        : `https://${value}`;
    push(text.slice(last, start));
    parts.push({ text: value, href });
    last = start + value.length;
  }
  push(text.slice(last));
  return parts;
}

const DISMISSED_KEY = "ff-dismissed-notices";

/** Notice ids this browser has closed; kept short so storage never grows. */
export function readDismissed(storage: Pick<Storage, "getItem">): string[] {
  try {
    const raw = JSON.parse(storage.getItem(DISMISSED_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function addDismissed(storage: Pick<Storage, "getItem" | "setItem">, id: string): string[] {
  const next = [...readDismissed(storage).filter((v) => v !== id), id].slice(-50);
  try {
    storage.setItem(DISMISSED_KEY, JSON.stringify(next));
  } catch {
    /* private mode: stays hidden for this visit only */
  }
  return next;
}
