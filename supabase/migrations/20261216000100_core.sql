-- OceanX Digital — core identity, roles and shared helpers
-- All tables live in the public schema and are protected with Row Level Security
-- (enabled in a later migration once every table exists).

create extension if not exists citext with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------
create table public.roles (
  key          text primary key check (key ~ '^[a-z_]+$'),
  name         text not null,
  description  text,
  rank         int  not null default 0,          -- higher = more privilege
  permissions  jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

insert into public.roles (key, name, description, rank) values
  ('owner',    'Founder & CEO',  'Highest permission level. Final approvals, finance and strategy.', 100),
  ('admin',    'Administrator',  'Full administrative access to store operations.',                  80),
  ('staff',    'Staff',          'Reserved for future human team members.',                          40),
  ('customer', 'Customer',       'Registered store customer.',                                       0);

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  email               extensions.citext not null,
  full_name           text check (char_length(full_name) <= 120),
  phone               text check (char_length(phone) <= 32),
  country             text check (char_length(country) <= 64),
  preferred_currency  text not null default 'MVR' check (preferred_currency in ('MVR', 'USD')),
  preferred_language  text not null default 'en'  check (preferred_language in ('en', 'dv')),
  role                text not null default 'customer' references public.roles (key),
  marketing_opt_in    boolean not null default false,
  order_emails        boolean not null default true,
  avatar_url          text,
  last_seen_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);
create unique index profiles_email_idx on public.profiles (email);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Customers: commerce record linked to a profile (aggregates + internal notes)
-- ---------------------------------------------------------------------------
create table public.customers (
  id               uuid primary key default gen_random_uuid(),
  profile_id       uuid unique references public.profiles (id) on delete set null,
  email            extensions.citext not null,
  full_name        text,
  country          text,
  phone            text,
  orders_count     int not null default 0,
  paid_orders      int not null default 0,
  total_spent_mvr  numeric(12, 2) not null default 0,
  total_spent_usd  numeric(12, 2) not null default 0,
  internal_notes   text,
  is_blocked       boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index customers_email_idx on public.customers (email);
create trigger customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Role helpers (SECURITY DEFINER so they can be used inside RLS policies
-- without recursive policy evaluation on profiles).
-- ---------------------------------------------------------------------------
create or replace function public.current_role_key()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('owner', 'admin')
  );
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'owner'
  );
$$;

-- ---------------------------------------------------------------------------
-- New auth user → profile + customer record
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  v_currency text := coalesce(new.raw_user_meta_data ->> 'preferred_currency', 'MVR');
  v_lang text := coalesce(new.raw_user_meta_data ->> 'preferred_language', 'en');
  v_country text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'country', '')), '');
  v_marketing boolean := coalesce((new.raw_user_meta_data ->> 'marketing_opt_in')::boolean, false);
begin
  if v_currency not in ('MVR', 'USD') then v_currency := 'MVR'; end if;
  if v_lang not in ('en', 'dv') then v_lang := 'en'; end if;

  insert into public.profiles (id, email, full_name, country, preferred_currency, preferred_language, marketing_opt_in)
  values (new.id, new.email, left(v_name, 120), left(v_country, 64), v_currency, v_lang, v_marketing)
  on conflict (id) do nothing;

  insert into public.customers (profile_id, email, full_name, country)
  values (new.id, new.email, left(v_name, 120), left(v_country, 64))
  on conflict (profile_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep the profile email in sync when the auth email changes.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
    update public.customers set email = new.email where profile_id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- ---------------------------------------------------------------------------
-- Privilege-escalation guard: only the owner (or the service role) can change
-- a profile's role. Customers editing their own profile cannot touch it.
-- ---------------------------------------------------------------------------
create or replace function public.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if coalesce(auth.role(), '') <> 'service_role' and not public.is_owner() then
      raise exception 'Only the owner can change roles' using errcode = '42501';
    end if;
  end if;
  if new.email is distinct from old.email and coalesce(auth.role(), '') <> 'service_role' then
    -- email is managed by auth; ignore client-side edits
    new.email := old.email;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_role before update on public.profiles
  for each row execute function public.guard_profile_role();

-- Bootstrap helper for the very first owner. Executable by the service role only
-- (see scripts/make-owner.ts).
create or replace function public.promote_to_owner(p_email text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  update public.profiles set role = 'owner' where email = p_email returning id into v_id;
  if v_id is null then
    raise exception 'No profile with email %', p_email;
  end if;
  return v_id;
end;
$$;
revoke all on function public.promote_to_owner(text) from public, anon, authenticated;
