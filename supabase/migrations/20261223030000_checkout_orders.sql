-- Test-mode commerce records. Public clients never mutate these tables.
alter table public.product_variants add column reserved_quantity integer not null default 0;
alter table public.product_variants add constraint variant_reservations_bounded
  check(reserved_quantity >= 0 and reserved_quantity <= stock_quantity);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  reference text not null unique,
  receipt text not null unique,
  payment_mode text not null default 'test' check(payment_mode='test'),
  currency text not null default 'INR' check(currency='INR'),
  subtotal_paise integer not null check(subtotal_paise>0),
  shipping_paise integer not null check(shipping_paise>=0),
  tax_paise integer not null check(tax_paise>=0),
  total_paise integer not null check(total_paise between 100 and 100000000),
  tax_mode text not null check(tax_mode in('none','inclusive','exclusive')),
  rules_snapshot jsonb not null check(jsonb_typeof(rules_snapshot)='object'),
  delivery_snapshot jsonb not null check(jsonb_typeof(delivery_snapshot)='object'),
  quote_snapshot jsonb not null check(jsonb_typeof(quote_snapshot)='object'),
  quote_token text not null check(quote_token ~ '^[0-9a-f]{64}$'),
  payment_state text not null default 'pending' check(payment_state in('pending','authorized','paid','failed','expired','payment_received_review')),
  fulfillment_state text not null default 'unfulfilled' check(fulfillment_state in('unfulfilled','on_hold')),
  provider_state text not null default 'new' check(provider_state in('new','creating','ready','uncertain','failed')),
  provider_order_id text unique check(provider_order_id is null or provider_order_id ~ '^order_[A-Za-z0-9]+$'),
  provider_payment_id text unique check(provider_payment_id is null or provider_payment_id ~ '^pay_[A-Za-z0-9]+$'),
  expires_at timestamptz not null default now()+interval '15 minutes',
  paid_at timestamptz,
  closure_reason text check(closure_reason is null or closure_reason in('timeout','customer_cancelled')),
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint order_balanced_total check(total_paise=subtotal_paise+shipping_paise+case when tax_mode='exclusive' then tax_paise else 0 end),
  constraint paid_order_has_evidence check(payment_state<>'paid' or (provider_payment_id is not null and provider_order_id is not null and paid_at is not null))
);
create index orders_owner_created on public.orders(user_id,created_at desc,id);
create index orders_pending_expiry on public.orders(expires_at) where payment_state in('pending','authorized');
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  product_id uuid not null references public.products(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  product_slug text not null, product_name text not null, variant_name text not null, sku text not null,
  image text not null, personalization text not null default '',
  quantity integer not null check(quantity between 1 and 99),
  unit_paise integer not null check(unit_paise>0),
  personalization_paise integer not null check(personalization_paise>=0),
  total_paise bigint not null check(total_paise=unit_paise::bigint*quantity),
  unique(order_id,variant_id,personalization)
);
create table private.checkout_attempts (
  user_id uuid not null references auth.users(id) on delete restrict,
  request_id uuid not null,
  order_id uuid not null references public.orders(id) on delete restrict,
  request_hash text not null,
  primary key(user_id,request_id)
);
create table public.inventory_reservations (
  order_id uuid not null references public.orders(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  quantity integer not null check(quantity>0),
  state text not null default 'reserved' check(state in('reserved','released','consumed')),
  expires_at timestamptz not null,
  primary key(order_id,variant_id)
);
create table public.inventory_stock_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  kind text not null check(kind in('reserved','released','consumed','late_consumed')),
  quantity integer not null check(quantity>0),
  on_hand_after integer not null check(on_hand_after>=0),
  reserved_after integer not null check(reserved_after>=0),
  created_at timestamptz not null default now(),
  unique(order_id,variant_id,kind)
);
create table public.payment_events (
  event_key text primary key check(length(event_key) between 1 and 180),
  order_id uuid not null references public.orders(id) on delete restrict,
  payment_id text not null,
  observed_state text not null,
  created_at timestamptz not null default now()
);
create table public.payment_webhook_inbox (
  event_id text primary key check(length(event_id) between 1 and 150),
  body_hash text not null check(body_hash ~ '^[0-9a-f]{64}$'),
  kind text not null,
  provider_order_id text not null,
  payment_id text,
  state text not null default 'pending' check(state in('pending','processed','ignored')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.inventory_reservations enable row level security;
alter table public.inventory_stock_events enable row level security;
alter table public.payment_events enable row level security;
alter table public.payment_webhook_inbox enable row level security;
revoke all on public.orders,public.order_items,public.inventory_reservations,public.inventory_stock_events,public.payment_events,public.payment_webhook_inbox from public,anon,authenticated,service_role;
revoke all on private.checkout_attempts from public,anon,authenticated,service_role;
grant select on public.orders,public.order_items to authenticated;
grant select on public.orders,public.order_items,public.inventory_reservations,public.inventory_stock_events,public.payment_events,public.payment_webhook_inbox to service_role;
create policy order_owner_read on public.orders for select to authenticated using(user_id=(select auth.uid()));
create policy order_item_owner_read on public.order_items for select to authenticated using(exists(select 1 from public.orders o where o.id=order_id and o.user_id=(select auth.uid())));
grant select on public.inventory_stock_events to authenticated;
create policy stock_events_staff_read on public.inventory_stock_events for select to authenticated using((select private.has_staff_role(array['owner','manager'])));

create function private.guard_order_snapshot() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='DELETE' then raise exception 'Purchase records require a reviewed retention procedure' using errcode='23514'; end if;
  if (to_jsonb(new)-array['payment_state','fulfillment_state','provider_state','provider_order_id','provider_payment_id','paid_at','updated_at','last_checked_at','closure_reason'])
     is distinct from (to_jsonb(old)-array['payment_state','fulfillment_state','provider_state','provider_order_id','provider_payment_id','paid_at','updated_at','last_checked_at','closure_reason']) then
    raise exception 'Order snapshots are immutable' using errcode='23514';
  end if;
  if old.provider_order_id is not null and new.provider_order_id is distinct from old.provider_order_id
    or old.provider_payment_id is not null and new.provider_payment_id is distinct from old.provider_payment_id
    or old.paid_at is not null and new.paid_at is distinct from old.paid_at then
    raise exception 'Payment evidence is immutable' using errcode='23514';
  end if;
  new.updated_at:=now(); return new;
end; $$;
revoke all on function private.guard_order_snapshot() from public,anon,authenticated,service_role;
create trigger orders_snapshot_guard before update or delete on public.orders for each row execute function private.guard_order_snapshot();
create trigger orders_no_truncate before truncate on public.orders for each statement execute function private.reject_audit_mutation();
create trigger order_items_immutable before update or delete or truncate on public.order_items for each statement execute function private.reject_audit_mutation();
create trigger stock_events_immutable before update or delete or truncate on public.inventory_stock_events for each statement execute function private.reject_audit_mutation();
create trigger payment_events_immutable before update or delete or truncate on public.payment_events for each statement execute function private.reject_audit_mutation();
