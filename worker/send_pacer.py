"""One pacing/cooldown boundary per Telegram account, shared by live/history."""
import asyncio
import math
import time

MIN_SEND_GAP = 2.0


def safe_delay(value):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return MIN_SEND_GAP
    return max(MIN_SEND_GAP, number) if math.isfinite(number) else MIN_SEND_GAP


class SendCancelled(Exception):
    pass


class SendPacer:
    def __init__(self, clock=time.monotonic, sleep=asyncio.sleep):
        self.clock = clock
        self.sleep = sleep
        self.lock = asyncio.Lock()
        self.next_send = 0.0

    async def run(self, operation, delay=MIN_SEND_GAP, allowed=lambda: True, flood_extra=3.0):
        async with self.lock:
            remaining = self.next_send - self.clock()
            if remaining > 0:
                await self.sleep(remaining)
            # Pause, deleted/disabled rule and schedule may change while waiting.
            if not allowed():
                raise SendCancelled()
            try:
                return await operation()
            except Exception as error:
                # Telethon FloodWait carries seconds. Hold the same account's
                # live and history sends; other accounts have independent pacers.
                seconds = getattr(error, "seconds", None)
                if seconds is not None:
                    self.next_send = max(self.next_send, self.clock() + max(0, float(seconds)) + flood_extra)
                raise
            finally:
                self.next_send = max(self.next_send, self.clock() + safe_delay(delay))