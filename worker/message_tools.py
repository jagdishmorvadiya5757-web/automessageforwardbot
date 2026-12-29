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
PROTECTED_REASON = "Source content is protected by Telegram. Ask its owner for permission; protected media cannot be copied."
SIZE_REASON = "Media exceeds the clone file-size limit (default 50 MB)."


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
    limit = CAPTION_LIMIT if has_media else TEXT_LIMIT
    # Reserve space for the plan credit, including long media captions.
    watermark = str(rule.get("website_watermark") or "").strip()[:120]
    if watermark:
        body = out[:limit - len(watermark) - 2].rstrip()
        return f"{body}\n\n{watermark}" if body else watermark
    return out[:limit]


class CopyUnavailable(Exception):
    """Readable reason; never bypass Telegram's content restrictions."""


def is_link_preview(message):
    """A link preview is a web page card, not a file that can be sent."""
    media = getattr(message, "media", None)
    if media is None:
        return False
    return type(media).__name__ == "MessageMediaWebPage" or getattr(message, "web_preview", None) is not None


def has_file_media(message):
    return getattr(message, "media", None) is not None and not is_link_preview(message)


async def send_text(client, destination, text, reason=None):
    """Send text as a fresh post; `reason` explains why the media was left out."""
    if not text.strip():
        raise CopyUnavailable(reason or "Message is empty after text editing.")
    return await client.send_message(destination, text, parse_mode=None)


async def send_copy(client, destination, message, text, clone_mode=False):
    media = getattr(message, "media", None)
    if not has_file_media(message):
        # Text or link-only post: Telegram builds a fresh link preview itself.
        return await send_text(client, destination, text)
    if not clone_mode:
        try:
            return await client.send_file(destination, file=media, caption=text or "")
        except Exception as error:
            if type(error).__name__ != "ChatForwardsRestrictedError":
                raise
            return await send_text(client, destination, text, PROTECTED_REASON)

    # Clone is not an authorization bypass. Check both message and source chat.
    # When media cannot be copied, the edited caption is still delivered.
    chat = await message.get_chat()
    if getattr(message, "noforwards", False) or getattr(chat, "noforwards", False):
        return await send_text(client, destination, text, PROTECTED_REASON)
    photo = getattr(message, "photo", None)
    document = getattr(message, "document", None)
    if photo is None and document is None:
        return await send_text(client, destination, text, "Clone supports text, photos, video, audio and documents; this media type is not supported.")

    # Disk-backed download, one file at a time per user's forwarding queue.
    # Owner may reduce the cap; upper bound stays conservative for the free VM.
    max_bytes = min(50, max(1, int(os.environ.get("CLONE_MAX_MB", "50")))) * 1024 * 1024
    file_info = getattr(message, "file", None)
    size = getattr(file_info, "size", None)
    if size and size > max_bytes:
        return await send_text(client, destination, text, SIZE_REASON)
    async def progress(current, total):
        if current > max_bytes or (total and total > max_bytes):
            raise CopyUnavailable(SIZE_REASON)
    with tempfile.TemporaryDirectory(prefix="ff-clone-") as folder:
        filename = os.path.basename(getattr(file_info, "name", None) or ("photo.jpg" if photo is not None else "media"))
        try:
            path = await client.download_media(message, file=os.path.join(folder, filename), progress_callback=progress)
            if not path or not os.path.isfile(path):
                raise CopyUnavailable("Telegram could not download this media; check source access and retry.")
            if os.path.getsize(path) > max_bytes:
                raise CopyUnavailable(SIZE_REASON)
        except CopyUnavailable as error:
            return await send_text(client, destination, text, str(error))
        # Telegram's original media attributes preserve video/audio presentation.
        return await client.send_file(
            destination, file=path, caption=text or "", parse_mode=None,
            attributes=getattr(document, "attributes", None),
            force_document=bool(document and not (getattr(message, "video", None) or getattr(message, "audio", None) or getattr(message, "voice", None) or getattr(message, "sticker", None))),
            voice_note=bool(getattr(message, "voice", None)),
            video_note=bool(getattr(message, "video_note", None)),
        )
