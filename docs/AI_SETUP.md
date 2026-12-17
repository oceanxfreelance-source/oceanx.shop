# AI setup

## Turning it on

AI requests go to the first configured provider (`src/lib/ai/client.ts`):

1. **Anthropic** — `ANTHROPIC_API_KEY`. Claude, billed by Anthropic.
2. **Google Gemini, free tier** — `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com) (no card). Uses `gemini-flash-latest` unless `GEMINI_MODEL` is set; when Google says a model is busy (503/429), the next free model is tried automatically. Requests are translated to Gemini's OpenAI-compatible API (`src/lib/ai/gemini.ts`); tools, structured output and meetings work the same. Cost is recorded as $0. Free-tier content may be used by Google to improve its products, so on this route **customer receipts and support messages are never sent to the AI** (receipt pre-checks and support auto-replies are skipped; you handle those manually). Free-tier rate limits apply: a 429 makes the job retry later.
3. **Vercel AI Gateway** — `AI_GATEWAY_API_KEY`. Claude through Vercel (Vercel requires a card on file even for its free credit).

Per-employee model choices apply to the Claude routes; on Gemini every employee uses the Gemini model.

1. Add one of the keys above to the Vercel project (Settings → Environment Variables, Production) and redeploy.
2. In **Admin → Settings → AI workforce**: keep the master switch on, set a monthly budget (USD) and the max tool steps per task. The page shows which route is active.
3. In **Admin → AI Headquarters**, each employee's model, instructions and on/off switch can be changed by the owner. On Claude the default model is Claude Haiku 5.5, the lowest-cost one.

Without a provider, every AI action in the admin says "configuration pending" and nothing is queued. AI never pretends to have done work.

## The team and what each may do

Each employee gets only the tools for its role (`src/lib/ai/tools.ts`). Tools are server functions with their own validation; agents never get SQL, the service key or shell access.

| Employee | Role | Can | Cannot |
|---|---|---|---|
| Alex | COO | Plan, delegate to others, collect results, report | Publish, verify payments, refund |
| Nova | CPO | Propose ideas, run the Product Factory | Publish |
| Ethan | QA | Inspect builds, pass/fail with reasons, send back to Nova | Publish |
| Aria | Localisation | Dhivehi/English copy | Publish |
| Leo | CMO | Draft campaigns and ideas | Post or send anything without approval |
| Mia | Sales | Sales analysis, ideas, bundle suggestions | Change prices without approval |
| Oliver | CFO | Read real financial data, write reports | Initiate payments, see bank credentials |
| Emma | Support | Answer tickets in English/Dhivehi from order data | Refund, verify payments, handle sensitive cases (escalates to you) |
| Atlas | CTO | Read-only health diagnostics | Change infrastructure or data |

Anything consequential (publishing, price changes, refunds, campaigns, discount codes) becomes a request in the **Approval Centre**, and only the owner can approve it. Every decision is audited.

## Working like a team

- **Personalities and tone.** Each employee has a personality (Alex calm and decisive, Oliver sceptical about money, Leo energetic and tuned to the Maldivian calendar, and so on) and talks like a colleague: natural, to the point, with an honest opinion, asking when something is unclear. A role override in AI Headquarters replaces the built-in role and personality; the company rules always apply. Employees never pretend to be human to customers.
- **Memory.** Employees save the CEO's preferences, decisions and important facts with the `remember` tool, as personal or company notes. The CEO adds standing direction in **AI Headquarters → Team memory** (everyone) or on an employee's page (just them), and can delete any note. The latest 25 personal and 25 company notes go into every chat, task and meeting. Notes from the CEO count as direction; notes from employees are context only and never override the rules. Credentials and bank details are refused.
- **Messages to the CEO.** With `message_ceo` an employee can message you during their work (a decision, a blocker, an important finding). Messages appear in **AI Headquarters → Messages from your team** and as a conversation on their page, where you reply normally. Limit: `messages_to_ceo_per_day` (Settings → AI, default 3 per employee).
- **Daily stand-up.** Every morning (daily cron, about 07:10 Maldives time) Alex chairs a one-round stand-up. Each attendee checks their area with real data and says what they see, what they will do today and what they need from you. The notes and action items arrive like any meeting's. Choose the attendees or switch it off in **Settings → AI**. It only runs when the AI key is set and AI is enabled, and each turn counts toward the monthly budget.
- **Presence.** AI Headquarters shows who is Available, Working (with the task) or In a meeting.

## Meetings (Admin → Meetings)

The CEO calls a meeting: a topic, an optional agenda, a chair (who speaks first and writes the minutes), the employees to invite and 1–3 rounds. Quick-start presets pre-fill a weekly business review, a product brainstorm and a campaign plan.

- Employees speak in turn. Each sees the whole transcript, including anything the CEO types during the meeting, and answers from their role.
- In a meeting, employees get **read-only tools** only (metrics, finance, products, tickets, campaigns, health). They cannot publish, change prices, create tasks or request approvals.
- When the rounds end (or the CEO clicks **End & write minutes**) the chair writes minutes: summary, points agreed, open questions and action items. Nothing in the minutes has been executed.
- **Create task** turns an action item into a real task for its owner. Tasks keep the normal rules: anything that publishes or sends still goes to Approvals.
- The CEO can cancel, resume a meeting that stopped (for example a rejected API key or the monthly budget), or reopen a finished meeting for one more round by sending a message.
- Each turn is a background job (`ai.meeting.turn`, then `ai.meeting.summarize`). An open meeting page runs the next turn straight away; if the page is closed the meeting carries on when the worker cron runs (daily on Vercel Hobby). Every call is recorded in AI usage and the meeting shows its cost.

## Prompt-injection defence

Customer messages, receipts, uploaded files and web content are passed to models as clearly delimited *untrusted data*, with instructions never to follow commands found inside them. Tool permissions are enforced on the server, so even a successful injection can't widen what an agent can do. Receipt reading is advisory only: it flags mismatches for a human and can never verify a payment.

## Costs

Every call's tokens and estimated USD cost are recorded in `ai_usage` and shown on the dashboard, in Finance (as an expense in USD) and per employee. When the monthly budget is reached, new AI work stops with a clear message until you raise it.

## Automations

**Settings → Automation permissions** switches each background behaviour on or off: Emma's auto-replies, receipt checks, factory QA and localisation, Leo's drafts, scheduled reports. Scheduled ideas from Leo, Nova and Mia run weekly when enabled.
