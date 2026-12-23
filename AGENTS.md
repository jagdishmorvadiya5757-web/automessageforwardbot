<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Plan entitlements live only in src/lib/plan-limits.ts and are enforced server-side (rule save + worker rules feed via gateRule); UI only shows locks. Why: one place to change limits, cannot be bypassed from the browser.
- Public pages, login and signed-in layouts share sky-* / paper tokens and the scoped sky-theme in src/styles.css; legacy brand tokens map to sky within this scope. Why: one visual system without changing forwarding or account logic.
- Public section guides use their own routes with SitePage and shared site-content; home only previews them. Why: keep the landing page concise and detailed guidance discoverable.

- External Telegram link constants live in src/config/links.ts; render their rows only for nonempty values and open them in a new tab. Why: one place to configure optional external destinations without dead rows.
- Per-user settings (pause-all, time zone) are columns on public.profiles, read and written through profile.functions.ts and exposed to the worker in the rules feed; zone list and offset maths live in src/lib/timezones.ts. Why: one row per user, no duplicate settings table, and the worker gets settings from the feed it already polls.
- Database changes for the self-hosted Oracle Postgres are numbered, re-runnable SQL files in deploy/oracle-postgres that the owner runs by hand; server code must tolerate missing columns until then. Why: migrations do not run automatically there.

- Admin routes live under the guarded `/admin` layout; admin UI modules live in `src/components/admin` and use the shared `assertAdmin` server guard for privileged functions. Why: separate layouts and fail-closed authorization keep normal users out.

- Worker text transforms and permitted-media fresh copies share `worker/message_tools.py` for live and history paths; fixed regex patterns only, protected content is never bypassed. Why: consistent output, bounded media downloads and one tested copy path.

- The live rule editor is shared with admin dummy scenarios in src/components/rules; scenarios live only in admin_test_scenarios, never in Telegram session tables or the public OTP flow. Why: test UI without forwarding real messages or creating a sign-in bypass.
