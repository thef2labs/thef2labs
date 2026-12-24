-- Forward-only operational records; verified purchase/payment snapshots stay immutable.
alter table public.products add column row_version bigint not null default 1,
  add column draft_data jsonb check(draft_data is null or jsonb_typeof(draft_data)='object'),
  add column ever_published boolean not null default false;
update public.products set ever_published=true where is_active;
create unique index product_variants_sku_case_unique on public.product_variants(upper(sku));
alter table public.collections add column row_version bigint not null default 1;
alter table public.product_variants add column row_version bigint not null default 1,
  add column low_stock_threshold integer not null default 5 check(low_stock_threshold between 0 and 1000000);
alter table public.staff_audit_events add column details jsonb not null default '{}';

create function private.bump_inventory_version() returns trigger language plpgsql set search_path='' as $$
begin new.row_version:=old.row_version+1; return new; end; $$;
create trigger inventory_version before update on public.product_variants for each row execute function private.bump_inventory_version();
revoke all on function private.bump_inventory_version() from public,anon,authenticated,service_role;

create table private.admin_commands (
  actor_id uuid not null, request_id uuid not null, fingerprint text not null, result jsonb not null,
  created_at timestamptz not null default now(), primary key(actor_id,request_id)
);
revoke all on private.admin_commands from public,anon,authenticated,service_role;
create function private.require_admin(roles text[], recent boolean default false) returns text
language plpgsql stable security definer set search_path='' as $$
declare r text;
begin
  if not private.has_staff_role(roles) then raise exception 'Staff permission required' using errcode='42501'; end if;
  select role into r from public.staff_memberships where user_id=auth.uid() and status='active';
  if recent and not exists(select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]')) m
      where m->>'method'='totp' and (m->>'timestamp') ~ '^[0-9]{1,12}$'
        and (m->>'timestamp')::bigint between extract(epoch from now())::bigint-600 and extract(epoch from now())::bigint+30) then
    raise exception 'Verify your authenticator again before this action' using errcode='42501';
  end if;
  return r;
end; $$;
create function private.admin_replay(request_id uuid, command text, input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare previous private.admin_commands%rowtype; fingerprint text;
begin
  if request_id is null then raise exception 'Request reference required' using errcode='23514'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||request_id::text,20261223));
  fingerprint:=private.checkout_hash(jsonb_build_object('command',command,'input',input));
  select * into previous from private.admin_commands c where c.actor_id=auth.uid() and c.request_id=admin_replay.request_id;
  if found then
    if previous.fingerprint<>fingerprint then raise exception 'Request reference already used for another change' using errcode='40001'; end if;
    return previous.result;
  end if;
  return null;
end; $$;
create function private.admin_finish(request_id uuid, command text, input jsonb, result jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  insert into private.admin_commands values(auth.uid(),request_id,private.checkout_hash(jsonb_build_object('command',command,'input',input)),result,now());
  return result;
end; $$;
create function private.admin_audit(action text,target uuid,request_id uuid,details jsonb default '{}') returns void
language sql security definer set search_path='' as $$
  insert into public.staff_audit_events(actor_user_id,action,target_id,correlation_id,details) values(auth.uid(),action,target,request_id,details);
$$;
revoke all on function private.require_admin(text[],boolean),private.admin_replay(uuid,text,jsonb),private.admin_finish(uuid,text,jsonb,jsonb),private.admin_audit(text,uuid,uuid,jsonb) from public,anon,authenticated,service_role;

create table public.catalog_revisions (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id),
  revision bigint not null, action text not null check(action in('draft','published','archived')),
  snapshot jsonb not null, actor_id uuid not null, created_at timestamptz not null default now(), unique(product_id,revision)
);
create table public.catalog_assets (
  id uuid primary key, product_id uuid not null references public.products(id),
  storage_path text not null unique, content_hash text not null check(content_hash ~ '^[a-f0-9]{64}$'),
  width integer not null check(width>0),height integer not null check(height>0 and width::bigint*height<=24000000),
  byte_size integer not null check(byte_size between 1 and 10485760),
  alt_text text not null check(length(btrim(alt_text)) between 1 and 300),
  provenance text not null check(length(btrim(provenance)) between 3 and 1500),
  ready boolean not null default false, approved_at timestamptz, approved_by uuid, published_at timestamptz,
  created_by uuid not null,created_at timestamptz not null default now(),
  check((approved_at is null)=(approved_by is null)),check(published_at is null or (ready and approved_at is not null))
);
create function private.guard_catalog_asset() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='DELETE' or (to_jsonb(new)-array['ready','approved_at','approved_by','published_at']) is distinct from (to_jsonb(old)-array['ready','approved_at','approved_by','published_at'])
    or old.published_at is not null and new is distinct from old then raise exception 'Media versions are immutable' using errcode='23514'; end if;
  return new;
end; $$;
create trigger catalog_assets_immutable before update or delete on public.catalog_assets for each row execute function private.guard_catalog_asset();
revoke all on function private.guard_catalog_asset() from public,anon,authenticated,service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('catalog-media','catalog-media',false,10485760,array['image/webp']) on conflict(id) do nothing;

create table public.inventory_adjustments (
  id uuid primary key, variant_id uuid not null references public.product_variants(id),
  actor_id uuid not null, delta integer not null check(delta<>0 and delta between -1000000 and 1000000),
  reason text not null check(length(btrim(reason)) between 3 and 500),
  kind text not null check(kind in('correction','received','damaged','return_restock')),
  linked_return uuid, on_hand_after integer not null check(on_hand_after>=0),
  reserved_after integer not null check(reserved_after>=0),created_at timestamptz not null default now()
);
create index inventory_adjustments_variant on public.inventory_adjustments(variant_id,created_at desc,id);
create unique index inventory_linked_restock on public.inventory_adjustments(linked_return,variant_id) where linked_return is not null;
create table public.order_operations (
  order_id uuid primary key references public.orders(id),
  state text not null default 'unfulfilled' check(state in('unfulfilled','processing','packed','shipped','delivered','cancelled')),
  cancellation_state text not null default 'none' check(cancellation_state in('none','requested','accepted','rejected')),
  carrier text, tracking_reference text,tracking_url text,shipped_at timestamptz,delivered_at timestamptz,
  row_version bigint not null default 1, updated_at timestamptz not null default now(),
  check(state not in('shipped','delivered') or (length(carrier)>1 and length(tracking_reference)>1 and shipped_at is not null)),
  check(tracking_url is null or tracking_url ~ '^https://[^[:space:]@]+$')
);
create table public.order_operation_events (
  id uuid primary key default gen_random_uuid(),order_id uuid not null references public.orders(id),actor_id uuid,
  kind text not null, previous_state text, next_state text,request_id uuid not null unique,created_at timestamptz not null default now()
);
create table public.order_internal_notes (
  id uuid primary key, order_id uuid not null references public.orders(id),actor_id uuid not null,
  note text not null check(length(btrim(note)) between 3 and 2000),created_at timestamptz not null default now()
);
create table public.order_resolution_requests (
  id uuid primary key, order_id uuid not null references public.orders(id), user_id uuid not null,
  kind text not null check(kind in('cancellation','return')),reason text not null check(length(btrim(reason)) between 3 and 1000),
  policy_snapshot jsonb not null,state text not null default 'requested' check(state in('requested','approved','rejected','received','inspected','closed')),
  decision_reason text,disposition text check(disposition in('restock','discard','keep')),
  actor_id uuid,row_version bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create unique index order_resolution_open on public.order_resolution_requests(order_id,kind) where state not in('rejected','closed');
alter table public.inventory_adjustments add constraint inventory_restock_return foreign key(linked_return) references public.order_resolution_requests(id);
create table public.refund_intents (
  id uuid primary key,order_id uuid not null references public.orders(id),actor_id uuid not null,
  amount_paise integer not null check(amount_paise>0),reason text not null check(length(btrim(reason)) between 3 and 500),
  receipt text not null unique,state text not null default 'requested' check(state in('requested','dispatching','pending','processed','failed','uncertain','review')),
  provider_refund_id text unique check(provider_refund_id is null or provider_refund_id ~ '^rfnd_[A-Za-z0-9]+$'),
  processed_at timestamptz,last_checked_at timestamptz,created_at timestamptz not null default now()
);
create table public.refund_events (
  event_key text primary key,refund_id uuid not null references public.refund_intents(id),state text not null,created_at timestamptz not null default now()
);
create table public.transactional_outbox (
  id uuid primary key default gen_random_uuid(),event_key text not null unique,
  order_id uuid not null references public.orders(id),kind text not null check(kind in('shipped','cancelled','refunded')),
  state text not null default 'queued' check(state in('queued','submitted','delivered','failed','uncertain')),
  snapshot jsonb not null,created_at timestamptz not null default now()
);
create index refund_intents_unresolved on public.refund_intents(last_checked_at) where state in('requested','dispatching','pending','uncertain','review');
create index order_operations_queue on public.order_operations(state,updated_at,order_id);
create index order_notes_order on public.order_internal_notes(order_id,created_at,id);
create index order_events_order on public.order_operation_events(order_id,created_at,id);

do $$ declare t text; begin
  foreach t in array array['catalog_revisions','inventory_adjustments','order_operation_events','order_internal_notes','refund_events'] loop
    execute format('create trigger immutable_events before update or delete or truncate on public.%I for each statement execute function private.reject_audit_mutation()',t);
  end loop;
  foreach t in array array['catalog_revisions','catalog_assets','inventory_adjustments','order_operations','order_operation_events','order_internal_notes','order_resolution_requests','refund_intents','refund_events','transactional_outbox'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
    execute format('grant select on public.%I to service_role',t);
  end loop;
end; $$;
grant select on public.catalog_revisions,public.catalog_assets,public.inventory_adjustments to authenticated;
create policy catalog_revision_staff on public.catalog_revisions for select to authenticated using((select private.has_staff_role(array['owner','manager'])));
create policy catalog_asset_staff on public.catalog_assets for select to authenticated using((select private.has_staff_role(array['owner','manager'])));
create policy inventory_adjustment_staff on public.inventory_adjustments for select to authenticated using((select private.has_staff_role(array['owner','manager'])));
grant select on public.order_operations,public.order_resolution_requests to authenticated;
create policy operation_customer on public.order_operations for select to authenticated using(exists(select 1 from public.orders o where o.id=order_id and o.user_id=(select auth.uid())));
create policy resolution_customer on public.order_resolution_requests for select to authenticated using(user_id=(select auth.uid()));

create function public.admin_adjust_inventory(request_id uuid,variant_ref uuid,expected_version bigint,delta integer,reason text,adjustment_kind text,threshold integer default null,return_ref uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.product_variants%rowtype; previous jsonb; input jsonb; result jsonb; r public.order_resolution_requests%rowtype; bought integer;
begin
  perform private.require_admin(array['owner','manager']);
  input:=jsonb_build_object('variant',variant_ref,'version',expected_version,'delta',delta,'reason',reason,'kind',adjustment_kind,'threshold',threshold,'return',return_ref);
  previous:=private.admin_replay(request_id,'inventory.adjust',input); if previous is not null then return previous; end if;
  if delta is null or delta=0 or abs(delta::bigint)>1000000 or length(btrim(reason)) not between 3 and 500 or reason is null
    or adjustment_kind is null or adjustment_kind not in('correction','received','damaged','return_restock')
    or threshold is not null and threshold not between 0 and 1000000 then raise exception 'Check the stock adjustment and reason' using errcode='23514'; end if;
  perform pg_advisory_xact_lock(2622122501);
  select * into v from public.product_variants where id=variant_ref for update;
  if not found or v.row_version is distinct from expected_version then raise exception 'Record changed; reload before saving' using errcode='40001'; end if;
  if v.stock_quantity::bigint+delta<v.reserved_quantity or v.stock_quantity::bigint+delta>1000000 then raise exception 'This adjustment would consume reserved stock or exceed limits' using errcode='23514'; end if;
  if adjustment_kind='return_restock' then
    select * into r from public.order_resolution_requests where id=return_ref for update;
    select coalesce(sum(quantity),0) into bought from public.order_items where order_id=r.order_id and variant_id=variant_ref;
    if not found or r.state<>'inspected' or r.kind<>'return' or r.disposition<>'restock' or delta<=0 or delta>bought then raise exception 'An inspected, approved restock disposition is required' using errcode='23514'; end if;
  elsif return_ref is not null then raise exception 'Use a return disposition for linked restocks' using errcode='23514'; end if;
  update public.product_variants set stock_quantity=stock_quantity+delta,low_stock_threshold=coalesce(threshold,low_stock_threshold) where id=v.id returning * into v;
  insert into public.inventory_adjustments values(request_id,v.id,auth.uid(),delta,btrim(reason),adjustment_kind,return_ref,v.stock_quantity,v.reserved_quantity,now());
  perform private.admin_audit('inventory.adjusted',v.id,request_id,jsonb_build_object('delta',delta,'kind',adjustment_kind,'balance',v.stock_quantity));
  result:=jsonb_build_object('version',v.row_version,'onHand',v.stock_quantity,'reserved',v.reserved_quantity);
  return private.admin_finish(request_id,'inventory.adjust',input,result);
end; $$;
revoke all on function public.admin_adjust_inventory(uuid,uuid,bigint,integer,text,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.admin_adjust_inventory(uuid,uuid,bigint,integer,text,text,integer,uuid) to authenticated;
