# Deployment (Vercel)

1. Push the repository to GitHub and import it in Vercel (framework: Next.js, defaults are fine).
2. Add all variables from [ENVIRONMENT.md](ENVIRONMENT.md) for Production (and Preview if you use a separate Supabase project for previews).
3. Deploy. Then set up the hosted database as in [SUPABASE_SETUP.md](SUPABASE_SETUP.md) and make your account the owner.

## Background jobs

`vercel.json` schedules:

| Path | Schedule | Work |
|---|---|---|
| `/api/cron/worker` | every minute | Drains the job queue (emails, AI tasks, factory steps, receipt checks) with retries and backoff |
| `/api/cron/daily` | 02:07 UTC | Expire unpaid orders, cleanup, daily report |
| `/api/cron/weekly` | Sun 03:17 UTC | Weekly ideas and reports |
| `/api/cron/monthly` | 1st 03:27 UTC | Monthly finance report |

Per-minute cron needs a Vercel Pro plan. On Hobby, change the worker to a daily schedule; the app also triggers the worker right after user actions (placing orders, uploading receipts, sending chat messages), so day-to-day flow still works. An external scheduler calling the endpoint with the `Authorization: Bearer $CRON_SECRET` header also works.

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
- [ ] AI monthly budget set before adding `ANTHROPIC_API_KEY`
- [ ] Backups confirmed (see [BACKUP.md](BACKUP.md))
