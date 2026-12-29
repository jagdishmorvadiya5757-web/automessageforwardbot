import unittest
from datetime import datetime, timezone
from schedule_tools import schedule_reason

class ScheduleTests(unittest.TestCase):
    def test_india_and_nepal(self):
        now = datetime(2026, 12, 28, 3, 30, tzinfo=timezone.utc)
        rule = dict(schedule_enabled=True, schedule_start="09:00", schedule_end="10:00", schedule_days=[1], schedule_tz_offset=330)
        self.assertIsNone(schedule_reason(rule, now))
        rule['schedule_tz_offset'] = 345
        self.assertIsNone(schedule_reason(rule, now))
        self.assertEqual(schedule_reason(rule, datetime(2026,12,28,5,0,tzinfo=timezone.utc)), 'outside scheduled hours')
    def test_dst_offsets_from_feed(self):
        rule = dict(schedule_enabled=True, schedule_start='09:00', schedule_end='10:00', schedule_tz_offset=-300)
        self.assertIsNone(schedule_reason(rule, datetime(2026,1,15,14,0,tzinfo=timezone.utc)))
        rule['schedule_tz_offset'] = -240
        self.assertIsNone(schedule_reason(rule, datetime(2026,7,15,13,0,tzinfo=timezone.utc)))
    def test_overnight_uses_start_day(self):
        rule = dict(schedule_enabled=True, schedule_start='22:00', schedule_end='06:00', schedule_days=[1], schedule_tz_offset=0)
        self.assertIsNone(schedule_reason(rule, datetime(2026,12,29,2,0,tzinfo=timezone.utc)))
        self.assertEqual(schedule_reason(rule, datetime(2026,12,30,2,0,tzinfo=timezone.utc)), 'outside scheduled days')
