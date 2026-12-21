"""Safe per-rule transformations and fresh copies of permitted media."""
import os
import re
import tempfile

URL_RE = re.compile(r"(?:https?://|t\.me/|www\.)\S+", re.IGNORECASE)
# Email addresses and embedded identifiers do not count as Telegram mentions.
TELEGRAM_RE = re.compile(
    r"(?<![\w@/])(?:https?://)?(?:www\.)?(?:t\.me|telegram\.me)/[^\s<>]+"
    r"|(?<![\w@/])@[A-Za-z][A-Za-z0-9_]{4,31}(?![\w])", re.IGNORECASE
)
TRAILING_PUNCTUATION = ".,!?;:)]}"
CAPTION_LIMIT = 1024
TEXT_LIMIT = 4096


def clean_telegram_references(text, replacement=""):
    def replace(match):
        value = match.group(0)
        suffix = ""
        if not value.startswith("@"):
            clean = value.rstrip(TRAILING_PUNCTUATION)
            suffix = value[len(clean):]
        return replacement + suffix
    return TELEGRAM_RE.sub(replace, text)


def transform_text(text, rule, has_media=False):
    out = text or ""
    if rule.get("regex_cleaner"):
        out = clean_telegram_references(out, str(rule.get("regex_replacement") or ""))
    for item in rule.get("replacements") or []:
        if not isinstance(item, dict):
            continue
        src = str(item.get("from") or "")
        dst = str(item.get("to") or "")
        if src == "__ALL_LINKS__":
            out = URL_RE.sub(lambda _match: dst, out)
        elif src:
            out = out.replace(src, dst)
    header = str(rule.get("header_text") or "").strip()
    footer = str(rule.get("footer_text") or "").strip()
    if header:
        out = f"{header}\n\n{out}" if out.strip() else header
    if footer:
        out = f"{out}\n\n{footer}" if out.strip() else footer
    return out[:CAPTION_LIMIT if has_media else TEXT_LIMIT]


class CopyUnavailable(Exception):
    """Readable reason; never bypass Telegram's content restrictions."""


async def send_copy(client, destination, message, text, clone_mode=False):
    media = getattr(message, "media", None)
    if not clone_mode:
        if media is not None:
            return await client.send_file(destination, file=media, caption=text or "")
        if not text.strip():
            raise CopyUnavailable("Message is empty after text editing.")
        return await client.send_message(destination, text)

    # Clone is not an authorization bypass. Check both message and source chat.
    chat = await message.get_chat()
    if getattr(message, "noforwards", False) or getattr(chat, "noforwards", False):
        raise CopyUnavailable("Source content is protected by Telegram. Ask its owner for permission; clone cannot bypass protection.")
    photo = getattr(message, "photo", None)
    document = getattr(message, "document", None)
    if photo is None and document is None:
        if media is not None and getattr(message, "web_preview", None) is None:
            raise CopyUnavailable("Clone supports text, photos, video, audio and documents; this media type is not supported.")
        if not text.strip():
            raise CopyUnavailable("Message is empty after text editing.")
        return await client.send_message(destination, text, parse_mode=None)

    # Disk-backed download, one file at a time per user's forwarding queue.
    # Owner may reduce the cap; upper bound stays conservative for the free VM.
    max_bytes = min(50, max(1, int(os.environ.get("CLONE_MAX_MB", "50")))) * 1024 * 1024
    file_info = getattr(message, "file", None)
    size = getattr(file_info, "size", None)
    if size and size > max_bytes:
        raise CopyUnavailable("Media exceeds the clone file-size limit (default 50 MB).")
    async def progress(current, total):
        if current > max_bytes or (total and total > max_bytes):
            raise CopyUnavailable("Media exceeds the clone file-size limit (default 50 MB).")
    with tempfile.TemporaryDirectory(prefix="ff-clone-") as folder:
        filename = os.path.basename(getattr(file_info, "name", None) or ("photo.jpg" if photo is not None else "media"))
        path = await client.download_media(message, file=os.path.join(folder, filename), progress_callback=progress)
        if not path or not os.path.isfile(path):
            raise CopyUnavailable("Telegram could not download this media; check source access and retry.")
        if os.path.getsize(path) > max_bytes:
            raise CopyUnavailable("Media exceeds the clone file-size limit (default 50 MB).")
        # Telegram's original media attributes preserve video/audio presentation.
        return await client.send_file(
            destination, file=path, caption=text or "", parse_mode=None,
            attributes=getattr(document, "attributes", None),
            force_document=bool(document and not (getattr(message, "video", None) or getattr(message, "audio", None) or getattr(message, "voice", None) or getattr(message, "sticker", None))),
            voice_note=bool(getattr(message, "voice", None)),
            video_note=bool(getattr(message, "video_note", None)),
        )
