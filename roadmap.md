# Current work
- [x] Remove unfinished Home, rule modifier and Profile controls; connect existing actions to real pages.
- [x] Wire Home daily check-in to the existing rewards claim with real success/error messages.
- [x] Add optional external Telegram link configuration; hide news row while empty.
- [x] Check imports, dead-button wording and typecheck; obtain independent review.
- [ ] Live signed-in Home/Profile/Rules and real check-in verification — blocked by unavailable preview sign-in; no backend or auth changes authorized.

Review note: Claude is not connected here. Independent review suggestions to change wallet destinations and plan gating contradicted this task and were not applied.

# Global pause and time zone
- [x] `deploy/oracle-postgres/10_user_settings.sql` adds `global_paused` and `timezone` to `public.profiles` (re-runnable).
- [x] Profile: "Pause all forwarding" switch and Time zone dropdown, saved per user.
- [x] Rules page: yellow paused banner with Resume; new rule schedules use the saved time zone.
- [ ] Run `10_user_settings.sql` on the Oracle VM, then publish — waits on the owner.
- [ ] Signed-in check of the switch, dropdown and banner — blocked by unavailable preview sign-in.

## Worker changes needed
The worker on the Oracle VM was not changed. Until it is, the pause switch is saved but forwarding continues.
- `GET /api/public/worker/rules` now also returns `global_paused` (boolean) and `timezone` (IANA name, default `Asia/Kolkata`) next to `rules`, for that user.
- In `refresh_rules`, store both on the user's runtime. While `global_paused` is true, skip live forwarding and backfill for that user before any filter runs: do not forward, do not write a forwarding log, and do not increase skipped or error counters. Resume normally when it turns false; rule `enabled` values stay untouched.
- For schedule checks, compute the current time with the user's `timezone` (e.g. `zoneinfo.ZoneInfo`) instead of the fixed `schedule_tz_offset`; fall back to `schedule_tz_offset` when `timezone` is missing or invalid.

# Home redesign, public IDs, name onboarding, user/admin panels
Stopped again part-way (credits ran out). SQL to run on the Oracle VM: `sudo -u postgres psql -d forwardflow -f deploy/oracle-postgres/11_public_id_and_name.sql`.
- [x] `11_public_id_and_name.sql` and helpers (public ID, name rule, phone mask, admin colours).
- [x] Profile server functions return/ensure `public_id`; name rule 2-40 and not phone-like; wallet transfer by public ID ("No account with that ID").
- [x] Server functions ready but not yet used by a screen: `getMyActivity` (logs.functions), `getAdminUserDetail` and `listAllForwardingLogs` (admin.functions, behind assertAdmin); admin users list carries `publicId`.
- [x] `/welcome` name step; app layout sends users without a real name there; sign-in lands on `/app/home`.
- [x] User layout: 8 sections, hamburger drawer, tab row, no admin links; owner-only "Switch side" (server-confirmed).
- [x] `/admin` shell guarded server-side (non-admins go to `/app/home`), showing the overview. Interim: its other links still open the old `/app/admin`, `/app/health`, `/app/worker` pages.
- [ ] Home redesign (still shows Server/Start time rows and the internal ID; use `PublicIdChip`, `MaskedPhone`, `UserAvatar`, plan-display, real reward data).
- [ ] Activity page with rule filter and counters; Wallet section inside Rewards and `/app/wallet` redirect; Plan page limits/comparison; Profile (public ID chip, masked phone, 2-40 name input, wallet links).
- [ ] Admin pages under `/admin/*` (Users + user detail, Payments & Plans, Announcements, Maintenance, Health, Worker, Logs) with sidebar layout; redirect the old admin URLs.
- [ ] Signed-in check of every screen above (preview sign-in unavailable so far).
