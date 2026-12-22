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
