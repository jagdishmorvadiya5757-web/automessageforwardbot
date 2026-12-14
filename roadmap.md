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
Stopped early (credits ran out). Only the groundwork is in; no screen has changed yet.
- [x] `deploy/oracle-postgres/11_public_id_and_name.sql`: `profiles.public_id` (unique, FF-XXXXXXXX), auto-fill trigger, backfill of existing users. Not yet run on the Oracle VM; nothing reads the column yet.
- [x] Helpers: `src/lib/public-id.ts`, `public-id.server.ts`, `display-name.ts` (name rule 2-40, phone mask), `plan-display.ts`, `page-head.ts`, `avatar-image.ts`, `admin-guard.server.ts`, admin colours in `src/styles.css`, tests in `account-identity.test.ts`.
- [ ] Profile server functions return/ensure `public_id`; name rule 2-40; wallet transfer by public ID.
- [ ] Home redesign (remove Server and Start time rows, "Hi, <name>", ID chip, plan card, masked phone card).
- [ ] `/welcome` name step before Home; sign-in lands on `/app/home`.
- [ ] User panel: 8 sections, hamburger drawer, Activity with rule filter, Wallet moved into Rewards, Plan page limits/comparison.
- [ ] Admin panel at `/admin/*` with its own dark layout, guarded server-side by the existing admin role; `/app/admin`, `/app/health`, `/app/worker`, `/app/wallet` redirect.
- [ ] Owner-only "Switch side" control; admin Users search by public ID and user profile view.
