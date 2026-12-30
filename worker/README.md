# ForwardFlow Worker

The forwarding engine. It logs into Telegram with **your personal account**
(a "userbot") so it can read any channel you can see — no bot admin needed in
source channels. Login is driven entirely from the dashboard: you enter your
phone number and the code there, and this worker performs the actual Telegram
login, syncs your joined channels back to the dashboard, and mirrors new
messages to the destinations you configured.

## Setup

1. Get `API_ID` and `API_HASH` from https://my.telegram.org → API development tools.
2. Generate a **worker token** on the dashboard's Worker page.
3. Copy `.env.example` to `.env` and fill in the values.
4. Install and run:

   ```bash
   pip install -r requirements.txt
   python main.py
   ```

5. Open the dashboard → **Telegram** page and enter your phone number.
   The worker requests a login code, Telegram sends it to your app, and you
   type it back on the dashboard. If you use two-step verification, enter that
   password on the dashboard too.
6. Once connected, the worker syncs your joined channels to the **Channels**
   page. Build forwarding rules by picking source/destination from dropdowns.
7. Keep it running (systemd, pm2, screen, Railway, Fly.io, a VPS, or a Raspberry Pi).

## Notes

- The Telegram session is stored **only on this machine** (`forwardflow_session`).
  Your phone number, code, and 2FA password are never stored in the dashboard.
- Source/destination identifiers can be `@username` or a numeric chat id.
- Automated forwarding may violate Telegram's Terms of Service. Use an account
  you're comfortable risking.


## Clone and Regex (v19)

Apply `deploy/oracle-postgres/12_clone_and_regex.sql`, deploy the website,
then copy **both** `main.py` and `message_tools.py` to the VM's worker folder
and restart the existing worker service. No additional packages or AI API keys.

- Clone enabled: text is posted fresh; permitted photos/video/audio/documents
  are downloaded to a unique temporary folder and re-uploaded. The folder is
  deleted on success or failure. Default maximum is 50 MB per file;
  `CLONE_MAX_MB` can lower that maximum. It does not fix every media error.
- Protected source media is never downloaded. When media cannot be copied
  (protected, over the size limit, unsupported type, failed download) the
  edited caption is posted alone; with no caption the log shows the reason.
- Posts whose only media is a link preview are sent as text, so Telegram
  builds a fresh preview at the destination.
- Clone disabled: retains the previous media-reference send path.
- Regex cleaner uses fixed bounded patterns, not user-entered regex. It replaces
  @usernames and t.me/telegram.me links with the configured username, or removes
  matches if blank. Other URLs/emails remain unchanged. Plain text/captions only;
  embedded hyperlink entities and image/video text are not cleaned.
- Cleaner runs before existing replacements and header/footer, for both new
  messages and history. Existing Telegram IDs, session and login code are unchanged.
- Plan assignment for these two options is deferred by the owner; existing plan
  expiry and rule limits still apply. No current plan entitlement is changed.

Before public release, check with an authorized test account: text + caption,
photo, video and document copies, protected-source refusal, error logs,
forward counters, and temp-disk usage. Tests here use fake Telegram clients,
not the production Oracle worker or real Telegram media.

## Maintenance, pause and credit line (v21)

- Website maintenance leaves Telegram forwarding running. The separately named admin emergency pause stops every account on the next successful rules poll.
- The worker starts paused until its first successful feed. On feed failure it stays paused until it can read current settings again.
- A user's global pause skips new live posts without logs/count reservations. Already queued posts release their slots instead of sending. Those skipped posts are not automatically replayed after resume. Running history jobs wait at their current position.
- The rules feed supplies a current schedule offset from the profile's IANA zone, recalculated on every poll for DST; missing profile settings retain the rule's original offset.
- The server supplies the website credit only for Premium. Text and photo/video captions reserve room for it; Premium Pro/admin do not get a credit. Admin > Maintenance can change its text; default: `⚡ Forwarded via EaseMyChannel`.
- Changes are noticed on the next rules poll (`POLL_INTERVAL`, default 10 seconds), not instantly. In-flight Telegram sends cannot be undone. Deploy the website and pull/restart the worker together; no new SQL is needed if the existing app_settings/profiles migrations are already applied.

After publishing the website, on the Oracle VM:

```bash
cd ~/automessageforwardbot
git pull
sudo systemctl restart forwardflow
sudo systemctl status forwardflow --no-pager
sudo journalctl -u forwardflow -n 30 --no-pager
```

Expect worker version `2026-12-28-maintenance-watermark-v21`. Do not start a second `python main.py` beside the service.
