-- OceanX Digital — Row Level Security and storage
-- Principle: customers see only their own data and published catalogue content;
-- owner/admin get full access via public.is_admin(); privileged automation
-- uses the service role from server code only.

-- Enable RLS on every table in the public schema.
do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end;
$$;

-- Admin full-access policy on every table (owner/admin roles).
do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public'
             and tablename not in ('audit_logs', 'rate_limits', 'jobs') loop
    execute format(
      'create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
      'admin_all_' || t.tablename, t.tablename);
  end loop;
end;
$$;

-- Audit logs: admins may read and append, never modify (trigger also blocks it).
create policy audit_logs_admin_select on public.audit_logs for select to authenticated using (public.is_admin());
create policy audit_logs_admin_insert on public.audit_logs for insert to authenticated with check (public.is_admin());
-- Jobs: admins may read the queue (workers use the service role).
create policy jobs_admin_select on public.jobs for select to authenticated using (public.is_admin());
-- rate_limits: service role only (no policies).

-- ---------------------------------------------------------------------------
-- Roles & profiles
-- ---------------------------------------------------------------------------
create policy roles_read on public.roles for select to authenticated using (true);

create policy profiles_self_select on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy customers_self_select on public.customers for select to authenticated using (profile_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Catalogue (public)
-- ---------------------------------------------------------------------------
create policy categories_public_read on public.product_categories for select to anon, authenticated
  using (is_active);

create policy products_public_read on public.products for select to anon, authenticated
  using (status = 'published');

create policy product_images_public_read on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));

create policy product_bundles_public_read on public.product_bundles for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));

create policy product_bundle_items_public_read on public.product_bundle_items for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = bundle_product_id and p.status = 'published'));

-- product_files / product_versions: admin only. Customers download through the
-- server route, which checks ownership and never exposes storage paths.

create policy reviews_public_read on public.product_reviews for select to anon, authenticated
  using (status = 'approved' or user_id = auth.uid());
create policy reviews_insert_verified on public.product_reviews for insert to authenticated
  with check (user_id = auth.uid() and public.has_purchased(product_id));
create policy reviews_update_own on public.product_reviews for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy reviews_delete_own on public.product_reviews for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Carts
-- ---------------------------------------------------------------------------
create policy carts_own on public.carts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy cart_items_own on public.cart_items for all to authenticated
  using (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- Orders, payments, delivery — read-only for customers. Creation and status
-- changes go through validated server actions (prices computed server-side).
-- ---------------------------------------------------------------------------
create policy orders_own_select on public.orders for select to authenticated using (user_id = auth.uid());
create policy order_items_own_select on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy payments_own_select on public.payments for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy payment_receipts_own_select on public.payment_receipts for select to authenticated
  using (uploaded_by = auth.uid());
create policy download_permissions_own_select on public.download_permissions for select to authenticated
  using (user_id = auth.uid());
create policy download_logs_own_select on public.download_logs for select to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Support — customers read their tickets and non-internal messages.
-- ---------------------------------------------------------------------------
create policy support_tickets_own_select on public.support_tickets for select to authenticated
  using (user_id = auth.uid());
create policy support_messages_own_select on public.support_messages for select to authenticated
  using (not is_internal and exists (
    select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- Settings & notifications
-- ---------------------------------------------------------------------------
create policy store_settings_public_read on public.store_settings for select to anon, authenticated
  using (is_public);
create policy notifications_own on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_own_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Storage buckets
--   product-media  public   cover images, gallery and preview images
--   product-files  private  deliverable files (served only via /api/download)
--   receipts       private  customer payment receipts
--   ai-outputs     private  files generated by AI employees
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-media', 'product-media', true, 10485760,
     array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('product-files', 'product-files', false, 524288000, null),
  ('receipts', 'receipts', false, 10485760,
     array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
  ('ai-outputs', 'ai-outputs', false, 104857600, null)
on conflict (id) do nothing;

create policy storage_admin_all on storage.objects for all to authenticated
  using (bucket_id in ('product-media', 'product-files', 'receipts', 'ai-outputs') and public.is_admin())
  with check (bucket_id in ('product-media', 'product-files', 'receipts', 'ai-outputs') and public.is_admin());

create policy storage_public_media_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'product-media');
