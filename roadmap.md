# Maintenance, notices, time zones and watermark

## Current request
- [x] PDF read; dialog broadcast excluded.
- [x] Maintenance blocks normal-user rule creation, editing and deletion server-side; admin repairs and turning rules off remain available.
- [x] Landing-page maintenance banner; signed-in notice and read-only editor controls.
- [x] Announcement dismissal remembered on this browser; safe web/Telegram links clickable.
- [x] Search all runtime-supported country time zones; offsets recalculated per worker poll for DST. Existing rule offset retained when profile timezone is unavailable.
- [x] Account-wide and platform-wide emergency pause enforced on incoming, queued and history posts without changing individual enabled states.
- [x] Premium-only website footer; configurable on Admin > Maintenance; Premium Pro/admin exempt. Space reserved for long captions.
- [x] 63 TypeScript and 31 Python tests pass. Browser sample-data checks pass at 384×857 and 1280×1800: public maintenance, linked announcements, dismissal across reload, time-zone search/save, and read-only Rules. Latest build clean.
- [x] Real signed-in preview check attempted but restored session redirected to /auth. Browser checks used mocked reads/writes, not live Oracle or Telegram.
- [x] Independent server/worker review completed: no critical or high findings.

## Owner-dependent deployment
- [ ] Publish website changes, pull updated source on Oracle and restart forwardflow service. New worker version: 2026-12-28-maintenance-watermark-v21. No new SQL required beyond previously supplied settings tables.
- [ ] Verify real Telegram text/photo/video with captions, live/history sends, maintenance rule lock, account pause/resume and emergency pause. Pause is observed on the next worker poll; in-flight Telegram sends cannot be undone.
- [x] Owner chose EaseMyChannel as the Premium watermark name; default updated.

## Earlier owner-dependent work
- [ ] Razorpay recurring billing and matching monthly/yearly purchase links; real purchase/refund checks.
- [ ] Oracle SQL 13/14 reported applied by owner, not independently queried here.
- [ ] Full post-login visual redesign remains separate and unstarted.
- [ ] Dialog broadcast, multi-worker/public APIs and monthly posting-cap guarantees excluded.
