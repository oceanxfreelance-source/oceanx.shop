-- OceanX Digital — product catalogue

create type public.product_status as enum (
  'draft', 'ai_processing', 'awaiting_review', 'approved', 'published', 'rejected', 'archived'
);

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
create table public.product_categories (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name         text not null check (char_length(name) between 2 and 80),
  name_dv      text,
  description  text,
  icon         text,                          -- lucide icon name
  sort_order   int not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger product_categories_updated_at before update on public.product_categories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------
create sequence public.product_sku_seq start 1001;

create table public.products (
  id                    uuid primary key default gen_random_uuid(),
  sku                   text not null unique default ('OXD-' || nextval('public.product_sku_seq')::text),
  slug                  text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name                  text not null check (char_length(name) between 2 and 160),
  name_dv               text,
  short_description     text check (char_length(short_description) <= 400),
  short_description_dv  text,
  description           text,
  description_dv        text,
  category_id           uuid references public.product_categories (id) on delete set null,
  product_type          text not null default 'single' check (product_type in ('single', 'bundle')),
  status                public.product_status not null default 'draft',

  -- Prices are stored per currency. No conversion is ever applied.
  price_mvr             numeric(12, 2) check (price_mvr >= 0),
  price_usd             numeric(12, 2) check (price_usd >= 0),
  sale_price_mvr        numeric(12, 2) check (sale_price_mvr >= 0),
  sale_price_usd        numeric(12, 2) check (sale_price_usd >= 0),
  sale_starts_at        timestamptz,
  sale_ends_at          timestamptz,
  is_free               boolean not null default false,
  is_featured           boolean not null default false,
  is_bestseller         boolean not null default false,

  tags                  text[] not null default '{}',
  seo_title             text check (char_length(seo_title) <= 70),
  seo_description       text check (char_length(seo_description) <= 170),
  cover_image_url       text,
  file_formats          text[] not null default '{}',
  total_file_size       bigint not null default 0,
  version               text not null default '1.0',
  download_limit        int not null default 5 check (download_limit between 1 and 100),
  download_expiry_days  int not null default 30 check (download_expiry_days between 1 and 3650),
  instructions          text,
  license_info          text,

  sales_count           int not null default 0,
  rating_avg            numeric(3, 2),
  rating_count          int not null default 0,

  source                text not null default 'manual' check (source in ('manual', 'ai_factory')),
  factory_project_id    uuid,
  created_by            uuid references public.profiles (id) on delete set null,
  published_at          timestamptz,
  search_vector         tsvector,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint sale_mvr_below_price check (sale_price_mvr is null or price_mvr is null or sale_price_mvr < price_mvr),
  constraint sale_usd_below_price check (sale_price_usd is null or price_usd is null or sale_price_usd < price_usd),
  constraint sale_window check (sale_ends_at is null or sale_starts_at is null or sale_ends_at > sale_starts_at),
  constraint published_has_price check (
    status <> 'published' or is_free or price_mvr is not null or price_usd is not null
  )
);
create index products_status_idx on public.products (status);
create index products_category_idx on public.products (category_id) where status = 'published';
create index products_featured_idx on public.products (is_featured) where status = 'published';
create index products_bestseller_idx on public.products (sales_count desc) where status = 'published';
create index products_search_idx on public.products using gin (search_vector);
create index products_tags_idx on public.products using gin (tags);

create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

create or replace function public.products_search_refresh()
returns trigger
language plpgsql
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('simple', coalesce(new.name, '')), 'A') ||
    setweight(to_tsvector('simple', array_to_string(coalesce(new.tags, '{}'), ' ')), 'B') ||
    setweight(to_tsvector('simple', coalesce(new.short_description, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(new.description, '')), 'C');
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;
create trigger products_search before insert or update on public.products
  for each row execute function public.products_search_refresh();

-- ---------------------------------------------------------------------------
-- Product media (public bucket: product-media)
-- ---------------------------------------------------------------------------
create table public.product_images (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  url         text not null,
  storage_path text,
  kind        text not null default 'gallery' check (kind in ('cover', 'gallery', 'preview')),
  alt         text,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- ---------------------------------------------------------------------------
-- Versions and deliverable files (private bucket: product-files)
-- ---------------------------------------------------------------------------
create table public.product_versions (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  version     text not null,
  changelog   text,
  snapshot    jsonb not null default '{}'::jsonb,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (product_id, version)
);

create table public.product_files (
  id               uuid primary key default gen_random_uuid(),
  product_id       uuid not null references public.products (id) on delete cascade,
  version_id       uuid references public.product_versions (id) on delete set null,
  storage_path     text not null unique,
  file_name        text not null,
  file_format      text not null,
  mime_type        text not null,
  size_bytes       bigint not null check (size_bytes >= 0),
  checksum_sha256  text,
  is_active        boolean not null default true,
  sort_order       int not null default 0,
  created_at       timestamptz not null default now()
);
create index product_files_product_idx on public.product_files (product_id) where is_active;

-- Keep products.file_formats / total_file_size in sync with active files.
create or replace function public.refresh_product_file_stats()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products p set
    file_formats = coalesce((
      select array_agg(distinct f.file_format order by f.file_format)
      from public.product_files f where f.product_id = v_product and f.is_active
    ), '{}'),
    total_file_size = coalesce((
      select sum(f.size_bytes) from public.product_files f where f.product_id = v_product and f.is_active
    ), 0)
  where p.id = v_product;
  return null;
end;
$$;
create trigger product_files_stats after insert or update or delete on public.product_files
  for each row execute function public.refresh_product_file_stats();

-- ---------------------------------------------------------------------------
-- Bundles
-- ---------------------------------------------------------------------------
create table public.product_bundles (
  product_id    uuid primary key references public.products (id) on delete cascade,
  savings_note  text,
  created_at    timestamptz not null default now()
);

create table public.product_bundle_items (
  bundle_product_id  uuid not null references public.product_bundles (product_id) on delete cascade,
  item_product_id    uuid not null references public.products (id) on delete restrict,
  sort_order         int not null default 0,
  primary key (bundle_product_id, item_product_id),
  check (bundle_product_id <> item_product_id)
);

-- ---------------------------------------------------------------------------
-- Reviews (verified purchasers only — enforced in RLS)
-- ---------------------------------------------------------------------------
create table public.product_reviews (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  rating      int not null check (rating between 1 and 5),
  title       text check (char_length(title) <= 120),
  body        text check (char_length(body) <= 4000),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (product_id, user_id)
);
create index product_reviews_product_idx on public.product_reviews (product_id) where status = 'approved';
create trigger product_reviews_updated_at before update on public.product_reviews
  for each row execute function public.set_updated_at();

create or replace function public.refresh_product_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products p set
    rating_avg = (select round(avg(rating)::numeric, 2) from public.product_reviews r
                  where r.product_id = v_product and r.status = 'approved'),
    rating_count = (select count(*) from public.product_reviews r
                    where r.product_id = v_product and r.status = 'approved')
  where p.id = v_product;
  return null;
end;
$$;
create trigger product_reviews_rating after insert or update or delete on public.product_reviews
  for each row execute function public.refresh_product_rating();

-- Customers cannot self-approve reviews.
create or replace function public.guard_review_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.status := 'pending';
    elsif new.status is distinct from old.status then
      new.status := 'pending';
    end if;
  end if;
  return new;
end;
$$;
create trigger product_reviews_guard before insert or update on public.product_reviews
  for each row execute function public.guard_review_status();
