-- OceanX Digital — a team that works like people
-- 1. Memory: employees keep notes (personal or company-wide) across chats,
--    tasks and meetings; the CEO can add or delete notes.
-- 2. Employees can start a conversation with the CEO (message_ceo).
-- 3. Daily stand-up meetings, chaired by Alex.

create table public.ai_memories (
  id                      uuid primary key default gen_random_uuid(),
  employee_id             uuid references public.ai_employees (id) on delete cascade,  -- null = company memory
  content                 text not null check (char_length(content) between 3 and 1000),
  source                  text not null default 'chat' check (source in ('ceo', 'chat', 'task', 'meeting')),
  created_by_employee_id  uuid references public.ai_employees (id) on delete set null,
  created_by_user         uuid references public.profiles (id) on delete set null,
  created_at              timestamptz not null default now()
);
create index ai_memories_employee_idx on public.ai_memories (employee_id, created_at desc);

alter table public.ai_memories enable row level security;
create policy admin_all_ai_memories on public.ai_memories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Conversations an employee started by messaging the CEO.
alter table public.ai_conversations add column started_by_employee boolean not null default false;
alter table public.ai_conversations add column ceo_read_at timestamptz;

-- Stand-ups are meetings the company calls by itself every morning.
alter table public.ai_meetings add column kind text not null default 'meeting' check (kind in ('meeting', 'standup'));

-- Everyone can keep notes and message the CEO.
update public.ai_employees
  set allowed_tools = allowed_tools || array['remember']::text[]
  where not ('remember' = any(allowed_tools));
update public.ai_employees
  set allowed_tools = allowed_tools || array['message_ceo']::text[]
  where not ('message_ceo' = any(allowed_tools));

insert into public.store_settings (key, value, is_public, is_sensitive, description) values
  ('team.settings', jsonb_build_object(
      'daily_standup_enabled', true,
      'standup_attendees', jsonb_build_array('alex', 'oliver', 'mia', 'emma', 'leo', 'atlas'),
      'messages_to_ceo_per_day', 3
   ), false, false, 'Daily stand-up meeting and how often each employee may message the CEO.')
on conflict (key) do nothing;
