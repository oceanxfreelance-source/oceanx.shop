# Supabase setup

## Local

```bash
npx supabase start       # prints API URL, anon key and service_role key
npx supabase db reset    # applies supabase/migrations/* then supabase/seed.sql
```

Studio: http://127.0.0.1:54323 · Mail catcher (auth emails): http://127.0.0.1:54324

## Hosted project

1. Create a project at supabase.com (choose a region close to your customers, e.g. Singapore for the Maldives).
2. Link and push the schema:
   ```bash
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
   The migrations create every table, function, trigger, RLS policy, storage bucket and the reference data (roles, 14 categories, AI employees, default settings). `seed.sql` is for local development only; don't run it in production.
3. **Auth → URL configuration**: Site URL = your domain; add `https://yourdomain/**` to redirect URLs (used by `/auth/callback` and password reset).
4. **Auth → Email**: turn on "Confirm email" for production and set up custom SMTP (Resend works) so auth emails come from your domain.
5. Copy the URL, anon key and service-role key into Vercel (see ENVIRONMENT.md).
6. Register your own account on the live site, then make it the owner from your machine:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run make-owner -- you@yourdomain.com
   ```

## Migrations

| File | Contents |
|---|---|
| `…0100_core` | profiles, roles, customers, signup trigger, settings |
| `…0200_catalog` | categories, products, files, images, bundles, reviews, SKU sequence |
| `…0300_commerce` | carts, orders, payments, payment settings, discount codes, download permissions & logs |
| `…0400_ai_and_operations` | AI employees, tasks, conversations, approvals, usage, factory, marketing, support, jobs, email logs, finance, audit log (immutable) |
| `…0500_functions` | Atomic RPCs: place order, verify payment & grant downloads, consume download, refunds, discounts, job claiming |
| `…0600_rls_and_storage` | Row-level security for every table, private buckets and their policies |
| `…0700_reference_data` | Roles, categories, the AI team, default settings |
| `…0800_product_ideas` | Ideas inbox |

Always change the schema with a new migration (`npx supabase migration new name`), then `npm run db:types`.

## Storage buckets

| Bucket | Public | Contents |
|---|---|---|
| `product-media` | Yes | Covers and preview images only |
| `product-files` | **No** | Paid files; only streamed by `/api/download` after ownership and limit checks |
| `receipts` | **No** | Customer payment receipts; owner/admin only |
| `ai-outputs` | **No** | Factory working files |

## Security model

- RLS is on for every table. Customers can only read their own orders, payments, permissions and tickets; catalogue reads are limited to published products.
- Privileged writes happen in server actions/route handlers that re-check the role on every call (`src/lib/admin-action.ts`), then use the service role. The browser never gets the service key.
- Money-sensitive transitions (verify payment, grant downloads, consume a download, refund) are single Postgres functions so they're atomic.
- `audit_logs` rejects UPDATE and DELETE at the database level.
