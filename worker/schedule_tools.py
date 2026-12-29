"""Schedule checks shared by live and history forwarding. No network or session access."""
from datetime import datetime, timedelta, timezone


def _hhmm(value):
    if not value:
        return None
    try:
        hh, mm = str(value).strip().split(":")[:2]
        hh, mm = int(hh), int(mm)
        return hh * 60 + mm if 0 <= hh < 24 and 0 <= mm < 60 else None
    except (ValueError, TypeError):
        return None


def schedule_reason(rule, now=None):
    if not rule.get("schedule_enabled"):
        return None
    start = _hhmm(rule.get("schedule_start"))
    end = _hhmm(rule.get("schedule_end"))
    if start is None or end is None or start == end:
        return None
    local = (now or datetime.now(timezone.utc)) + timedelta(minutes=int(rule.get("schedule_tz_offset") or 0))
    minutes = local.hour * 60 + local.minute
    weekday = (local.weekday() + 1) % 7
    if start < end:
        inside = start <= minutes < end
        day_of_window = weekday
    else:
        inside = minutes >= start or minutes < end
        day_of_window = weekday if minutes >= start else (weekday - 1) % 7
    days = [int(d) for d in (rule.get("schedule_days") or []) if str(d).strip() != ""]
    if days and day_of_window not in days:
        return "outside scheduled days"
    if not inside:
        return "outside scheduled hours"
    return None
