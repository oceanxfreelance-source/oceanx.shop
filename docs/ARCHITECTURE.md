# Architecture

```
Browser ──► Next.js (Vercel)
             ├─ src/proxy.ts            session refresh; /account, /checkout, /admin need sign-in
             ├─ app/(store)             storefront + customer account (server components, server actions)
             ├─ app/admin               admin (every action re-checks role on the server)
             ├─ app/api/download        signed, ownership-checked, limit-consuming file streaming
             ├─ app/api/cron/*          queue worker and scheduled jobs (CRON_SECRET)
             └─ app/api/webhooks/resend delivery events (signature verified)
                    │
                    ▼
   src/lib ── commerce (orders, payments, delivery, pricing)
           ── ai (client, employees, tools, engine, tasks, usage, services)
           ── factory (spec → workbook model + formula engine → xlsx/pdf/docx/zip/images → QA → persist)
           ── jobs (queue, handlers, worker) · email (templates, send, logs) · analytics · ops
                    │
                    ▼
   Supabase Postgres (RLS, RPCs, triggers) · Storage (private buckets) · Auth
   Anthropic API · Resend
```

## Key flows

**Purchase**: cart → `createOrder` (server prices everything from the DB; client prices are ignored) → pay page shows active bank details → receipt upload (type sniffed, stored privately) → payment `receipt_submitted` → owner verifies in Admin → `verify_payment` RPC grants download permissions atomically → customer downloads via signed short-lived token.

**Idea to product**: Leo/Nova/Mia `propose_idea` → Ideas inbox → CEO approves → factory project → Nova writes a JSON spec (validated by Zod) → deterministic generators build the files; formulas are evaluated by a formula engine and QA fails on any error → Ethan reviews → Aria localises → publish request in Approval Centre → CEO approves → published.

**AI task**: request → `ai_tasks` row → job queue → engine runs the employee with only its tools, records each step, usage and cost → result or a clear failure on the task page. Delegation creates child tasks; Alex collects the results.

## Rules enforced in code

- No implicit currency conversion; the combined finance figure uses only a rate the owner records.
- Downloads unlock only through a human payment verification (or a free order).
- Bank details are never defaulted; checkout for a currency is unavailable until they're entered.
- Emails are never reported as delivered without a provider event.
- AI cannot publish, verify, refund, spend or send without an approval.
