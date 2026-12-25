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
- [x] Reuse `11_public_id_and_name.sql` and the committed public-ID, name, phone and admin-theme helpers; no duplicate user table.
- [x] Home: name/avatar, copyable public ID, current plan/status/expiry, Renew/Activate links, masked phone, Telegram status and actual rewards. Removed Server/Start time rows and internal ID display.
- [x] First-login name step (2–40 characters, phone-only names rejected); name editable in Profile. Fixed the name-step navigation loop during browser verification.
- [x] User menu: exactly eight sections, mobile drawer and quick tabs; admin-only Switch side confirmed by server role.
- [x] Activity: own rule counters, rule filter in URL, recent logs and empty/error states.
- [x] Wallet lives inside Rewards; `/app/wallet` redirects to `/app/rewards#wallet`; Profile links point to the section.
- [x] Plan: status, expiry, rule limit, comparison from ENTITLEMENTS, Renew scroll, Activate form and existing payment links preserved.
- [x] Profile: public ID, masked phone, 2–40 name editor, photo helper, actual wallet balance, existing time zone/pause/help/legal settings.
- [x] Separate admin sidebar/drawer with amber ADMIN badge: Overview, Users/search/detail, Payments & Plans tabs, Announcements, Maintenance, Health, Worker, Logs/audit/cleanup.
- [x] Old `/app/admin`, `/app/health`, `/app/worker` URLs redirect to their matching admin pages. Every admin page inherits server-confirmed role gate; admin functions use the shared fail-closed assertAdmin check.
- [x] 18 tests passed; build/typecheck OK. Browser checks on 384px mobile and 1280px desktop passed with mocked RPC responses: all new screens, name gate/Continue, phone toggle, Profile save/pause, rule filter, admin-only switch visibility and redirects.
- [ ] Real signed-in data/save/transfer/key/plan/block checks — preview sign-in refused because hosted database is unavailable. Mocked checks verify UI only, not Oracle writes or real authorization.
- [ ] Run `11_public_id_and_name.sql` on the Oracle VM — owner action. Until then public IDs show as not assigned; name fallback still works; public-ID transfers cannot resolve recipients.
- [ ] Publish after applying required SQL and checking real accounts — owner action.

## Oracle SQL commands
Run from the repository root on the Oracle VM. Existing files are re-runnable and were not rewritten or applied to Lovable Cloud in this task.
```bash
# If not already applied: saved pause/time zone columns
sudo -u postgres psql -v ON_ERROR_STOP=1 -d forwardflow -f deploy/oracle-postgres/10_user_settings.sql
# Required for unique public IDs, automatic assignment and existing-user backfill
sudo -u postgres psql -v ON_ERROR_STOP=1 -d forwardflow -f deploy/oracle-postgres/11_public_id_and_name.sql
# Verify the backfill: both results should be zero
sudo -u postgres psql -d forwardflow -c "SELECT count(*) AS missing_public_ids FROM public.profiles WHERE public_id IS NULL; SELECT count(*) AS duplicate_public_ids FROM (SELECT public_id FROM public.profiles GROUP BY public_id HAVING count(*) > 1) d;"
```

## Verification limits
- Real Telegram OTP, payment webhook and forwarding engine were not changed or exercised.
- Existing admin security-code sign-in route is unchanged. Its successful sign-in and actual owner role could not be verified here.
- No payment-history table was invented: Payments & Plans explains that payment history stays with the payment provider.
- Activity skipped/error counters are bounded retained-log counts, not lifetime totals; the screen states the limit.
- Global pause only stops messages after the owner updates the separate worker as described above.
- Domain, business/support email and live payment setup were discussed separately; they are not part of this panel-completion request.

## Changed/new files for this continuation
- `AGENTS.md`
- `roadmap.md`
- `src/components/account/PublicIdChip.tsx`
- `src/components/account/WalletSection.tsx`
- `src/components/admin/AdminHome.tsx`
- `src/components/admin/AdminTools.tsx`
- `src/components/admin/HealthPanel.tsx`
- `src/components/admin/PlansPanel.tsx`
- `src/components/admin/UserPlanEditor.tsx`
- `src/components/admin/WorkerPanel.tsx`
- `src/lib/activity-tally.test.ts`
- `src/lib/admin-guard.test.ts`
- `src/lib/admin-overview.functions.ts`
- `src/lib/admin-search.test.ts`
- `src/lib/admin-search.ts`
- `src/lib/admin-stats.functions.ts`
- `src/lib/health.functions.ts`
- `src/lib/license.functions.ts`
- `src/lib/logs.functions.ts`
- `src/lib/plans.functions.ts`
- `src/lib/system.functions.ts`
- `src/lib/wallet.functions.ts`
- `src/routeTree.gen.ts` (router-generated)
- `src/routes/_authenticated/admin.announcements.tsx`
- `src/routes/_authenticated/admin.health.tsx`
- `src/routes/_authenticated/admin.index.tsx`
- `src/routes/_authenticated/admin.logs.tsx`
- `src/routes/_authenticated/admin.maintenance.tsx`
- `src/routes/_authenticated/admin.plans.tsx`
- `src/routes/_authenticated/admin.tsx`
- `src/routes/_authenticated/admin.users.tsx`
- `src/routes/_authenticated/admin.users_.$id.tsx`
- `src/routes/_authenticated/admin.worker.tsx`
- `src/routes/_authenticated/app.admin.tsx`
- `src/routes/_authenticated/app.health.tsx`
- `src/routes/_authenticated/app.home.tsx`
- `src/routes/_authenticated/app.logs.tsx`
- `src/routes/_authenticated/app.plan.tsx`
- `src/routes/_authenticated/app.profile.tsx`
- `src/routes/_authenticated/app.rewards.tsx`
- `src/routes/_authenticated/app.tsx`
- `src/routes/_authenticated/app.wallet.tsx`
- `src/routes/_authenticated/app.worker.tsx`
- `src/routes/_authenticated/welcome.tsx`

# Clone and Regex — current request
- [x] Add per-rule Clone mode and fixed-pattern Regex username/Telegram-link cleaner with optional replacement username.
- [x] Persist options in the existing forwarding_rules table via new re-runnable `12_clone_and_regex.sql`; authenticated user ownership checks are preserved. New options fail clearly instead of silently dropping when SQL is missing; old rules still save via existing fallbacks.
- [x] Send options in the authenticated worker rules feed; missing columns default to disabled.
- [x] Update both live and history worker paths using `worker/message_tools.py`: fresh permitted media download/upload, 50 MB maximum, automatic temporary-file cleanup, protected-content refusal. Regex runs before existing replacements/header/footer. No AI API key.
- [x] Keep auth/OTP, payment webhook and plan-limits unchanged. Clone/Regex available to active plans provisionally; owner will specify assignments later.
- [x] Automated checks: 22 TypeScript tests, 14 Python tests including actual live/history orchestration with fake clients; phone/desktop sample-data UI checks passed. Build/typecheck OK.
- [ ] Owner: apply pending Oracle SQL 07–11, then 12; deploy updated website and both worker files; restart existing worker service. No SQL has been run on the VM or Lovable Cloud here.
- [ ] Real Telegram test: permitted photo/video/document/text, protected-source refusal, error/counter behavior, disk cleanup. Requires owner's VM deployment and an authorized Telegram account; no real Telegram calls made here.

## SQL and worker deployment note
From the updated repository root on the Oracle VM, run only pending scripts, in order. Back up first. `ON_ERROR_STOP` stops that script at the first error; the shell loop also stops.
```bash
for sql in 07_profile_and_blocking 08_paid_plans 09_admin_tools 10_user_settings 11_public_id_and_name 12_clone_and_regex; do
  sudo -u postgres psql -v ON_ERROR_STOP=1 -d forwardflow -f "deploy/oracle-postgres/${sql}.sql" || break
done
```
Deploy/publish the website after SQL. Update both `worker/main.py` and `worker/message_tools.py` in the actual VM service working directory (or rebuild the existing container). Restart the existing service using its real configured name; no guessed service name is supplied.

### Changed/new files — Clone/Regex
- `src/routes/_authenticated/app.index.tsx`
- `src/routes/api/public/worker/rules.ts`
- `src/lib/rules.functions.ts`
- `src/lib/forwarding-options.ts`
- `src/lib/forwarding-options.test.ts`
- `deploy/oracle-postgres/12_clone_and_regex.sql`
- `worker/main.py`
- `worker/message_tools.py`
- `worker/test_message_tools.py`
- `worker/README.md`
- `AGENTS.md`, `roadmap.md`

### Limits (not promises)
Clone is not protected-chat bypass and does not guarantee resolution of every Telegram media error. Regex cleans plain message/caption strings, not hidden hyperlink entities or text in media. Albums remain individual media sends as before; album grouping is not added. Global pause/time-zone worker handoff remains separately pending; this request does not implement it.

# Link preview fix and caption fallback — 22 Dec
- [x] `worker/message_tools.py`: posts whose only "media" is a link preview are sent as text (fixes "Cannot use MessageMediaWebPage as file" in normal and Clone mode); such posts keep the 4096 text limit.
- [x] Caption fallback: when media cannot be copied (protected source, over 50 MB, unsupported type, failed download) the edited caption is posted alone; with no caption the log shows the reason. Normal mode does the same on Telegram's protected-chat refusal.
- [x] `worker/main.py` uses `has_file_media`; version `2026-12-22-link-preview-v20`. 21 Python tests pass.
- [x] Not built by decision: downloading and re-posting media from channels with "Restrict saving content". The protected check stays.
- [x] Links such as diskwala: already covered by the rule's existing "replace all links" field (needs http(s):// or www.); the Regex switch stays Telegram-only.
- [ ] Owner: on the VM `git pull`, restart the worker, confirm the version line, then retest XYZ 2 with a link post.
- [ ] Still open from discussion: remove the dummy test user, rename ForwardFlow to EaseMyChannel (after the domain is bought), global-pause worker hookup.

# Current request: optional rule features and admin tests
- [ ] Blank feature count + unique dropdowns; preserve existing settings, reset removed settings, mobile layout.
- [ ] Preserve rule-list position after editing/saving/deleting.
- [ ] Admin-only isolated test scenarios; no public fixed-OTP shortcut.
- [ ] Safe admin deletion, protected owner/admin accounts; manual SQL if required.
- [ ] Current plan locks only; future allocations wait for owner.
- [ ] Unit tests, browser checks, build check and commit.
Planned files: app.index.tsx, rule-features.ts/tests, admin.users.tsx, AdminTestSandbox.tsx, admin-testing.functions.ts, admin-testing.ts/tests, numbered Oracle SQL, roadmap.md. Auth/OTP and worker remain unchanged.

# 25 Dec continuation — current checklist
- [ ] Finish Add feature editor; preserve old settings and stable list position.
- [ ] Remove user Rewards/Wallet/Credits and licence activation surfaces; redirect old URLs.
- [ ] Update monthly ₹99/₹249 and yearly ₹999/₹2,499; remove trial/rewards public claims.
- [ ] Existing trials stop immediately; manual Oracle catalogue update without changing payment links silently.
- [ ] Admin flood-limit last-24-hours view with server filters and pagination.
- [ ] Check admin sandbox/deletion, unit tests, browser UI, clean typecheck, review and commit.
- [ ] Owner deployment/payment verification: Oracle SQL 13/14, matching Razorpay links and recurring billing setup.
