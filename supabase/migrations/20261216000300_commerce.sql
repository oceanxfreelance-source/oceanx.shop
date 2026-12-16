-- OceanX Digital — carts, orders, payments, delivery

create type public.payment_status as enum (
  'awaiting_payment', 'receipt_submitted', 'under_review', 'verified', 'rejected', 'expired', 'refunded'
);

create type public.order_status as enum (
  'pending_payment', 'payment_review', 'paid', 'cancelled', 'expired', 'refunded'
);

-- ---------------------------------------------------------------------------
-- Discount codes
-- ---------------------------------------------------------------------------
create table public.discount_codes (
  id                  uuid primary key default gen_random_uuid(),
  code                extensions.citext not null unique check (code ~* '^[A-Z0-9_-]{3,32}$'),
  description         text,
  discount_type       text not null check (discount_type in ('percent', 'fixed')),
  value               numeric(12, 2) not null check (value > 0),
  currency            text check (currency in ('MVR', 'USD')),  -- required for fixed discounts
  min_order_amount    numeric(12, 2),
  max_uses            int check (max_uses > 0),
  uses_count          int not null default 0,
  per_customer_limit  int check (per_customer_limit > 0),
  product_ids         uuid[],                                     -- null = applies to all
  starts_at           timestamptz,
  ends_at             timestamptz,
  is_active           boolean not null default true,
  created_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint percent_range check (discount_type <> 'percent' or value <= 100),
  constraint fixed_has_currency check (discount_type <> 'fixed' or currency is not null)
);
create trigger discount_codes_updated_at before update on public.discount_codes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Carts (persisted for signed-in customers; used for abandoned-cart analysis)
-- ---------------------------------------------------------------------------
create table public.carts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique references public.profiles (id) on delete cascade,
  currency    text not null default 'MVR' check (currency in ('MVR', 'USD')),
  converted_order_id uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger carts_updated_at before update on public.carts
  for each row execute function public.set_updated_at();

create table public.cart_items (
  id          uuid primary key default gen_random_uuid(),
  cart_id     uuid not null references public.carts (id) on delete cascade,
  product_id  uuid not null references public.products (id) on delete cascade,
  quantity    int not null default 1 check (quantity between 1 and 20),
  created_at  timestamptz not null default now(),
  unique (cart_id, product_id)
);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create sequence public.order_number_seq start 1001;

create table public.orders (
  id                uuid primary key default gen_random_uuid(),
  order_number      text not null unique default ('OX-' || to_char(now(), 'YYMM') || '-' || nextval('public.order_number_seq')::text),
  user_id           uuid not null references public.profiles (id) on delete restrict,
  customer_id       uuid references public.customers (id) on delete set null,
  email             extensions.citext not null,
  full_name         text not null,
  phone             text,
  country           text not null,
  currency          text not null check (currency in ('MVR', 'USD')),
  subtotal          numeric(12, 2) not null check (subtotal >= 0),
  discount_amount   numeric(12, 2) not null default 0 check (discount_amount >= 0),
  total             numeric(12, 2) not null check (total >= 0),
  discount_code_id  uuid references public.discount_codes (id) on delete set null,
  discount_code     text,
  status            public.order_status not null default 'pending_payment',
  payment_status    public.payment_status not null default 'awaiting_payment',
  payment_method    text not null default 'manual_bank_transfer',
  customer_note     text check (char_length(customer_note) <= 1000),
  expires_at        timestamptz,
  paid_at           timestamptz,
  cancelled_at      timestamptz,
  refunded_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint total_math check (total = greatest(subtotal - discount_amount, 0))
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_payment_status_idx on public.orders (payment_status);
create index orders_paid_at_idx on public.orders (paid_at) where paid_at is not null;
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  product_id    uuid not null references public.products (id) on delete restrict,
  product_name  text not null,
  sku           text not null,
  currency      text not null check (currency in ('MVR', 'USD')),
  unit_price    numeric(12, 2) not null check (unit_price >= 0),
  quantity      int not null default 1 check (quantity between 1 and 20),
  line_total    numeric(12, 2) not null check (line_total >= 0),
  created_at    timestamptz not null default now()
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

-- ---------------------------------------------------------------------------
-- Payments (one order can have several attempts, e.g. after a rejection)
-- ---------------------------------------------------------------------------
create table public.payments (
  id                     uuid primary key default gen_random_uuid(),
  order_id               uuid not null references public.orders (id) on delete cascade,
  provider               text not null default 'manual_bank_transfer',
  currency               text not null check (currency in ('MVR', 'USD')),
  amount                 numeric(12, 2) not null check (amount >= 0),   -- original amount, never converted
  status                 public.payment_status not null default 'awaiting_payment',
  transaction_reference  text check (char_length(transaction_reference) <= 120),
  payer_name             text check (char_length(payer_name) <= 120),
  claimed_paid_at        timestamptz,
  submitted_at           timestamptz,
  reviewed_by            uuid references public.profiles (id) on delete set null,
  reviewed_at            timestamptz,
  verification_note      text,
  rejection_reason       text,
  internal_note          text,
  provider_payload       jsonb not null default '{}'::jsonb,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id);
create index payments_status_idx on public.payments (status, created_at desc);
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

create table public.payment_receipts (
  id             uuid primary key default gen_random_uuid(),
  payment_id     uuid not null references public.payments (id) on delete cascade,
  order_id       uuid not null references public.orders (id) on delete cascade,
  uploaded_by    uuid not null references public.profiles (id) on delete cascade,
  storage_path   text not null unique,
  file_name      text not null,
  mime_type      text not null,
  size_bytes     bigint not null,
  sha256         text,
  -- AI assistance only: extracted fields and consistency flags. Never proof of payment.
  ai_extraction  jsonb,
  ai_flags       text[] not null default '{}',
  ai_checked_at  timestamptz,
  created_at     timestamptz not null default now()
);
create index payment_receipts_payment_idx on public.payment_receipts (payment_id);

-- ---------------------------------------------------------------------------
-- Payment configuration. Bank details are entered by the owner — never seeded.
-- ---------------------------------------------------------------------------
create table public.payment_settings (
  id               uuid primary key default gen_random_uuid(),
  provider         text not null default 'manual_bank_transfer',
  currency         text not null check (currency in ('MVR', 'USD')),
  is_active        boolean not null default false,
  display_name     text not null,
  bank_name        text,
  account_name     text,
  account_number   text,
  branch           text,
  swift_code       text,
  iban             text,
  instructions     text,
  instructions_dv  text,
  payment_window_hours int not null default 72 check (payment_window_hours between 1 and 720),
  updated_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (provider, currency),
  constraint active_requires_details check (
    not is_active or provider <> 'manual_bank_transfer' or
    (bank_name is not null and account_name is not null and account_number is not null)
  )
);
create trigger payment_settings_updated_at before update on public.payment_settings
  for each row execute function public.set_updated_at();

insert into public.payment_settings (provider, currency, display_name, is_active) values
  ('manual_bank_transfer', 'MVR', 'Bank transfer (MVR)', false),
  ('manual_bank_transfer', 'USD', 'Bank transfer (USD)', false);

-- ---------------------------------------------------------------------------
-- Delivery: download permissions + logs
-- ---------------------------------------------------------------------------
create table public.download_permissions (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders (id) on delete cascade,
  order_item_id   uuid not null references public.order_items (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  product_id      uuid not null references public.products (id) on delete restrict,
  max_downloads   int not null check (max_downloads > 0),
  downloads_used  int not null default 0 check (downloads_used >= 0),
  expires_at      timestamptz,
  revoked_at      timestamptz,
  revoked_by      uuid references public.profiles (id) on delete set null,
  revoke_reason   text,
  created_at      timestamptz not null default now(),
  unique (order_item_id)
);
create index download_permissions_user_idx on public.download_permissions (user_id, created_at desc);

create table public.download_logs (
  id             uuid primary key default gen_random_uuid(),
  permission_id  uuid references public.download_permissions (id) on delete set null,
  user_id        uuid references public.profiles (id) on delete set null,
  product_id     uuid references public.products (id) on delete set null,
  file_id        uuid references public.product_files (id) on delete set null,
  file_name      text,
  status         text not null check (status in ('success', 'denied')),
  reason         text,
  ip_hash        text,
  user_agent     text,
  created_at     timestamptz not null default now()
);
create index download_logs_user_idx on public.download_logs (user_id, created_at desc);
create index download_logs_created_idx on public.download_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- Finance
-- ---------------------------------------------------------------------------
create table public.revenue_records (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid references public.orders (id) on delete set null,
  payment_id   uuid references public.payments (id) on delete set null,
  kind         text not null check (kind in ('sale', 'refund')),
  currency     text not null check (currency in ('MVR', 'USD')),
  amount       numeric(12, 2) not null,       -- positive for sales, negative for refunds
  discount_amount numeric(12, 2) not null default 0,
  recorded_at  timestamptz not null default now(),
  unique (order_id, kind)
);
create index revenue_records_recorded_idx on public.revenue_records (recorded_at);

create table public.expenses (
  id            uuid primary key default gen_random_uuid(),
  category      text not null check (category in ('ai', 'hosting', 'software', 'marketing', 'payment_fees', 'other')),
  description   text not null,
  vendor        text,
  currency      text not null check (currency in ('MVR', 'USD')),
  amount        numeric(12, 2) not null check (amount >= 0),
  expense_date  date not null default current_date,
  source        text not null default 'manual' check (source in ('manual', 'import')),
  recorded_by   uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now()
);
create index expenses_date_idx on public.expenses (expense_date);

-- Owner-entered exchange rates. Reports only combine currencies with an explicit,
-- dated rate from this table.
create table public.exchange_rates (
  id              uuid primary key default gen_random_uuid(),
  base_currency   text not null default 'USD' check (base_currency in ('MVR', 'USD')),
  quote_currency  text not null default 'MVR' check (quote_currency in ('MVR', 'USD')),
  rate            numeric(14, 6) not null check (rate > 0),
  effective_date  date not null,
  source          text not null,
  recorded_by     uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  check (base_currency <> quote_currency)
);
create index exchange_rates_date_idx on public.exchange_rates (effective_date desc);
