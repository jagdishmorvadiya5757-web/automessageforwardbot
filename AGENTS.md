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
- Home page (src/routes/index.tsx) uses the sky-* / paper tokens and the paper-fold, bg-sky-band utilities from src/styles.css; the rest of the app keeps the brand-* tokens. Why: the landing look can change without touching the dashboard.
