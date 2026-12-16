# Environment variables

Set these in `.env.local` locally and in **Vercel → Project → Settings → Environment Variables** in production. Only `NEXT_PUBLIC_*` values ever reach the browser; everything else is read on the server through `src/lib/env.ts`.

| Variable | Required | Used for |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public anon key (RLS applies) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only privileged access. **Never** expose or prefix with `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_SITE_URL` | Yes in prod | Absolute links in emails and auth redirects, e.g. `https://oceanx.shop` |
| `DOWNLOAD_TOKEN_SECRET` | Yes in prod | HMAC key for download links, 32+ chars. The app refuses to start downloads in production without it. Rotating it invalidates outstanding links (they're short-lived anyway) |
| `CRON_SECRET` | Yes in prod | Vercel Cron sends `Authorization: Bearer $CRON_SECRET`; without it the cron endpoints refuse every call |
| `IP_HASH_SALT` | Recommended | Salt for hashing IPs in download/audit logs (raw IPs aren't stored) |
| `ANTHROPIC_API_KEY` | Optional | AI employees, the Factory's AI steps, receipt reading, Emma. Without it, the admin shows "configuration pending" and no AI task is created |
| `RESEND_API_KEY` | Optional | Sending email. Without it every email is logged with status `not_configured`; nothing is claimed as sent |
| `EMAIL_FROM` | With Resend | Verified sender, e.g. `OceanX Digital <orders@oceanx.shop>` |
| `RESEND_WEBHOOK_SECRET` | With Resend | Verifies `/api/webhooks/resend` so delivered/bounced/complained events update the email logs |

Generate secrets with `openssl rand -base64 48`.

Settings that the owner changes day-to-day (bank details, store info, homepage, automation switches, AI budget) live in the database and are edited in **Admin → Settings**, not in environment variables.
