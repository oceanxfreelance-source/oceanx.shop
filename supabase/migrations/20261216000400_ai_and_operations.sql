-- OceanX Digital — AI workforce, support, marketing, email, settings, jobs, audit

-- ---------------------------------------------------------------------------
-- AI employees
-- ---------------------------------------------------------------------------
create table public.ai_employees (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique check (slug ~ '^[a-z]+$'),
  name              text not null,
  designation       text not null,
  department        text not null,
  avatar_color      text not null default '#0f172a',
  job_description   text not null,
  responsibilities  text[] not null default '{}',
  status            text not null default 'active' check (status in ('active', 'paused')),
  is_executive      boolean not null default false,
  reports_to        text,
  model             text not null default 'claude-opus-5-5',
  effort            text not null default 'medium' check (effort in ('low', 'medium', 'high', 'xhigh', 'max')),
  max_tokens        int not null default 16000 check (max_tokens between 1024 and 128000),
  system_prompt_override text,            -- null = use the built-in prompt shipped with the app
  allowed_tools     text[] not null default '{}',
  sort_order        int not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create trigger ai_employees_updated_at before update on public.ai_employees
  for each row execute function public.set_updated_at();

create table public.ai_conversations (
  id           uuid primary key default gen_random_uuid(),
  employee_id  uuid not null references public.ai_employees (id) on delete cascade,
  user_id      uuid references public.profiles (id) on delete set null,
  channel      text not null default 'workspace' check (channel in ('workspace', 'command_centre', 'task')),
  title        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index ai_conversations_employee_idx on public.ai_conversations (employee_id, updated_at desc);
create trigger ai_conversations_updated_at before update on public.ai_conversations
  for each row execute function public.set_updated_at();

create sequence public.ai_task_number_seq start 1;

create table public.ai_tasks (
  id                      uuid primary key default gen_random_uuid(),
  task_number             text not null unique default ('T-' || lpad(nextval('public.ai_task_number_seq')::text, 5, '0')),
  employee_id             uuid not null references public.ai_employees (id) on delete restrict,
  parent_task_id          uuid references public.ai_tasks (id) on delete set null,
  conversation_id         uuid references public.ai_conversations (id) on delete set null,
  created_by_user         uuid references public.profiles (id) on delete set null,
  created_by_employee_id  uuid references public.ai_employees (id) on delete set null,
  title                   text not null check (char_length(title) between 3 and 200),
  description             text not null,
  task_type               text not null default 'general',
  priority                text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status                  text not null default 'pending'
                            check (status in ('pending', 'assigned', 'in_progress', 'awaiting_approval', 'completed', 'failed', 'cancelled')),
  requires_approval       boolean not null default false,
  deadline                timestamptz,
  input                   jsonb not null default '{}'::jsonb,
  result_summary          text,
  error                   text,
  attempts                int not null default 0,
  max_attempts            int not null default 3,
  started_at              timestamptz,
  completed_at            timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create index ai_tasks_employee_idx on public.ai_tasks (employee_id, created_at desc);
create index ai_tasks_status_idx on public.ai_tasks (status, created_at desc);
create index ai_tasks_parent_idx on public.ai_tasks (parent_task_id);
create trigger ai_tasks_updated_at before update on public.ai_tasks
  for each row execute function public.set_updated_at();

create table public.ai_messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.ai_conversations (id) on delete cascade,
  role             text not null check (role in ('user', 'assistant')),
  content          text not null default '',
  -- Raw API content blocks, replayed unchanged on the next request.
  api_content      jsonb,
  task_id          uuid references public.ai_tasks (id) on delete set null,
  attachments      jsonb not null default '[]'::jsonb,
  tool_events      jsonb not null default '[]'::jsonb,
  created_at       timestamptz not null default now()
);
create index ai_messages_conversation_idx on public.ai_messages (conversation_id, created_at);

create table public.ai_task_outputs (
  id            uuid primary key default gen_random_uuid(),
  task_id       uuid not null references public.ai_tasks (id) on delete cascade,
  employee_id   uuid references public.ai_employees (id) on delete set null,
  output_type   text not null check (output_type in ('text', 'json', 'file', 'report')),
  title         text not null,
  content       text,
  data          jsonb,
  storage_path  text,                 -- private bucket ai-outputs
  file_name     text,
  mime_type     text,
  size_bytes    bigint,
  created_at    timestamptz not null default now()
);
create index ai_task_outputs_task_idx on public.ai_task_outputs (task_id);

create table public.ai_activity_logs (
  id           uuid primary key default gen_random_uuid(),
  employee_id  uuid references public.ai_employees (id) on delete set null,
  task_id      uuid references public.ai_tasks (id) on delete set null,
  level        text not null default 'info' check (level in ('info', 'warn', 'error')),
  action       text not null,
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index ai_activity_logs_created_idx on public.ai_activity_logs (created_at desc);
create index ai_activity_logs_employee_idx on public.ai_activity_logs (employee_id, created_at desc);

create sequence public.approval_number_seq start 1;

create table public.ai_approvals (
  id                        uuid primary key default gen_random_uuid(),
  approval_number           text not null unique default ('A-' || lpad(nextval('public.approval_number_seq')::text, 5, '0')),
  action_type               text not null check (action_type in (
                              'publish_product', 'change_payment_settings', 'issue_refund', 'publish_campaign',
                              'change_price', 'delete_product', 'change_setting', 'other')),
  title                     text not null,
  summary                   text,
  payload                   jsonb not null default '{}'::jsonb,
  target_table              text,
  target_id                 uuid,
  task_id                   uuid references public.ai_tasks (id) on delete set null,
  requested_by_employee_id  uuid references public.ai_employees (id) on delete set null,
  requested_by_user         uuid references public.profiles (id) on delete set null,
  status                    text not null default 'pending'
                              check (status in ('pending', 'approved', 'rejected', 'changes_requested', 'executed', 'failed')),
  decided_by                uuid references public.profiles (id) on delete set null,
  decided_at                timestamptz,
  decision_comment          text,
  execution_result          jsonb,
  executed_at               timestamptz,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);
create index ai_approvals_status_idx on public.ai_approvals (status, created_at desc);
create unique index ai_approvals_one_pending_idx on public.ai_approvals (action_type, target_id)
  where status = 'pending' and target_id is not null;
create trigger ai_approvals_updated_at before update on public.ai_approvals
  for each row execute function public.set_updated_at();

create table public.ai_usage (
  id                  uuid primary key default gen_random_uuid(),
  employee_id         uuid references public.ai_employees (id) on delete set null,
  task_id             uuid references public.ai_tasks (id) on delete set null,
  conversation_id     uuid references public.ai_conversations (id) on delete set null,
  purpose             text not null default 'task',
  provider            text not null default 'anthropic',
  model               text not null,
  input_tokens        int not null default 0,
  output_tokens       int not null default 0,
  cache_read_tokens   int not null default 0,
  cache_write_tokens  int not null default 0,
  cost_usd            numeric(12, 6) not null default 0,
  latency_ms          int,
  success             boolean not null default true,
  error               text,
  created_at          timestamptz not null default now()
);
create index ai_usage_created_idx on public.ai_usage (created_at desc);
create index ai_usage_employee_idx on public.ai_usage (employee_id, created_at desc);

-- ---------------------------------------------------------------------------
-- AI Product Factory projects
-- ---------------------------------------------------------------------------
create table public.factory_projects (
  id            uuid primary key default gen_random_uuid(),
  idea          text not null check (char_length(idea) between 10 and 4000),
  status        text not null default 'queued'
                  check (status in ('queued', 'planning', 'generating', 'quality_check', 'revising',
                                    'awaiting_review', 'failed', 'cancelled', 'approved', 'rejected')),
  stage_log     jsonb not null default '[]'::jsonb,
  spec          jsonb,
  qa_report     jsonb,
  revision      int not null default 0,
  product_id    uuid references public.products (id) on delete set null,
  root_task_id  uuid references public.ai_tasks (id) on delete set null,
  error         text,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index factory_projects_created_idx on public.factory_projects (created_at desc);
create trigger factory_projects_updated_at before update on public.factory_projects
  for each row execute function public.set_updated_at();

alter table public.products
  add constraint products_factory_project_fk
  foreign key (factory_project_id) references public.factory_projects (id) on delete set null;

-- ---------------------------------------------------------------------------
-- Customer support
-- ---------------------------------------------------------------------------
create sequence public.ticket_number_seq start 1001;

create table public.support_tickets (
  id                 uuid primary key default gen_random_uuid(),
  ticket_number      text not null unique default ('S-' || nextval('public.ticket_number_seq')::text),
  user_id            uuid references public.profiles (id) on delete set null,
  email              extensions.citext not null,
  name               text,
  subject            text not null check (char_length(subject) between 3 and 200),
  category           text not null default 'general'
                       check (category in ('general', 'purchase', 'payment', 'download', 'product', 'account', 'refund', 'complaint', 'other')),
  status             text not null default 'open'
                       check (status in ('open', 'ai_answered', 'awaiting_customer', 'escalated', 'resolved', 'closed')),
  priority           text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  language           text not null default 'en' check (language in ('en', 'dv')),
  order_id           uuid references public.orders (id) on delete set null,
  escalation_reason  text,
  satisfaction       int check (satisfaction between 1 and 5),
  source             text not null default 'account' check (source in ('account', 'contact_form', 'chat')),
  resolved_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index support_tickets_user_idx on public.support_tickets (user_id, created_at desc);
create index support_tickets_status_idx on public.support_tickets (status, created_at desc);
create trigger support_tickets_updated_at before update on public.support_tickets
  for each row execute function public.set_updated_at();

create table public.support_messages (
  id           uuid primary key default gen_random_uuid(),
  ticket_id    uuid not null references public.support_tickets (id) on delete cascade,
  sender_type  text not null check (sender_type in ('customer', 'ai', 'staff', 'system')),
  sender_id    uuid references public.profiles (id) on delete set null,
  body         text not null check (char_length(body) between 1 and 8000),
  is_internal  boolean not null default false,
  created_at   timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

-- ---------------------------------------------------------------------------
-- Marketing
-- ---------------------------------------------------------------------------
create table public.marketing_campaigns (
  id                      uuid primary key default gen_random_uuid(),
  title                   text not null,
  campaign_type           text not null check (campaign_type in ('social_post', 'email', 'launch', 'promotion', 'ad_copy', 'plan')),
  channel                 text not null default 'other'
                            check (channel in ('instagram', 'facebook', 'tiktok', 'linkedin', 'x', 'email', 'website', 'other')),
  product_id              uuid references public.products (id) on delete set null,
  content                 text not null default '',
  content_dv              text,
  details                 jsonb not null default '{}'::jsonb,
  scheduled_for           timestamptz,
  status                  text not null default 'draft'
                            check (status in ('draft', 'awaiting_approval', 'approved', 'rejected', 'published', 'failed')),
  published_at            timestamptz,
  publish_result          jsonb,
  metrics                 jsonb not null default '{}'::jsonb,
  created_by_employee_id  uuid references public.ai_employees (id) on delete set null,
  created_by_user         uuid references public.profiles (id) on delete set null,
  task_id                 uuid references public.ai_tasks (id) on delete set null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create index marketing_campaigns_status_idx on public.marketing_campaigns (status, created_at desc);
create index marketing_campaigns_scheduled_idx on public.marketing_campaigns (scheduled_for);
create trigger marketing_campaigns_updated_at before update on public.marketing_campaigns
  for each row execute function public.set_updated_at();

create table public.newsletter_subscribers (
  id                 uuid primary key default gen_random_uuid(),
  email              extensions.citext not null unique,
  status             text not null default 'subscribed' check (status in ('subscribed', 'unsubscribed')),
  source             text not null default 'website',
  unsubscribe_token  text not null unique default encode(extensions.gen_random_bytes(18), 'hex'),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create trigger newsletter_subscribers_updated_at before update on public.newsletter_subscribers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Email log. "delivered" is only ever set from a provider webhook event.
-- ---------------------------------------------------------------------------
create table public.email_logs (
  id                   uuid primary key default gen_random_uuid(),
  to_email             extensions.citext not null,
  template             text not null,
  subject              text not null,
  provider             text not null default 'resend',
  provider_message_id  text unique,
  status               text not null default 'pending'
                         check (status in ('pending', 'accepted', 'delivered', 'delayed', 'bounced', 'complained', 'failed', 'not_configured')),
  error                text,
  order_id             uuid references public.orders (id) on delete set null,
  user_id              uuid references public.profiles (id) on delete set null,
  campaign_id          uuid references public.marketing_campaigns (id) on delete set null,
  events               jsonb not null default '[]'::jsonb,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index email_logs_created_idx on public.email_logs (created_at desc);
create trigger email_logs_updated_at before update on public.email_logs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Store settings (key/value). Non-sensitive keys are publicly readable.
-- ---------------------------------------------------------------------------
create table public.store_settings (
  key           text primary key check (key ~ '^[a-z0-9_.]+$'),
  value         jsonb not null,
  is_public     boolean not null default false,
  is_sensitive  boolean not null default false,    -- changes by non-owners require approval
  description   text,
  updated_by    uuid references public.profiles (id) on delete set null,
  updated_at    timestamptz not null default now()
);
create trigger store_settings_updated_at before update on public.store_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Owner notifications
-- ---------------------------------------------------------------------------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles (id) on delete cascade,   -- null = all admins
  type        text not null,
  title       text not null,
  body        text,
  link        text,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Audit log (append-only)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id           uuid primary key default gen_random_uuid(),
  actor_id     uuid references public.profiles (id) on delete set null,
  actor_type   text not null default 'user' check (actor_type in ('user', 'ai', 'system')),
  actor_label  text,
  action       text not null,
  entity_type  text not null,
  entity_id    text,
  before_data  jsonb,
  after_data   jsonb,
  ip_hash      text,
  created_at   timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

create or replace function public.audit_logs_immutable()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_logs is append-only';
end;
$$;
create trigger audit_logs_no_update before update or delete on public.audit_logs
  for each row execute function public.audit_logs_immutable();

-- ---------------------------------------------------------------------------
-- Durable background job queue
-- ---------------------------------------------------------------------------
create table public.jobs (
  id            bigint generated always as identity primary key,
  type          text not null,
  payload       jsonb not null default '{}'::jsonb,
  status        text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'dead')),
  priority      int not null default 100,          -- lower runs first
  run_at        timestamptz not null default now(),
  attempts      int not null default 0,
  max_attempts  int not null default 5,
  locked_by     text,
  locked_until  timestamptz,
  last_error    text,
  result        jsonb,
  dedupe_key    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  finished_at   timestamptz
);
create index jobs_ready_idx on public.jobs (priority, run_at) where status in ('queued', 'running');
create unique index jobs_dedupe_idx on public.jobs (dedupe_key) where dedupe_key is not null and status in ('queued', 'running');
create trigger jobs_updated_at before update on public.jobs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Fixed-window rate limiting
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  key           text not null,
  window_start  timestamptz not null,
  count         int not null default 0,
  primary key (key, window_start)
);
