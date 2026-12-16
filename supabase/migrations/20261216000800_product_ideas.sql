-- OceanX Digital — product ideas pipeline
-- AI employees (Leo, Nova, Mia) or staff propose ideas → CEO reviews →
-- approved ideas go to the AI Product Factory → CEO publishes the product.

create table public.product_ideas (
  id                       uuid primary key default gen_random_uuid(),
  title                    text not null check (char_length(title) between 3 and 160),
  pitch                    text not null,
  target_customer          text,
  rationale                text,                 -- why it could sell (a hypothesis, not proof of demand)
  suggested_category_slug  text,
  suggested_price_mvr      numeric(12, 2),
  suggested_price_usd      numeric(12, 2),
  marketing_angle          text,
  proposed_by_employee_id  uuid references public.ai_employees (id) on delete set null,
  proposed_by_user         uuid references public.profiles (id) on delete set null,
  task_id                  uuid references public.ai_tasks (id) on delete set null,
  status                   text not null default 'proposed'
                             check (status in ('proposed', 'approved', 'rejected', 'in_production', 'built', 'archived')),
  ceo_comment              text,
  decided_by               uuid references public.profiles (id) on delete set null,
  decided_at               timestamptz,
  factory_project_id       uuid references public.factory_projects (id) on delete set null,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);
create index product_ideas_status_idx on public.product_ideas (status, created_at desc);
create trigger product_ideas_updated_at before update on public.product_ideas
  for each row execute function public.set_updated_at();

alter table public.product_ideas enable row level security;
create policy admin_all_product_ideas on public.product_ideas for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Allow Leo and Mia to propose ideas too (Nova gets the tool below).
update public.ai_employees
  set allowed_tools = array_append(allowed_tools, 'propose_product_idea')
  where slug in ('nova', 'leo', 'mia') and not ('propose_product_idea' = any(allowed_tools));


insert into public.store_settings (key, value, is_public, is_sensitive, description) values
  ('ideas.settings', jsonb_build_object('weekly_ideas_enabled', true, 'ideas_per_run', 5), false, false,
   'Weekly AI product-idea generation by Leo, Nova and Mia.')
on conflict (key) do nothing;
