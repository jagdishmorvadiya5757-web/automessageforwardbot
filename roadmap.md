# Six requirements from imp_development.pdf

## Current work
- [ ] Fix unpaid-number OTP discovery and nullable login-status reports; regression tests.
- [ ] Verify Clone/Regex remain hidden and stripped server-side for normal users.
- [ ] Real account deletion confirmation, transactional cleanup and retained anti-trial identity history; Oracle SQL 15 requires owner application.
- [ ] Turnstile widget and verification; activation waits for owner keys.
- [ ] Minimum two-second per-account send gap shared by live/history and account-level FloodWait cooldown; tests.
- [ ] Persistent new/returning eligibility foundation. Razorpay connection was skipped: recurring checkout, mandate/refund and trial activation remain blocked.
- [ ] Website and worker tests, browser checks, independent review, final commit.

## Earlier owner-dependent tasks
- [ ] Real Oracle/Telegram forwarding, maintenance, pauses, watermark and DST checks.
- [ ] Publish website and pull/restart worker on Oracle after this change.
- [ ] Full post-login redesign and dynamic admin plans from earlier discussion are separate from this six-feature PDF.
- [ ] Dialog broadcast, multi-worker/public APIs and monthly posting-cap guarantees excluded.
