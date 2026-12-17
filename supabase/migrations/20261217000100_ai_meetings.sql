-- OceanX Digital — AI meetings
-- The CEO calls a meeting with several AI employees. They speak in turn,
-- respond to each other (and to the CEO), and the chair writes minutes with
-- action items that the CEO can turn into tasks. Meetings never publish or
-- spend anything: employees only get read-only tools while in a meeting.

create sequence public.meeting_number_seq start 1;

create table public.ai_meetings (
  id                  uuid primary key default gen_random_uuid(),
  meeting_number      text not null unique default ('M-' || lpad(nextval('public.meeting_number_seq')::text, 5, '0')),
  title               text not null check (char_length(title) between 3 and 160),
  agenda              text not null default '',
  chair_id            uuid not null references public.ai_employees (id) on delete restrict,
  participant_ids     uuid[] not null check (cardinality(participant_ids) between 2 and 9),
  rounds              int not null default 2 check (rounds between 1 and 6),
  current_round       int not null default 1,
  next_speaker        int not null default 0,     -- index into participant_ids
  turn_seq            int not null default 0,     -- increments every turn (job dedupe key)
  status              text not null default 'in_progress'
                        check (status in ('in_progress', 'summarizing', 'concluded', 'cancelled', 'failed')),
  summary             text,
  decisions           jsonb not null default '[]'::jsonb,
  action_items        jsonb not null default '[]'::jsonb,   -- [{employee, title, description, priority, task_id?}]
  error               text,
  cost_usd            numeric(12, 4) not null default 0,
  created_by          uuid references public.profiles (id) on delete set null,
  concluded_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index ai_meetings_created_idx on public.ai_meetings (created_at desc);
create trigger ai_meetings_updated_at before update on public.ai_meetings
  for each row execute function public.set_updated_at();

create table public.ai_meeting_messages (
  id            uuid primary key default gen_random_uuid(),
  meeting_id    uuid not null references public.ai_meetings (id) on delete cascade,
  speaker_type  text not null check (speaker_type in ('ceo', 'employee', 'system')),
  employee_id   uuid references public.ai_employees (id) on delete set null,
  user_id       uuid references public.profiles (id) on delete set null,
  round         int,
  content       text not null,
  tool_events   jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now()
);
create index ai_meeting_messages_meeting_idx on public.ai_meeting_messages (meeting_id, created_at);

alter table public.ai_meetings enable row level security;
alter table public.ai_meeting_messages enable row level security;
create policy admin_all_ai_meetings on public.ai_meetings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy admin_all_ai_meeting_messages on public.ai_meeting_messages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Atomic cost counter (turns run as separate jobs).
create or replace function public.increment_meeting_cost(p_meeting_id uuid, p_amount numeric)
returns void language sql security definer set search_path = public as $$
  update public.ai_meetings set cost_usd = cost_usd + greatest(coalesce(p_amount, 0), 0) where id = p_meeting_id;
$$;
revoke all on function public.increment_meeting_cost(uuid, numeric) from public, anon, authenticated;
grant execute on function public.increment_meeting_cost(uuid, numeric) to service_role;
