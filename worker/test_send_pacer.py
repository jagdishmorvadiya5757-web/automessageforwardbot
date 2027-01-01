import asyncio
import unittest
from send_pacer import SendPacer, SendCancelled, safe_delay


class Clock:
    def __init__(self):
        self.now = 0.0

    async def sleep(self, amount):
        self.now += amount
        await asyncio.sleep(0)


class PacerTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.clock = Clock()
        self.pacer = SendPacer(lambda: self.clock.now, self.clock.sleep)
        self.times = []

    async def send(self):
        self.times.append(self.clock.now)

    async def test_live_and_history_share_minimum_gap(self):
        await asyncio.gather(self.pacer.run(self.send, 0), self.pacer.run(self.send, 0), self.pacer.run(self.send, 1))
        self.assertEqual(self.times, [0, 2, 4])

    async def test_custom_delay_is_kept(self):
        await self.pacer.run(self.send, 5)
        await self.pacer.run(self.send, 0)
        self.assertEqual(self.times, [0, 5])

    async def test_flood_wait_blocks_all_sends_for_that_account_only(self):
        class Flood(Exception):
            seconds = 30
        async def fail():
            raise Flood()
        with self.assertRaises(Flood):
            await self.pacer.run(fail)
        other = SendPacer(lambda: self.clock.now, self.clock.sleep)
        await other.run(self.send)
        await self.pacer.run(self.send)
        self.assertEqual(self.times, [0, 33])

    async def test_recheck_after_wait(self):
        await self.pacer.run(self.send)
        with self.assertRaises(SendCancelled):
            await self.pacer.run(self.send, allowed=lambda: False)
        self.assertEqual(self.times, [0])

    async def test_nonfinite_negative_and_invalid_delay(self):
        for value in [0, -5, None, "bad", float("nan"), float("inf")]:
            self.assertEqual(safe_delay(value), 2)

    async def test_gap_starts_after_send_completes(self):
        async def slow():
            await self.clock.sleep(4)
        await self.pacer.run(slow)
        await self.pacer.run(self.send)
        self.assertEqual(self.times, [6])