-- Lowest-cost model by default, so the free monthly AI credit (Vercel AI Gateway) lasts.
-- Only employees still on the old default change; any model chosen by the owner is kept.
alter table public.ai_employees alter column model set default 'claude-haiku-5-5';
update public.ai_employees set model = 'claude-haiku-5-5' where model = 'claude-opus-5-5';
