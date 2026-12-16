# Backups and recovery

## Database

- Supabase Pro takes automatic daily backups; enable Point-in-Time Recovery for finer restores.
- Independent off-site copy (recommended weekly), using the connection string from Supabase → Settings → Database:
  ```bash
  npx supabase db dump --db-url "$DB_URL" -f backup-schema.sql
  npx supabase db dump --db-url "$DB_URL" --data-only -f backup-data.sql
  ```
  Store dumps encrypted (they contain customer data) and keep at least 30 days.

## Files

Product files, receipts and media live in Supabase Storage and aren't included in database dumps. Copy the buckets periodically, e.g. with the S3-compatible endpoint (Storage → Settings → S3 access keys) and `aws s3 sync` / `rclone`. `product-files` is the most important; the factory can't always regenerate it identically.

## Restore drill (do it once before launch)

1. Create a scratch Supabase project.
2. `psql "$SCRATCH_URL" -f backup-schema.sql && psql "$SCRATCH_URL" -f backup-data.sql`
3. Sync the buckets into it, point a Vercel preview at it and check you can sign in, see orders and download a purchased file.

## What to do if…

- **A secret leaks**: rotate it in Supabase/Anthropic/Resend, update Vercel env vars and redeploy. Rotating `DOWNLOAD_TOKEN_SECRET` only invalidates links that are a few minutes old.
- **A payment was verified by mistake**: Admin → Orders → refund (owner) revokes the downloads; everything is in the audit log.
- **Jobs are stuck**: Admin → System health shows overdue and dead jobs with their errors; failed AI tasks can be retried from Tasks.
