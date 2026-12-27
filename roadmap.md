# Current work — 26 Dec completion

## Completed and checked
- [x] Mobile-friendly Channels sections: All chats, private/public channels, private/public groups, bots, posting channels/groups; counts and name/username/Chat ID search in URL.
- [x] Copy Chat ID with success/error feedback; numeric IDs resolve to synced names in the existing rule picker. Private chats do not require public links.
- [x] Existing Resync request reused; poll the channel list every 5 seconds for up to a minute, without claiming the worker finished.
- [x] Missing/renamed-chat FAQs and visible Plans FAQ category; removed stale Rewards label.
- [x] Add feature editor retains existing settings, clears intentionally removed features and preserves list position after save/edit/delete. Mobile picker width and icon-button labels corrected.
- [x] Previous changes checked: user Rewards/Wallet/Credits and licence activation removed; legacy URLs redirect; four catalogue prices ₹99/₹249/₹999/₹2,499; paid-only entitlement logic and trial-ending SQL prepared.
- [x] Previous admin sandbox/deletion safeguards and 24-hour flood filters/cursor paging checked by unit tests; sandbox and flood navigation exercised with mock responses.
- [x] 52 TypeScript unit tests and 21 Python worker regression tests passed. No worker code changed in this request.
- [x] Browser UI checks at 384×857 and 1280×1800: category selection, Copy ID clipboard, search/URL reload, empty state, Resync request; existing rule settings retained in submitted payload; save/delete list position; prices and removed sections; dummy sandbox and flood older/newest navigation; public FAQs. Sample responses and mock writes only.
- [x] Latest build entry is clean. No auth/OTP, payment webhook, schema or worker change in this request.

## Owner-dependent work
- [ ] Apply `deploy/oracle-postgres/13_admin_testing.sql` and `14_paid_only_catalogue.sql` to Oracle after backup. SQL is re-runnable; not executed here. Earlier 07–12 application was reported by owner, not queried here.
- [ ] Configure matching Razorpay monthly/yearly links and recurring billing, then verify real purchases. ₹2 refund and delayed auto-debit are not implemented or verified by this task.
- [ ] Real account checks on the deployed app: channel sync/renames, Telegram sends, rule saves/deletes, admin sandbox and real deletion authorization. Preview session restored by the sign-in helper redirected to /auth, so real signed-in checks could not run. Browser mocks do not prove authorization or Oracle writes.
- [ ] Publish updated website after required Oracle SQL/payment configuration and real account checks.
- [ ] Separate previously discussed worker work: global pause/time-zone hookup; multi-worker/API setup. No worker changes authorized by this UI request.
- [ ] Separately confirm monthly posting-cap enforcement and account-wide safety throttling before advertising guarantees. No universal Telegram-safe posting rate is promised.

## Discovery limits
- Current worker sync emits channels, groups and bots, not personal/Premium users. Posting permission is not an admin-role flag, so categories are labelled Can post rather than Admin.
- This UI change does not repair stale Telegram titles or guarantee that every joined chat is returned. Deep/fresh worker sync and a separate helper Telegram bot remain future work.
- External resources were blocked in mock browser checks; resulting resource-load console errors are test isolation, with no page exceptions.
