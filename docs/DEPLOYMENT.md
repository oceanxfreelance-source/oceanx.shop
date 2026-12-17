# Deployment (Vercel)

1. Import the GitHub repository in Vercel (framework: Next.js).
2. In the project's **Storage** tab, create a **Supabase** database (Vercel Marketplace) and connect it to the project. This adds the Supabase URL, keys and `POSTGRES_URL_NON_POOLING` automatically.
3. Add the remaining variables from [ENVIRONMENT.md](ENVIRONMENT.md) (`CRON_SECRET`, `DOWNLOAD_TOKEN_SECRET`, `IP_HASH_SALT`, `NEXT_PUBLIC_SITE_URL`, and optionally the AI and email keys).
4. Deploy. The build runs `npm run vercel-build`, which applies any pending `supabase/migrations` to the database first (`scripts/migrate.mjs`), so a new database is set up automatically.
5. In Supabase → Authentication → URL Configuration, set the Site URL to your live address and add `https://yourdomain/**` to the redirect URLs. Then register on the site and make yourself the owner (see SUPABASE_SETUP.md).

## Background jobs

`vercel.json` schedules:

| Path | Schedule | Work |
|---|---|---|
| `/api/cron/worker` | daily 01:37 UTC (every minute on Pro: `* * * * *`) | Drains the job queue (emails, AI tasks, factory steps, receipt checks) with retries and backoff |
| `/api/cron/daily` | 02:07 UTC | Expire unpaid orders, cleanup, daily report |
| `/api/cron/weekly` | Sun 03:17 UTC | Weekly ideas and reports |
| `/api/cron/monthly` | 1st 03:27 UTC | Monthly finance report |

The worker is scheduled daily so the project deploys on Vercel's free (Hobby) plan, which only allows daily cron jobs. The app also runs the worker right after user actions (placing orders, uploading receipts, sending chat messages, approving ideas), so day-to-day flow doesn't wait for it. On Pro, change the worker schedule to `* * * * *` so multi-step AI work (factory builds) keeps moving between actions. An external scheduler calling the endpoint with the `Authorization: Bearer $CRON_SECRET` header also works.

## Email (Resend)

1. Add and verify your domain in Resend (SPF/DKIM DNS records).
2. Set `RESEND_API_KEY` and `EMAIL_FROM`.
3. Add a webhook to `https://yourdomain/api/webhooks/resend` for `email.delivered`, `email.bounced`, `email.complained` and `email.delivery_delayed`; put its signing secret in `RESEND_WEBHOOK_SECRET`.

Email logs show "accepted" when Resend takes a message and "delivered" only after the webhook confirms it.

## Go-live checklist

- [ ] All required env vars set; `/admin/health` shows no critical findings
- [ ] Supabase: email confirmation on, Site URL and redirect URLs set to the live domain
- [ ] Owner account created with `make-owner`
- [ ] Real bank details entered and activated in **Settings** (per currency you accept)
- [ ] Store details, support email and WhatsApp filled in
- [ ] Privacy, terms and refund pages reviewed against your actual business details
- [ ] At least one product approved and published; a test purchase completed end to end (place order → receipt → verify → download), then refunded
- [ ] Resend domain verified and webhook connected
- [ ] AI monthly budget set (AI runs on Vercel AI Gateway free credit by default; `ANTHROPIC_API_KEY` switches to direct billing)
- [ ] Backups confirmed (see [BACKUP.md](BACKUP.md))

## First owner account without SQL (optional)

Set `OWNER_BOOTSTRAP_USERNAME` (e.g. `admin`) and `OWNER_BOOTSTRAP_PASSWORD` (at least 12 characters, not only digits) in the Vercel production environment and redeploy. During the build, `scripts/bootstrap-owner.mjs` creates that account, already confirmed, and makes it the owner, **only if the store has no owner yet**. Sign in on `/login` with the username. Then delete both variables. Usernames map to `<username>@users.oceanx.local`; that domain can't be used on the public sign-up form, and an account pre-registered with it gets its password reset by the setup.
