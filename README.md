# OceanX Digital

**Smart Digital Products. Instant Access.** A digital-products store for the Maldives and international buyers, run by the owner (CEO) with a team of AI employees that propose ideas, build real products, answer support and report on the business. Nothing goes live, no payment is verified and no money moves without a human decision.

Stack: Next.js 16 (App Router, TypeScript, Tailwind 4) · Supabase (Postgres, Auth, Storage, RLS) · Anthropic Claude · Resend · Vercel.

## What's inside

| Area | Highlights |
|---|---|
| Storefront | Home (12 admin-controlled sections), catalogue, categories, search, product pages with previews and reviews, cart, checkout with discount codes, MVR and USD priced separately (never converted) |
| Payments | Manual bank transfer per currency, receipt upload (magic-byte checked, private storage), admin verification. A receipt never unlocks downloads on its own. Bank details are only shown once the owner enters and activates them. Providers are modular (`src/lib/commerce/payments`) |
| Delivery | Private bucket, short-lived signed tokens bound to user + permission + file, download limits, expiry, logging, revoke / reset / extend |
| Customer account | Purchases & downloads, orders, support tickets with Emma, settings |
| AI company | Alex (COO), Nova (CPO), Atlas (CTO, read-only), Emma (support, EN/DV), Leo (CMO), Oliver (CFO), Mia (Sales), Aria (localisation), Ethan (QA). Real tool-using agents with per-role permissions, task log, chat, cost tracking and budget cap |
| Ideas → Factory | Leo, Nova and Mia send product ideas to the CEO's Ideas inbox. Approving one starts the Product Factory: spec → real XLSX (live formulas, verified by a formula engine), PDF, DOCX, ZIP with README + LICENSE, cover and previews → Ethan's QA → Aria's Dhivehi copy → Approval Centre. The CEO can also upload products manually |
| Admin | Dashboard, Command Centre, Approval Centre, Ideas, AI HQ, Meetings, Tasks, Factory, Products, Categories, Homepage, Orders, Payments, Customers, Discounts, Support, Marketing, Email logs, Finance, System health, Audit log, Settings |
| Operations | Postgres job queue with retries and dead-lettering, Vercel Cron, Resend webhooks, append-only audit log, system health page |

## Quick start (local)

```bash
npm install
npx supabase start          # needs Docker
npx supabase db reset       # migrations + seed
cp .env.example .env.local  # fill in keys printed by `supabase start`
npm run dev
```

Then:

1. Register at http://localhost:3000/register.
2. `npm run make-owner -- you@example.com`, sign out and back in, open `/admin`.
3. `npm run seed:starter` builds three original starter products and puts them in the Approval Centre.
4. In **Settings**, enter your real bank details for MVR (and USD if you accept it) and switch them on.
5. Optional: add `AI_GATEWAY_API_KEY` (or `ANTHROPIC_API_KEY`) and `RESEND_API_KEY` to bring the AI team and email online locally. On Vercel the AI team runs through Vercel AI Gateway with no key (see docs/AI_SETUP.md). Run `npm run worker` locally to process background jobs (Vercel Cron does this in production).

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` · `npm run lint` · `npm test` | Checks (Vitest: money, receipts, download tokens, formula engine, full factory build) |
| `npm run make-owner -- email` | Promote a registered account to Owner |
| `npm run seed:starter` | Build the starter products (awaiting your approval) |
| `npm run worker` | Drain the job queue once (local) |
| `npm run db:types` | Regenerate `database.types.ts` from the local DB |

## Documentation

- [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md): every environment variable
- [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md): database, storage, auth, RLS
- [docs/AI_SETUP.md](docs/AI_SETUP.md): AI employees, permissions, costs, safety
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Vercel, cron, Resend, go-live checklist
- [docs/BACKUP.md](docs/BACKUP.md): backups and recovery
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the pieces fit together and the security model
