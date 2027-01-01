"""ForwardFlow multi-user worker (v10).

One process runs many Telegram accounts. Each signed-up user with an active
subscription and a saved Telegram session gets a dedicated TelegramClient.
The worker is stateless across restarts: sessions live in the DB (encrypted)
and are pulled on-demand.

Auth model: the worker holds one WORKER_TOKEN (master token). Every API
call carries an `X-User-Id` header to tell the backend which user the call
is acting for.
"""
from __future__ import annotations

import asyncio
import os
import re
from datetime import datetime, timedelta, timezone
from typing import Optional

import httpx
from dotenv import load_dotenv
from telethon import TelegramClient, events
from telethon.errors import FloodWaitError, RPCError, SessionPasswordNeededError
from telethon.sessions import StringSession
from message_tools import transform_text, send_copy, has_file_media
from schedule_tools import schedule_reason
from send_pacer import SendPacer, SendCancelled, safe_delay

load_dotenv()

API_BASE_URL = os.environ["API_BASE_URL"].rstrip("/")
WORKER_TOKEN = os.environ["WORKER_TOKEN"]  # this is now the MASTER token
TG_API_ID = int(os.environ["TG_API_ID"])
TG_API_HASH = os.environ["TG_API_HASH"]
POLL_INTERVAL = int(os.environ.get("POLL_INTERVAL", "10"))
LOGIN_POLL_INTERVAL = float(os.environ.get("LOGIN_POLL_INTERVAL", "1.5"))
USERS_POLL_INTERVAL = float(os.environ.get("USERS_POLL_INTERVAL", "2"))
IDLE_POLL_INTERVAL = int(os.environ.get("IDLE_POLL_INTERVAL", "30"))
SPAWN_CONCURRENCY = int(os.environ.get("SPAWN_CONCURRENCY", "5"))
SPAWN_GAP = float(os.environ.get("SPAWN_GAP", "0.4"))
FORWARD_DELAY = safe_delay(os.environ.get("FORWARD_DELAY", "2"))
FLOOD_WAIT_EXTRA = float(os.environ.get("FLOOD_WAIT_EXTRA", "3"))

BASE_HEADERS = {"Authorization": f"Bearer {WORKER_TOKEN}"}
WORKER_VERSION = "2026-12-31-login-safety-v22"

http = httpx.AsyncClient(timeout=30)


def user_headers(user_id: str) -> dict:
    return {**BASE_HEADERS, "X-User-Id": user_id}


def normalize(entity: str) -> str:
    return str(entity).strip().lstrip("@").lower()


# ---------------------------------------------------------------------------
# Per-user runtime state
# ---------------------------------------------------------------------------
class UserRuntime:
    def __init__(self, user_id: str):
        self.user_id = user_id
        self.client: Optional[TelegramClient] = None
        self.rules_by_source: dict[str, list[dict]] = {}
        self.rules: list[dict] = []
        self.backfill_state: dict[str, str] = {}   # rule_id -> status from DB
        self.backfill_running: set[str] = set()
        self.my_id: Optional[int] = None
        self.forward_queue: "asyncio.Queue[dict]" = asyncio.Queue()
        self.login_ctx: dict = {"phone": None, "phone_code_hash": None}
        self.global_paused = True  # fail closed until the first successful rules poll
        self.watermark = ""
        self.send_pacer = SendPacer()
        self.forwarding_started = False
        self.pending = True  # supervisor flips this from the /users payload
        self.wake = asyncio.Event()  # set by supervisor to end an idle sleep early
        self._tasks: list[asyncio.Task] = []


    async def close(self):
        for t in self._tasks:
            t.cancel()
        if self.client:
            try:
                await self.client.disconnect()
            except Exception:
                pass


users: dict[str, UserRuntime] = {}


# ---------------------------------------------------------------------------
# API helpers (all user-scoped)
# ---------------------------------------------------------------------------
async def api_get(path: str, user_id: Optional[str] = None) -> Optional[dict]:
    try:
        headers = user_headers(user_id) if user_id else BASE_HEADERS
        r = await http.get(f"{API_BASE_URL}{path}", headers=headers)
        if not r.is_success:
            raise RuntimeError(f"HTTP {r.status_code}: {r.text[:500]}")
        return r.json()
    except Exception as e:
        print(f"[api] GET {path} failed: {e}")
        return None


async def api_post(path: str, user_id: Optional[str], body: dict) -> Optional[dict]:
    try:
        headers = user_headers(user_id) if user_id else BASE_HEADERS
        r = await http.post(f"{API_BASE_URL}{path}", headers=headers, json=body)
        if not r.is_success:
            raise RuntimeError(f"HTTP {r.status_code}: {r.text[:500]}")
        return r.json()
    except Exception as e:
        print(f"[api] POST {path} failed: {e}")
        return None


async def api_delete(path: str, user_id: str) -> Optional[dict]:
    try:
        r = await http.request(
            "DELETE", f"{API_BASE_URL}{path}", headers=user_headers(user_id)
        )
        if not r.is_success:
            raise RuntimeError(f"HTTP {r.status_code}: {r.text[:500]}")
        return r.json()
    except Exception as e:
        print(f"[api] DELETE {path} failed: {e}")
        return None


async def post_log(user_id: str, rule_id, status, detail, ref=None):
    await api_post(
        "/api/public/worker/logs",
        user_id,
        {"rule_id": rule_id, "status": status, "detail": detail, "source_msg_ref": ref},
    )


async def post_login_status(
    user_id: str,
    status: str,
    detail: str | None = None,
    pending_action=None,
    phone_code_hash: str | None = None,
):
    body = {"status": status, "detail": detail, "pending_action": pending_action}
    if phone_code_hash is not None:
        body["phone_code_hash"] = phone_code_hash
    await api_post(
        "/api/public/worker/login-status",
        user_id,
        body,
    )


async def reserve_forwarding_slot(user_id: str, rule_id: str) -> dict:
    result = await api_post(
        "/api/public/worker/forward-slots",
        user_id,
        {"rule_id": rule_id, "action": "reserve"},
    )
    if not result:
        return {"allowed": False}
    return result.get("result") or {"allowed": False}


async def release_forwarding_slot(user_id: str, rule_id: str):
    await api_post(
        "/api/public/worker/forward-slots",
        user_id,
        {"rule_id": rule_id, "action": "release"},
    )


async def push_channels(user_id: str, channels: list[dict]):
    result = await api_post("/api/public/worker/channels", user_id, {"channels": channels})
    if result:
        print(f"[{user_id[:8]}] synced {result.get('count', len(channels))} channels")
    return result


async def save_session(user_id: str, session_string: str, phone: Optional[str]):
    await api_post(
        "/api/public/worker/session",
        user_id,
        {"session_string": session_string, "phone": phone or ""},
    )


async def load_session(user_id: str) -> tuple[Optional[str], Optional[str], str]:
    data = await api_get("/api/public/worker/session", user_id)
    if not data:
        return None, None, "logged_out"
    return data.get("session_string"), data.get("phone"), data.get("status", "logged_out")


async def clear_session(user_id: str):
    await api_delete("/api/public/worker/session", user_id)


# ---------------------------------------------------------------------------
# Per-user Telegram plumbing
# ---------------------------------------------------------------------------
async def sync_channels(rt: UserRuntime):
    if not rt.client:
        return
    channels = []
    async for dialog in rt.client.iter_dialogs():
        entity = dialog.entity
        if dialog.is_channel:
            broadcast = getattr(entity, "broadcast", False)
            kind = "channel" if broadcast else "group"
            can_post = (not broadcast) or bool(getattr(entity, "admin_rights", None)) or bool(
                getattr(entity, "creator", False)
            )
        elif dialog.is_group:
            kind, can_post = "group", True
        elif getattr(entity, "bot", False):
            kind, can_post = "bot", True
        else:
            continue
        channels.append({
            "chat_id": str(dialog.id),
            "title": (dialog.name or "Untitled")[:256],
            "username": getattr(entity, "username", None),
            "kind": kind,
            "can_post": can_post,
        })
    result = await push_channels(rt.user_id, channels)
    if not result:
        await post_login_status(
            rt.user_id,
            "error",
            "Channel sync failed. Check the worker API URL and master token.",
        )


async def handle_login(rt: UserRuntime, state: dict):
    action = state.get("pending_action")
    if not action:
        rt.login_ctx["last_action"] = None
        return

    # The API clears pending_action only after we post the new status, so the
    # next poll can still show the same action. Skip repeats — otherwise
    # request_code runs twice and Telegram answers with ResendCodeRequest,
    # which wipes the awaiting_code state and kicks the user back to start.
    # Each new website request rewrites the row (new updated_at), so a resend
    # is always treated as a fresh request and is never skipped.
    action_key = f"{action}:{state.get('updated_at') or ''}"
    if action_key == rt.login_ctx.get("last_action"):
        return

    if action == "request_code":
        phone = state.get("phone")
        if not phone:
            await post_login_status(rt.user_id, "error", "No phone provided")
            return
        try:
            # Forget any earlier code so Telegram sends a brand-new one
            # (otherwise Telethon calls ResendCodeRequest, which often fails).
            try:
                rt.client._phone_code_hash.pop(phone, None)
            except Exception:
                pass
            sent = await rt.client.send_code_request(phone)
            rt.login_ctx["phone"] = phone
            rt.login_ctx["phone_code_hash"] = sent.phone_code_hash
            rt.login_ctx["last_action"] = action_key
            where = type(getattr(sent, "type", None)).__name__
            print(f"[{rt.user_id[:8]}] login code sent via {where}")
            await post_login_status(rt.user_id, "awaiting_code", phone_code_hash=sent.phone_code_hash)
        except FloodWaitError as e:
            rt.login_ctx["last_action"] = action_key
            mins = max(1, round(e.seconds / 60))
            await post_login_status(
                rt.user_id, "error",
                f"Telegram is limiting codes for this number. Please wait about {mins} minute(s) and try again.",
            )
        except Exception as e:
            await post_login_status(rt.user_id, "error", str(e))

    elif action == "submit_code":
        code = state.get("code")
        phone_code_hash = rt.login_ctx.get("phone_code_hash") or state.get("phone_code_hash")
        phone = rt.login_ctx.get("phone") or state.get("phone")
        if not phone_code_hash:
            await post_login_status(
                rt.user_id,
                "error",
                "OTP session expired. Press Send code again, then enter the new code.",
            )
            return
        try:
            await rt.client.sign_in(
                phone=phone,
                code=code,
                phone_code_hash=phone_code_hash,
            )
            session_string = rt.client.session.save()
            await save_session(rt.user_id, session_string, phone)
            await post_login_status(rt.user_id, "logged_in")
            await sync_channels(rt)
        except SessionPasswordNeededError:
            rt.login_ctx["last_action"] = action_key
            await post_login_status(rt.user_id, "password_needed")
        except Exception as e:
            await post_login_status(rt.user_id, "error", str(e))

    elif action == "submit_password":
        password = state.get("two_fa_password")
        try:
            await rt.client.sign_in(password=password)
            session_string = rt.client.session.save()
            await save_session(rt.user_id, session_string, rt.login_ctx.get("phone"))
            await post_login_status(rt.user_id, "logged_in")
            await sync_channels(rt)
        except Exception as e:
            await post_login_status(rt.user_id, "error", str(e))

    elif action == "logout":
        try:
            await rt.client.log_out()
        except Exception:
            pass
        await clear_session(rt.user_id)
        await post_login_status(rt.user_id, "logged_out")

    # Mark handled so the next poll (which may still show the same action
    # until the API write lands) does not run it again.
    rt.login_ctx["last_action"] = action_key


async def control_loop_for(rt: UserRuntime):
    """Login state machine + rule polling for one user."""
    while True:
        try:
            authorized = await rt.client.is_user_authorized()
            state = await api_get("/api/public/worker/login-state", rt.user_id) or {}

            if not authorized:
                await handle_login(rt, state)
            else:
                if rt.my_id is None:
                    try:
                        me = await rt.client.get_me()
                        rt.my_id = me.id
                        print(f"[{rt.user_id[:8]}] logged in as id={rt.my_id}")
                    except Exception as e:
                        print(f"[{rt.user_id[:8]}] get_me failed: {e}")

                action = state.get("pending_action")
                if action == "logout":
                    await handle_login(rt, state)
                    return  # runtime will be reaped by supervisor
                elif action == "sync_channels":
                    await post_login_status(rt.user_id, "logged_in")
                    await sync_channels(rt)
                elif action == "send_web_code" and rt.login_ctx.get("last_web") != f"{state.get('code')}:{state.get('updated_at')}":
                    # Website sign-in: deliver a one-time code to Saved Messages.
                    # Sent once per request (no duplicates while the API catches up).
                    rt.login_ctx["last_web"] = f"{state.get('code')}:{state.get('updated_at')}"
                    code = state.get("code") or ""
                    try:
                        await rt.client.send_message(
                            "me",
                            f"ForwardFlow website sign-in code: {code}\n\n"
                            "Do not share this code with anyone. Valid for one attempt.",
                        )
                        await post_login_status(rt.user_id, "logged_in", "web_code_sent")
                    except FloodWaitError as e:
                        await post_login_status(rt.user_id, "logged_in", f"Could not send code: Telegram asks to wait {e.seconds}s")
                    except Exception as e:
                        await post_login_status(rt.user_id, "logged_in", f"Could not send code: {e}")
                elif state.get("status") != "logged_in":
                    await post_login_status(rt.user_id, "logged_in")

                if not rt.forwarding_started:
                    rt.forwarding_started = True
                    rt._tasks.append(asyncio.create_task(refresh_rules(rt)))
                    rt._tasks.append(asyncio.create_task(forward_worker(rt)))
                    print(f"[{rt.user_id[:8]}] forwarding active")
        except Exception as e:
            print(f"[{rt.user_id[:8]}] control loop error: {e}")

        # Fast polling only while something is pending (login / logout / sync).
        # Idle logged-in users poll slowly so 500 users don't hammer the API.
        # A new sign-in request wakes us immediately instead of after 30s.
        try:
            await asyncio.wait_for(
                rt.wake.wait(), LOGIN_POLL_INTERVAL if rt.pending else IDLE_POLL_INTERVAL
            )
        except asyncio.TimeoutError:
            pass
        rt.wake.clear()


async def report_backfill(
    user_id: str,
    rule_id: str,
    status: Optional[str] = None,
    done: Optional[int] = None,
    detail: Optional[str] = None,
):
    body: dict = {"rule_id": rule_id}
    if status is not None:
        body["status"] = status
    if done is not None:
        body["done_count"] = done
    if detail is not None:
        body["detail"] = detail
    await api_post("/api/public/worker/backfill", user_id, body)


def entity_arg(value: str):
    raw = str(value).strip()
    if raw.startswith("@"):
        return raw
    try:
        return int(raw)
    except ValueError:
        return raw


def parse_day(value, end_of_day: bool = False) -> Optional[datetime]:
    if not value:
        return None
    try:
        base = datetime.fromisoformat(str(value)[:10])
    except ValueError:
        return None
    base = base.replace(tzinfo=timezone.utc)
    return base + timedelta(days=1) if end_of_day else base


async def run_backfill(rt: UserRuntime, rule: dict):
    """Copy the source channel's history (date range, oldest first) to the destination."""
    rule_id = str(rule["id"])
    user_id = rt.user_id
    done = 0
    try:
        start = parse_day(rule.get("backfill_from"))
        if start is None:
            await report_backfill(user_id, rule_id, status="error", detail="bad start date")
            return
        end = parse_day(rule.get("backfill_to"), end_of_day=True) or (
            datetime.now(timezone.utc) + timedelta(days=1)
        )

        await report_backfill(user_id, rule_id, status="running", done=0, detail="starting")

        source = await rt.client.get_entity(entity_arg(rule["source"]))
        dest = await rt.client.get_entity(entity_arg(rule["destination"]))

        try:
            delay = float(rule.get("forward_delay") or 0)
        except (TypeError, ValueError):
            delay = 0.0
        delay = safe_delay(max(delay, FORWARD_DELAY))

        scanned = 0
        async for message in rt.client.iter_messages(
            source, offset_date=start, reverse=True
        ):
            if rt.backfill_state.get(rule_id) == "cancelled":
                await report_backfill(
                    user_id, rule_id, status="cancelled", done=done, detail="stopped"
                )
                return

            # Pause history without losing its position. Re-read current rule after resume.
            while rt.global_paused and rt.backfill_state.get(rule_id) != "cancelled":
                await asyncio.sleep(POLL_INTERVAL)
            if rt.backfill_state.get(rule_id) == "cancelled":
                await report_backfill(user_id, rule_id, status="cancelled", done=done, detail="stopped")
                return
            current_rule = next((r for r in rt.rules if str(r["id"]) == rule_id), None)
            if current_rule is None:
                await report_backfill(user_id, rule_id, status="cancelled", done=done, detail="rule disabled")
                return
            rule = current_rule
            while schedule_reason(rule):
                await asyncio.sleep(POLL_INTERVAL)
                if rt.backfill_state.get(rule_id) == "cancelled":
                    await report_backfill(user_id, rule_id, status="cancelled", done=done, detail="stopped")
                    return
                current_rule = next((r for r in rt.rules if str(r["id"]) == rule_id), None)
                if current_rule is None:
                    await report_backfill(user_id, rule_id, status="cancelled", done=done, detail="rule disabled")
                    return
                rule = current_rule

            when = getattr(message, "date", None)
            if when is None:
                continue
            if when.tzinfo is None:
                when = when.replace(tzinfo=timezone.utc)
            if when < start:
                continue
            if when >= end:
                break

            scanned += 1
            text = message_text(message)
            if filter_reason(text, rule) or media_reason(message, rule):
                if scanned % 25 == 0:
                    await report_backfill(user_id, rule_id, done=done)
                continue

            slot = await reserve_forwarding_slot(user_id, rule_id)
            if not slot.get("allowed"):
                await report_backfill(
                    user_id, rule_id, status="done", done=done, detail="limit reached"
                )
                return

            sent = False
            for _attempt in range(5):
                try:
                    # Recheck current settings after a flood wait or pause.
                    while rt.global_paused or schedule_reason(rule):
                        if rt.backfill_state.get(rule_id) == "cancelled":
                            await release_forwarding_slot(user_id, rule_id)
                            return
                        await asyncio.sleep(POLL_INTERVAL)
                        rule = next((r for r in rt.rules if str(r["id"]) == rule_id), rule)
                    current_rule = next((r for r in rt.rules if str(r["id"]) == rule_id), None)
                    if current_rule is None:
                        await release_forwarding_slot(user_id, rule_id)
                        return
                    rule = current_rule
                    if rt.backfill_state.get(rule_id) == "cancelled":
                        await release_forwarding_slot(user_id, rule_id)
                        return
                    async def copy_history():
                        latest = next(r for r in rt.rules if str(r["id"]) == rule_id)
                        out_text = transform_text(text, {**latest, "website_watermark": rt.watermark}, has_file_media(message))
                        await send_copy(rt.client, dest, message, out_text or "", bool(latest.get("clone_mode")))
                    await rt.send_pacer.run(copy_history, delay, allowed=lambda: (
                        not rt.global_paused and rt.backfill_state.get(rule_id) != "cancelled"
                        and any(str(r["id"]) == rule_id and not schedule_reason(r) for r in rt.rules)
                    ), flood_extra=FLOOD_WAIT_EXTRA)
                    sent = True
                    break
                except SendCancelled:
                    await release_forwarding_slot(user_id, rule_id)
                    await report_backfill(user_id, rule_id, status="cancelled", done=done, detail="paused or rule unavailable")
                    return
                except FloodWaitError as e:
                    wait = float(getattr(e, "seconds", 0)) + FLOOD_WAIT_EXTRA
                    await report_backfill(
                        user_id, rule_id, done=done, detail=f"flood wait {int(wait)}s"
                    )
                    await asyncio.sleep(wait)
                except Exception as e:
                    await post_log(user_id, rule_id, "error", f"history: {e}", str(message.id))
                    break

            if sent:
                done += 1
                await post_log(
                    user_id, rule_id, "forwarded", "history copy", str(message.id)
                )
                if done % 5 == 0:
                    await report_backfill(user_id, rule_id, done=done)
            else:
                await release_forwarding_slot(user_id, rule_id)


        await report_backfill(
            user_id, rule_id, status="done", done=done, detail=f"{done} posts copied"
        )
    except Exception as e:
        await report_backfill(user_id, rule_id, status="error", done=done, detail=str(e))
    finally:
        rt.backfill_running.discard(rule_id)


async def refresh_rules(rt: UserRuntime):

    while True:
        data = await api_get("/api/public/worker/rules", rt.user_id)
        if data is None:
            rt.global_paused = True
            await asyncio.sleep(POLL_INTERVAL)
            continue
        rt.global_paused = data.get("global_paused") is True
        rt.watermark = str(data.get("watermark") or "")
        rules = data.get("rules", [])
        grouped: dict[str, list[dict]] = {}
        for rule in rules:
            key = normalize(rule["source"])
            grouped.setdefault(key, []).append(rule)
        rt.rules_by_source = grouped
        rt.rules = rules
        rt.backfill_state = {
            str(rule["id"]): str(rule.get("backfill_status") or "idle") for rule in rules
        }

        # Kick off any rule whose history backfill was requested from the dashboard.
        for rule in rules:
            rule_id = str(rule["id"])
            if (
                not rt.global_paused
                and rule.get("backfill_status") == "pending"
                and rule.get("backfill_from")
                and rule_id not in rt.backfill_running
            ):
                rt.backfill_running.add(rule_id)
                rt._tasks.append(asyncio.create_task(run_backfill(rt, dict(rule))))

        await asyncio.sleep(POLL_INTERVAL)



# ---------------------------------------------------------------------------
# Message filtering / forwarding
# ---------------------------------------------------------------------------
def _words(rule: dict, key: str) -> list[str]:
    raw = rule.get(key) or []
    out: list[str] = []
    for item in raw:
        if item is None:
            continue
        word = str(item).strip().lower()
        if word:
            out.append(word)
    return out


def filter_reason(text: str, rule: dict) -> Optional[str]:
    """Returns None when the message passes, else a human reason for the skip log."""
    text_l = (text or "").lower()
    allow = _words(rule, "include_keywords")
    block = _words(rule, "exclude_keywords")
    for word in block:
        if word in text_l:
            return f"blocked by word '{word}'"
    if allow and not any(word in text_l for word in allow):
        return "no allow word matched"
    return None


def matches_filters(text: str, rule: dict) -> bool:
    return filter_reason(text, rule) is None


def is_video_message(message) -> bool:
    """True when the message carries a real video (not a photo/gif/document)."""
    if message is None:
        return False
    if getattr(message, "video", None):
        return True
    document = getattr(message, "document", None)
    mime = str(getattr(document, "mime_type", "") or "")
    return mime.startswith("video/")


def media_kind(message) -> str:
    if message is None or getattr(message, "media", None) is None:
        return "text"
    if getattr(message, "photo", None):
        return "photo"
    if is_video_message(message):
        return "video"
    if getattr(message, "voice", None) or getattr(message, "audio", None):
        return "audio"
    if getattr(message, "document", None):
        return "document"
    return "other"


def media_reason(message, rule: dict) -> Optional[str]:
    """None when the message passes the media filters, else the skip reason."""
    mode = str(rule.get("media_filter") or "all").lower()
    if mode == "all" and rule.get("only_video_with_caption"):
        mode = "video_caption"
    if mode == "all":
        return None
    kind = media_kind(message)
    if mode == "video_caption":
        if kind != "video":
            return f"not a video ({kind})"
        if not (message_text(message) or "").strip():
            return "video has no caption"
        return None
    if kind != mode:
        return f"only {mode} allowed (got {kind})"
    return None


def message_text(message) -> str:
    """Full searchable text: body or media caption."""
    for attr in ("message", "raw_text", "text", "caption"):
        value = getattr(message, attr, None)
        if isinstance(value, str) and value:
            return value
    return ""


def source_keys_for_chat(chat) -> list[str]:
    keys = []
    if getattr(chat, "username", None):
        keys.append(normalize(chat.username))
    if getattr(chat, "id", None) is not None:
        keys.append(normalize(chat.id))
        keys.append(normalize(f"-100{chat.id}"))
    return keys


def peer_id_value(peer) -> Optional[int]:
    if peer is None:
        return None
    for attr in ("user_id", "channel_id", "chat_id", "id"):
        value = getattr(peer, attr, None)
        if value is not None:
            try:
                return int(value)
            except (TypeError, ValueError):
                return None
    try:
        return int(peer)
    except (TypeError, ValueError):
        return None


def same_user_id(value, expected: Optional[int]) -> bool:
    if value is None or expected is None:
        return False
    try:
        return abs(int(value)) == abs(int(expected))
    except (TypeError, ValueError):
        return False


def is_bot_chat(chat, matched_rules: list[dict]) -> bool:
    return bool(getattr(chat, "bot", False)) or any(
        rule.get("source_type") == "bot" for rule in matched_rules
    )


def message_sender_id(event) -> Optional[int]:
    message = event.message
    sender_id = getattr(event, "sender_id", None) or getattr(message, "sender_id", None)
    if sender_id is not None:
        try:
            return int(sender_id)
        except (TypeError, ValueError):
            return None
    return peer_id_value(getattr(message, "from_id", None))


async def is_message_from_me(event, my_id: Optional[int]) -> bool:
    message = event.message
    original_update = getattr(event, "original_update", None)
    if (
        bool(getattr(event, "out", False))
        or bool(getattr(message, "out", False))
        or bool(getattr(original_update, "out", False))
    ):
        return True
    sender_id = getattr(event, "sender_id", None) or getattr(message, "sender_id", None)
    if same_user_id(sender_id, my_id):
        return True
    from_id = peer_id_value(getattr(message, "from_id", None))
    if same_user_id(from_id, my_id):
        return True
    try:
        sender = await event.get_sender()
        if same_user_id(getattr(sender, "id", None), my_id):
            return True
    except Exception:
        pass
    return False


def make_message_handler(rt: UserRuntime):
    async def on_message(event):
        if rt.global_paused:
            return
        chat = await event.get_chat()
        keys = source_keys_for_chat(chat)
        matched = []
        for k in keys:
            matched.extend(rt.rules_by_source.get(k, []))
        if not matched:
            return

        is_from_me = await is_message_from_me(event, rt.my_id)
        bot_source = is_bot_chat(chat, matched)

        if bot_source and not same_user_id(message_sender_id(event), getattr(chat, "id", None)):
            return
        if is_from_me:
            return

        for rule in matched:
            text = message_text(event.message)

            window = schedule_reason(rule)
            if window:
                await post_log(rt.user_id, rule["id"], "skipped", window, str(event.message.id))
                continue

            reason = filter_reason(text, rule) or media_reason(event.message, rule)
            if reason:
                await post_log(rt.user_id, rule["id"], "skipped", reason, str(event.message.id))
                continue



            slot = await reserve_forwarding_slot(rt.user_id, rule["id"])
            if not slot.get("allowed"):
                detail = "limit reached; rule off" if slot.get("disabled") else "disabled or limit reached"
                await post_log(rt.user_id, rule["id"], "skipped", detail, str(event.message.id))
                continue

            await rt.forward_queue.put({
                "rule_id": rule["id"],
                "source": rule["source"],
                "destination": rule["destination"],
                "text": text,
                "message": event.message,
                "clone_mode": bool(rule.get("clone_mode")),
                "msg_ref": str(event.message.id),
                "delay": rule.get("forward_delay") or 0,
            })
    return on_message


async def forward_worker(rt: UserRuntime):
    while True:
        job = await rt.forward_queue.get()
        dest = job["destination"]
        try:
            entity = dest if dest.startswith("@") else int(dest) if dest.lstrip("-").isdigit() else dest
        except Exception:
            entity = dest

        try:
            rule_delay = float(job.get("delay") or 0)
        except (TypeError, ValueError):
            rule_delay = 0.0
        delay = safe_delay(max(rule_delay, FORWARD_DELAY))

        while True:
            try:
                # Check again after a delay or FloodWait: never send while paused.
                if rt.global_paused:
                    await release_forwarding_slot(rt.user_id, job["rule_id"])
                    break
                current_rule = next((r for r in rt.rules if r["id"] == job["rule_id"]), None)
                if current_rule is None or schedule_reason(current_rule):
                    await release_forwarding_slot(rt.user_id, job["rule_id"])
                    break
                message = job.get("message")
                async def copy_live():
                    latest = next(r for r in rt.rules if r["id"] == job["rule_id"])
                    out = transform_text(job["text"], {**latest, "website_watermark": rt.watermark}, has_file_media(message))
                    await send_copy(rt.client, entity, message, out, bool(latest.get("clone_mode")))
                await rt.send_pacer.run(copy_live, delay, allowed=lambda: (
                    not rt.global_paused and any(r["id"] == job["rule_id"] and not schedule_reason(r) for r in rt.rules)
                ), flood_extra=FLOOD_WAIT_EXTRA)
                await post_log(rt.user_id, job["rule_id"], "forwarded", f"to {dest}", job["msg_ref"])
                break
            except SendCancelled:
                await release_forwarding_slot(rt.user_id, job["rule_id"])
                break
            except FloodWaitError as e:
                wait = float(getattr(e, "seconds", 0)) + FLOOD_WAIT_EXTRA
                await post_log(rt.user_id, job["rule_id"], "waiting", f"flood limit, retry {int(wait)}s", job["msg_ref"])
                await asyncio.sleep(wait)
            except (RPCError, Exception) as e:
                await release_forwarding_slot(rt.user_id, job["rule_id"])
                await post_log(rt.user_id, job["rule_id"], "error", str(e), job["msg_ref"])
                break

        rt.forward_queue.task_done()


# ---------------------------------------------------------------------------
# Supervisor: adds/removes UserRuntimes based on the API's active-user list.
# ---------------------------------------------------------------------------
async def spawn_user(user_id: str):
    """Create a runtime + connected TelegramClient for one user."""
    session_str, phone, _status = await load_session(user_id)
    tg_session = StringSession(session_str) if session_str else StringSession()

    client = TelegramClient(tg_session, TG_API_ID, TG_API_HASH)
    await client.connect()

    rt = UserRuntime(user_id)
    rt.client = client
    rt.pending = True
    rt.login_ctx["phone"] = phone
    client.add_event_handler(make_message_handler(rt), events.NewMessage(incoming=True))
    users[user_id] = rt

    # control loop drives login + starts forwarding tasks once authorized
    rt._tasks.append(asyncio.create_task(control_loop_for(rt)))
    print(f"[supervisor] spawned user {user_id[:8]}")


async def reap_user(user_id: str):
    rt = users.pop(user_id, None)
    if rt:
        await rt.close()
        print(f"[supervisor] reaped user {user_id[:8]}")


async def supervisor():
    """Sync the local `users` dict with the API's active-user list."""
    while True:
        data = await api_get("/api/public/worker/users") or {}
        entries = data.get("users", [])
        wanted = {u["user_id"]: bool(u.get("pending", True)) for u in entries}

        for uid in list(users.keys()):
            if uid not in wanted:
                await reap_user(uid)

        # Keep each runtime's poll cadence in sync with the API view.
        for uid, pending in wanted.items():
            rt = users.get(uid)
            if rt:
                if pending and not rt.pending:
                    rt.wake.set()
                rt.pending = pending

        missing = [uid for uid in wanted if uid not in users]
        if missing:
            sem = asyncio.Semaphore(SPAWN_CONCURRENCY)

            async def spawn_guarded(uid: str, index: int):
                # Stagger connects so a restart with hundreds of users does not
                # open every Telegram socket in the same instant.
                await asyncio.sleep(index * SPAWN_GAP)
                async with sem:
                    try:
                        await spawn_user(uid)
                    except Exception as e:
                        print(f"[supervisor] spawn failed {uid[:8]}: {e}")

            await asyncio.gather(
                *(spawn_guarded(uid, i) for i, uid in enumerate(missing))
            )

        await asyncio.sleep(USERS_POLL_INTERVAL)


async def heartbeat():
    while True:
        try:
            any_user = next(iter(users), None)
            headers = user_headers(any_user) if any_user else BASE_HEADERS
            response = await http.post(
                f"{API_BASE_URL}/api/public/worker/heartbeat",
                headers=headers,
                json={
                    "version": WORKER_VERSION,
                    "active_clients": len(users),
                    "queued_messages": sum(rt.forward_queue.qsize() for rt in users.values()),
                },
            )
            if not response.is_success:
                print(f"[heartbeat] HTTP {response.status_code}: {response.text[:500]}")
        except Exception as e:
            print(f"[heartbeat] {e}")
        await asyncio.sleep(60)


async def main():
    print(f"[worker] version {WORKER_VERSION}")
    print(f"[worker] connected, syncing with {API_BASE_URL}")
    asyncio.create_task(heartbeat())
    asyncio.create_task(supervisor())
    while True:
        await asyncio.sleep(3600)


if __name__ == "__main__":
    asyncio.run(main())
