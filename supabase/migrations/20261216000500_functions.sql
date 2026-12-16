-- OceanX Digital — transactional business functions
-- These run as SECURITY DEFINER and are granted to service_role only. The app
-- calls them from server code after verifying the caller's permissions.

-- ---------------------------------------------------------------------------
-- Has the current user bought (and paid for) this product?
-- ---------------------------------------------------------------------------
create or replace function public.has_purchased(p_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where oi.product_id = p_product_id
      and o.user_id = auth.uid()
      and o.status = 'paid'
  );
$$;

-- ---------------------------------------------------------------------------
-- Fulfil an order after a human has verified the payment against the bank.
-- Idempotent: calling twice returns the existing result.
-- ---------------------------------------------------------------------------
create or replace function public.fulfill_order(p_order_id uuid, p_payment_id uuid, p_actor uuid, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
  v_permissions int;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.status = 'paid' then
    return jsonb_build_object('order_id', v_order.id, 'already_paid', true);
  end if;
  if v_order.status in ('cancelled', 'refunded') then
    raise exception 'Order % is %, cannot fulfil', v_order.order_number, v_order.status;
  end if;

  select * into v_payment from public.payments where id = p_payment_id and order_id = p_order_id for update;
  if not found then
    raise exception 'Payment not found for order';
  end if;
  if v_payment.amount <> v_order.total or v_payment.currency <> v_order.currency then
    raise exception 'Payment amount/currency does not match order total';
  end if;

  update public.payments set
    status = 'verified',
    reviewed_by = p_actor,
    reviewed_at = now(),
    verification_note = coalesce(p_note, verification_note)
  where id = p_payment_id;

  update public.orders set
    status = 'paid',
    payment_status = 'verified',
    paid_at = now(),
    expires_at = null
  where id = p_order_id;

  insert into public.download_permissions (order_id, order_item_id, user_id, product_id, max_downloads, expires_at)
  select oi.order_id, oi.id, v_order.user_id, oi.product_id,
         p.download_limit * oi.quantity,
         now() + make_interval(days => p.download_expiry_days)
  from public.order_items oi
  join public.products p on p.id = oi.product_id
  where oi.order_id = p_order_id
  on conflict (order_item_id) do nothing;
  get diagnostics v_permissions = row_count;

  insert into public.revenue_records (order_id, payment_id, kind, currency, amount, discount_amount)
  values (p_order_id, p_payment_id, 'sale', v_order.currency, v_order.total, v_order.discount_amount)
  on conflict (order_id, kind) do nothing;

  update public.products p set sales_count = p.sales_count + s.qty
  from (select product_id, sum(quantity) qty from public.order_items where order_id = p_order_id group by product_id) s
  where p.id = s.product_id;

  if v_order.discount_code_id is not null then
    update public.discount_codes set uses_count = uses_count + 1 where id = v_order.discount_code_id;
  end if;

  update public.customers set
    paid_orders = paid_orders + 1,
    total_spent_mvr = total_spent_mvr + case when v_order.currency = 'MVR' then v_order.total else 0 end,
    total_spent_usd = total_spent_usd + case when v_order.currency = 'USD' then v_order.total else 0 end
  where profile_id = v_order.user_id;

  -- Remove purchased items from the customer's saved cart.
  delete from public.cart_items ci
  using public.carts c
  where ci.cart_id = c.id and c.user_id = v_order.user_id
    and ci.product_id in (select product_id from public.order_items where order_id = p_order_id);

  insert into public.audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_data)
  values (p_actor, 'user', 'order.fulfilled', 'order', p_order_id::text,
          jsonb_build_object('payment_id', p_payment_id, 'permissions_created', v_permissions));

  return jsonb_build_object('order_id', p_order_id, 'already_paid', false, 'permissions_created', v_permissions);
end;
$$;

-- ---------------------------------------------------------------------------
-- Free orders (total = 0) are fulfilled without a payment record.
-- ---------------------------------------------------------------------------
create or replace function public.fulfill_free_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_payment_id uuid;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.total <> 0 then raise exception 'Order is not free'; end if;
  if v_order.status = 'paid' then return jsonb_build_object('order_id', p_order_id, 'already_paid', true); end if;

  insert into public.payments (order_id, provider, currency, amount, status, verification_note)
  values (p_order_id, 'free', v_order.currency, 0, 'awaiting_payment', 'Free order — no payment required')
  returning id into v_payment_id;

  return public.fulfill_order(p_order_id, v_payment_id, null, 'Free order');
end;
$$;

-- ---------------------------------------------------------------------------
-- Refund an order (only ever executed from an approved approval request).
-- Records the refund; the money itself is returned by the owner via the bank.
-- ---------------------------------------------------------------------------
create or replace function public.refund_order(p_order_id uuid, p_actor uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_revoked int;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status = 'refunded' then
    return jsonb_build_object('order_id', p_order_id, 'already_refunded', true);
  end if;
  if v_order.status <> 'paid' then
    raise exception 'Only paid orders can be refunded (order is %)', v_order.status;
  end if;

  update public.orders set status = 'refunded', payment_status = 'refunded', refunded_at = now() where id = p_order_id;
  update public.payments set status = 'refunded' where order_id = p_order_id and status = 'verified';

  update public.download_permissions set revoked_at = now(), revoked_by = p_actor, revoke_reason = 'Order refunded'
  where order_id = p_order_id and revoked_at is null;
  get diagnostics v_revoked = row_count;

  insert into public.revenue_records (order_id, kind, currency, amount)
  values (p_order_id, 'refund', v_order.currency, -v_order.total)
  on conflict (order_id, kind) do nothing;

  update public.customers set
    total_spent_mvr = total_spent_mvr - case when v_order.currency = 'MVR' then v_order.total else 0 end,
    total_spent_usd = total_spent_usd - case when v_order.currency = 'USD' then v_order.total else 0 end
  where profile_id = v_order.user_id;

  insert into public.audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_data)
  values (p_actor, 'user', 'order.refunded', 'order', p_order_id::text,
          jsonb_build_object('reason', p_reason, 'permissions_revoked', v_revoked));

  return jsonb_build_object('order_id', p_order_id, 'already_refunded', false, 'permissions_revoked', v_revoked);
end;
$$;

-- ---------------------------------------------------------------------------
-- Atomically consume one download from a permission. Returns null when the
-- permission is not owned by the user, revoked, expired or exhausted.
-- ---------------------------------------------------------------------------
create or replace function public.consume_download(p_permission_id uuid, p_user_id uuid)
returns public.download_permissions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.download_permissions%rowtype;
begin
  update public.download_permissions dp
  set downloads_used = dp.downloads_used + 1
  where dp.id = p_permission_id
    and dp.user_id = p_user_id
    and dp.revoked_at is null
    and (dp.expires_at is null or dp.expires_at > now())
    and dp.downloads_used < dp.max_downloads
    and exists (select 1 from public.orders o where o.id = dp.order_id and o.status = 'paid')
  returning dp.* into v_row;
  if not found then
    return null;
  end if;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- Expire unpaid orders whose payment window has passed (no receipt submitted).
-- ---------------------------------------------------------------------------
create or replace function public.expire_stale_orders()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  with expired as (
    update public.orders set status = 'expired', payment_status = 'expired'
    where status = 'pending_payment'
      and payment_status = 'awaiting_payment'
      and expires_at is not null
      and expires_at < now()
    returning id
  )
  select count(*) into v_count from expired;

  update public.payments p set status = 'expired'
  from public.orders o
  where p.order_id = o.id and o.status = 'expired' and p.status = 'awaiting_payment';

  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Job queue: claim ready jobs (and reclaim jobs whose lease expired, e.g. after
-- a crashed worker). Jobs that exhausted their attempts are marked dead.
-- ---------------------------------------------------------------------------
create or replace function public.claim_jobs(p_worker text, p_limit int default 5, p_lease_seconds int default 300)
returns setof public.jobs
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.jobs
  set status = 'dead', last_error = coalesce(last_error, 'Lease expired after final attempt'), finished_at = now()
  where status = 'running' and locked_until < now() and attempts >= max_attempts;

  return query
  with ready as (
    select j.id
    from public.jobs j
    where (j.status = 'queued' and j.run_at <= now())
       or (j.status = 'running' and j.locked_until < now())
    order by j.priority, j.run_at
    limit p_limit
    for update skip locked
  )
  update public.jobs j
  set status = 'running',
      locked_by = p_worker,
      locked_until = now() + make_interval(secs => p_lease_seconds),
      attempts = j.attempts + 1
  from ready
  where j.id = ready.id
  returning j.*;
end;
$$;

-- ---------------------------------------------------------------------------
-- Fixed-window rate limiter. Returns true when the call is allowed.
-- ---------------------------------------------------------------------------
create or replace function public.check_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count int;
begin
  insert into public.rate_limits (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set count = public.rate_limits.count + 1
  returning count into v_count;
  return v_count <= p_limit;
end;
$$;

-- ---------------------------------------------------------------------------
-- Lock down execution: service_role only (has_purchased is used inside RLS).
-- ---------------------------------------------------------------------------
revoke all on function public.fulfill_order(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.fulfill_free_order(uuid) from public, anon, authenticated;
revoke all on function public.refund_order(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.consume_download(uuid, uuid) from public, anon, authenticated;
revoke all on function public.expire_stale_orders() from public, anon, authenticated;
revoke all on function public.claim_jobs(text, int, int) from public, anon, authenticated;
revoke all on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.fulfill_order(uuid, uuid, uuid, text) to service_role;
grant execute on function public.fulfill_free_order(uuid) to service_role;
grant execute on function public.refund_order(uuid, uuid, text) to service_role;
grant execute on function public.consume_download(uuid, uuid) to service_role;
grant execute on function public.expire_stale_orders() to service_role;
grant execute on function public.claim_jobs(text, int, int) to service_role;
grant execute on function public.check_rate_limit(text, int, int) to service_role;
grant execute on function public.promote_to_owner(text) to service_role;
