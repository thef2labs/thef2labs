-- Live commerce is opt-in in the application; existing orders remain Test Mode.
-- Scoped claims let old Test Mode deployments/workers coexist with the live site.
alter table public.orders drop constraint orders_payment_mode_check;
alter table public.orders add constraint orders_payment_mode_check check(payment_mode in('test','live'));
alter table public.payment_webhook_inbox add column payment_mode text not null default 'test' check(payment_mode in('test','live'));
create index webhook_inbox_mode_pending on public.payment_webhook_inbox(payment_mode,available_at,created_at) where state='pending';
create index orders_mode_reconciliation on public.orders(payment_mode,last_checked_at,created_at) where payment_state in('pending','authorized','expired');

create function private.set_checkout_payment_mode() returns trigger language plpgsql set search_path='' as $$
begin
  new.payment_mode:=coalesce(new.rules_snapshot->>'paymentMode',new.payment_mode,'test');
  if new.payment_mode not in('test','live') or (new.payment_mode='live' and new.rules_snapshot->>'kind' is distinct from 'approved') then
    raise exception 'Live checkout requires approved rules' using errcode='23514';
  end if;
  return new;
end; $$;
revoke all on function private.set_checkout_payment_mode() from public,anon,authenticated,service_role;
create trigger orders_payment_mode_before_insert before insert on public.orders for each row execute function private.set_checkout_payment_mode();

create or replace function private.checkout_base_quote(customer_id uuid, cart jsonb, delivery jsonb, settings jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare line jsonb; item jsonb; items jsonb:='[]'; v record; wanted record;
  qty integer; personal text; unit bigint; subtotal bigint; shipping bigint; tax bigint; total bigint; rate integer;
  tax_mode text; result jsonb; prefix text; serviceable boolean:=false;
begin
  if coalesce(settings->>'paymentMode','test') not in('test','live') or
    (settings->>'paymentMode'='live' and settings->>'kind' is distinct from 'approved') then
    raise exception 'Live checkout requires approved rules' using errcode='23514';
  end if;
  if not exists(select 1 from auth.users where id=customer_id and email_confirmed_at is not null) then raise exception 'Verified customer required' using errcode='42501'; end if;
  if jsonb_typeof(cart) is distinct from 'array' or jsonb_array_length(cart) not between 1 and 30 then raise exception 'Choose 1 to 30 cart lines' using errcode='23514'; end if;
  if jsonb_typeof(delivery) is distinct from 'object' or coalesce(delivery->>'country_code','')<>'IN'
     or coalesce(length(delivery->>'recipient_name'),0) not between 1 and 120
     or coalesce(delivery->>'phone','') !~ '^[6-9][0-9]{9}$'
     or coalesce(length(delivery->>'address_line_1'),0) not between 1 and 200
     or coalesce(length(delivery->>'address_line_2'),0)>200
     or coalesce(length(delivery->>'city'),0) not between 1 and 100
     or coalesce(length(delivery->>'region'),0) not between 1 and 100
     or coalesce(delivery->>'postal_code','') !~ '^[1-9][0-9]{5}$' then raise exception 'Check delivery details' using errcode='23514'; end if;
  if jsonb_typeof(settings) is distinct from 'object' or coalesce(settings->>'kind','') not in('development-test','approved')
     or coalesce(length(settings->>'revision'),0) not between 1 and 80
     or coalesce(settings->>'shippingPaise','') !~ '^[0-9]{1,9}$'
     or coalesce(settings->>'taxBasisPoints','') !~ '^[0-9]{1,5}$'
     or coalesce(settings->>'taxMode','') not in('none','inclusive','exclusive')
     or jsonb_typeof(settings->'pinPrefixes') is distinct from 'array' then raise exception 'Checkout rules are incomplete' using errcode='23514'; end if;
  shipping:=(settings->>'shippingPaise')::bigint; rate:=(settings->>'taxBasisPoints')::integer; tax_mode:=settings->>'taxMode';
  if shipping>100000000 or rate>10000 or (tax_mode='none' and rate<>0) then raise exception 'Invalid fee configuration' using errcode='23514'; end if;
  for prefix in select jsonb_array_elements_text(settings->'pinPrefixes') loop
    if prefix<>'all' and prefix !~ '^[1-9][0-9]{0,5}$' then raise exception 'Invalid delivery configuration' using errcode='23514'; end if;
    if prefix='all' or left(delivery->>'postal_code',length(prefix))=prefix then serviceable:=true; end if;
  end loop;
  if not serviceable then raise exception 'Delivery is unavailable for this PIN code' using errcode='23514'; end if;
  for line in select jsonb_array_elements(cart) loop
    if jsonb_typeof(line) is distinct from 'object' or coalesce(line->>'variantId','') !~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'
       or jsonb_typeof(line->'quantity') is distinct from 'number' or coalesce(line->>'quantity','') !~ '^[1-9][0-9]?$'
       or jsonb_typeof(line->'text') is distinct from 'string' or coalesce(length(line->>'slug'),0) not between 1 and 160 then
      raise exception 'Check cart options and quantities' using errcode='23514';
    end if;
    select pv.*,p.id as pid,p.slug,p.name,p.base_price_paise,p.personalization_max_length,p.personalization_surcharge_paise into v
      from public.product_variants pv join public.products p on p.id=pv.product_id join public.collections c on c.id=p.collection_id
      where pv.id=(line->>'variantId')::uuid and p.slug=line->>'slug' and pv.is_active and p.is_active and c.is_active;
    if not found then raise exception 'A product option is no longer available' using errcode='23514'; end if;
    qty:=(line->>'quantity')::integer; personal:=btrim(line->>'text');
    if length(personal)>coalesce(v.personalization_max_length,0) then raise exception 'Check personalization length' using errcode='23514'; end if;
    unit:=v.base_price_paise::bigint+v.price_adjustment_paise+case when personal<>'' then v.personalization_surcharge_paise else 0 end;
    item:=jsonb_build_object('productId',v.pid,'variantId',v.id,'slug',v.slug,'name',v.name,'variantName',coalesce(v.option_values->>'name','Standard'),
      'sku',v.sku,'personalization',personal,'quantity',qty,'unitPaise',unit,'personalizationPaise',case when personal<>'' then v.personalization_surcharge_paise else 0 end,
      'totalPaise',unit*qty,'image',coalesce(
        (select storage_path from public.product_variant_media where variant_id=v.id and storage_path ~ '^(/images/[a-zA-Z0-9/_-]+\.(png|webp|jpe?g)|/media/catalog/[0-9a-f-]{36}[.]webp)$' order by display_order limit 1),
        (select storage_path from public.product_media where product_id=v.pid and storage_path ~ '^(/images/[a-zA-Z0-9/_-]+\.(png|webp|jpe?g)|/media/catalog/[0-9a-f-]{36}[.]webp)$' order by display_order limit 1),'/images/unavailable.svg'));
    items:=items||jsonb_build_array(item);
  end loop;
  -- Merge identical configurations before checking per-line and per-SKU stock.
  select jsonb_agg(base||jsonb_build_object('quantity',q,'totalPaise',(base->>'unitPaise')::bigint*q) order by base->>'variantId',base->>'personalization') into items
    from(select entry-array['quantity','totalPaise'] as base,sum((entry->>'quantity')::integer)::integer as q from jsonb_array_elements(items) entry group by entry-array['quantity','totalPaise']) merged;
  if exists(select 1 from jsonb_array_elements(items) e where (e->>'quantity')::integer>99) then raise exception 'Use at most 99 units per configuration' using errcode='23514'; end if;
  for wanted in select (e->>'variantId')::uuid as id,sum((e->>'quantity')::integer)::integer as quantity from jsonb_array_elements(items) e group by e->>'variantId' loop
    if not exists(select 1 from public.product_variants where id=wanted.id and stock_quantity-reserved_quantity>=wanted.quantity) then raise exception 'Stock changed; review your cart' using errcode='23514'; end if;
  end loop;
  select sum((e->>'totalPaise')::bigint) into subtotal from jsonb_array_elements(items) e;
  tax:=case when tax_mode='exclusive' then ((subtotal+shipping)*rate+5000)/10000 when tax_mode='inclusive' then ((subtotal+shipping)*rate+(10000+rate)/2)/(10000+rate) else 0 end;
  total:=subtotal+shipping+case when tax_mode='exclusive' then tax else 0 end;
  if total not between 100 and 100000000 then raise exception 'Order total is outside checkout limits' using errcode='23514'; end if;
  result:=jsonb_build_object('items',items,'subtotalPaise',subtotal,'shippingPaise',shipping,'taxPaise',tax,'taxMode',tax_mode,'totalPaise',total,'currency','INR','delivery',delivery,'rules',settings);
  return result||jsonb_build_object('token',private.checkout_hash(result||jsonb_build_object('customer',customer_id)));
end; $$;

create function public.enqueue_checkout_webhook_for_mode(event_ref text, payload_hash text, event_kind text, provider_order_ref text, provider_payment_ref text, active_payment_mode text)
returns text language plpgsql security definer set search_path='' as $$
declare previous_hash text;
begin
  if active_payment_mode is null or active_payment_mode not in('test','live') then raise exception 'Invalid payment mode' using errcode='23514'; end if;
  if event_ref is null or length(event_ref) not between 1 and 150 or coalesce(payload_hash,'') !~ '^[0-9a-f]{64}$'
    or coalesce(event_kind,'') not in('payment.authorized','payment.captured','payment.failed','order.paid')
    or coalesce(provider_order_ref,'') !~ '^order_[A-Za-z0-9]+$'
    or (provider_payment_ref is not null and provider_payment_ref !~ '^pay_[A-Za-z0-9]+$') then raise exception 'Invalid webhook receipt' using errcode='23514'; end if;
  event_ref:=active_payment_mode||':'||encode(sha256(convert_to(event_ref,'UTF8')),'hex');
  insert into public.payment_webhook_inbox(event_id,body_hash,kind,provider_order_id,payment_id,payment_mode)
    values(event_ref,payload_hash,event_kind,provider_order_ref,provider_payment_ref,active_payment_mode) on conflict do nothing;
  select body_hash into previous_hash from public.payment_webhook_inbox where event_id=event_ref;
  if previous_hash<>payload_hash then return 'conflict'; end if;
  return 'accepted';
end; $$;

create function public.claim_checkout_webhooks_for_mode(active_payment_mode text,batch_size integer default 10) returns jsonb language sql security definer set search_path='' as $$
  with selected as(select event_id from public.payment_webhook_inbox where payment_mode=active_payment_mode and state='pending' and available_at<=now()
    order by created_at,event_id for update skip locked limit greatest(1,least(batch_size,20))),
  claimed as(update public.payment_webhook_inbox i set attempts=attempts+1,available_at=now()+interval '2 minutes' from selected s where i.event_id=s.event_id returning i.*)
  select coalesce(jsonb_agg(to_jsonb(claimed)),'[]'::jsonb) from claimed;
$$;
create or replace function public.claim_checkout_webhooks(batch_size integer default 10) returns jsonb language sql security definer set search_path='' as $$
  select public.claim_checkout_webhooks_for_mode('test',batch_size);
$$;
create function public.claim_checkout_reconciliation_for_mode(active_payment_mode text,batch_size integer default 10) returns jsonb language sql security definer set search_path='' as $$
  with selected as(select id from public.orders where payment_mode=active_payment_mode and payment_state in('pending','authorized','expired') and provider_state in('creating','ready','uncertain')
    and created_at>now()-interval '7 days' and (last_checked_at is null or last_checked_at<now()-interval '30 seconds')
    order by last_checked_at nulls first,created_at,id for update skip locked limit greatest(1,least(batch_size,20))),
  claimed as(update public.orders o set last_checked_at=now() from selected s where o.id=s.id returning o.*)
  select coalesce(jsonb_agg(to_jsonb(claimed)),'[]'::jsonb) from claimed;
$$;
create or replace function public.claim_checkout_reconciliation(batch_size integer default 10) returns jsonb language sql security definer set search_path='' as $$
  select public.claim_checkout_reconciliation_for_mode('test',batch_size);
$$;

create or replace function public.admin_request_refund(request_id uuid,order_ref uuid,amount integer,reason text,confirmed boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o public.orders%rowtype;committed bigint;input jsonb;previous jsonb;result jsonb;
begin
  perform private.require_admin(array['owner'],true);
  input:=jsonb_build_object('order',order_ref,'amount',amount,'reason',reason,'confirmed',confirmed);
  previous:=private.admin_replay(request_id,'refund.request',input);if previous is not null then return previous;end if;
  select * into o from public.orders where id=order_ref for update;
  if not found then raise exception 'Order not found' using errcode='P0002';end if;
  if o.payment_mode not in('test','live') or o.payment_state not in('paid','payment_received_review') or o.provider_payment_id is null or o.paid_at is null
    or confirmed is distinct from true or amount is null or amount<100 or coalesce(length(btrim(reason)),0) not between 3 and 500 then raise exception 'A captured payment, confirmation, amount and refund reason are required' using errcode='23514';end if;
  select coalesce(sum(amount_paise),0) into committed from public.refund_intents where order_id=o.id and state<>'failed';
  if committed+amount>o.total_paise or o.total_paise-committed-amount between 1 and 99 then raise exception 'Refund exceeds the uncommitted captured balance' using errcode='23514';end if;
  insert into public.refund_intents(id,order_id,actor_id,amount_paise,reason,receipt) values(request_id,o.id,auth.uid(),amount,btrim(reason),'f2r_'||replace(request_id::text,'-',''));
  perform private.admin_audit('refund.requested',o.id,request_id,jsonb_build_object('amountPaise',amount,'intentId',request_id));
  result:=jsonb_build_object('id',request_id,'state','requested');return private.admin_finish(request_id,'refund.request',input,result);
end; $$;

create function public.claim_refund_intent_for_mode(refund_ref uuid,active_payment_mode text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.refund_intents%rowtype;o public.orders%rowtype;
begin
  -- Claim exactly once, and never consume another mode's refund request.
  update public.refund_intents f set state='dispatching',last_checked_at=now()
    where f.id=refund_ref and f.state='requested' and exists(select 1 from public.orders x where x.id=f.order_id and x.payment_mode=active_payment_mode) returning f.* into r;
  if not found then return null; end if;
  select * into o from public.orders where id=r.order_id;
  return to_jsonb(r)||jsonb_build_object('paymentId',o.provider_payment_id,'currency',o.currency,'paymentMode',o.payment_mode);
end; $$;
create or replace function public.claim_refund_intent(refund_ref uuid) returns jsonb language sql security definer set search_path='' as $$
  select public.claim_refund_intent_for_mode(refund_ref,'test');
$$;
create function public.claim_refund_reconciliation_for_mode(active_payment_mode text,batch_size integer default 5) returns jsonb language sql security definer set search_path='' as $$
  with selected as(select f.id from public.refund_intents f join public.orders o on o.id=f.order_id where o.payment_mode=active_payment_mode
    and f.state in('requested','dispatching','pending','uncertain','review') and (f.last_checked_at is null or f.last_checked_at<now()-interval '1 minute')
    order by f.last_checked_at nulls first,f.created_at,f.id for update of f skip locked limit greatest(1,least(batch_size,10))),
  claimed as(update public.refund_intents r set last_checked_at=now() from selected s where r.id=s.id returning r.*)
  select coalesce(jsonb_agg(to_jsonb(claimed)),'[]') from claimed;
$$;
create or replace function public.claim_refund_reconciliation(batch_size integer default 5) returns jsonb language sql security definer set search_path='' as $$
  select public.claim_refund_reconciliation_for_mode('test',batch_size);
$$;
revoke all on function public.enqueue_checkout_webhook_for_mode(text,text,text,text,text,text),public.claim_checkout_webhooks_for_mode(text,integer),public.claim_checkout_reconciliation_for_mode(text,integer),public.claim_refund_intent_for_mode(uuid,text),public.claim_refund_reconciliation_for_mode(text,integer) from public,anon,authenticated;
grant execute on function public.enqueue_checkout_webhook_for_mode(text,text,text,text,text,text),public.claim_checkout_webhooks_for_mode(text,integer),public.claim_checkout_reconciliation_for_mode(text,integer),public.claim_refund_intent_for_mode(uuid,text),public.claim_refund_reconciliation_for_mode(text,integer) to service_role;

-- Financial summaries and their drill-down queues never mix Test and Live Mode.
create function public.admin_overview_for_mode(active_payment_mode text,period_start timestamptz,period_end timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text;metrics jsonb;captured bigint;refunded bigint;
begin
  if active_payment_mode is null or active_payment_mode not in('test','live') then raise exception 'Choose a payment mode' using errcode='23514';end if;
  r:=private.require_admin(array['owner','manager','support']);
  if period_start is null or period_end is null or period_end<=period_start or period_end-period_start>interval '367 days' then raise exception 'Choose a valid date range of at most one year' using errcode='23514';end if;
  if r<>'support' then
    select coalesce(sum(total_paise),0) into captured from public.orders where payment_mode=active_payment_mode and paid_at>=period_start and paid_at<period_end;
    select coalesce(sum(amount_paise),0) into refunded from public.refund_intents f join public.orders o on o.id=f.order_id where o.payment_mode=active_payment_mode and f.state='processed' and processed_at>=period_start and processed_at<period_end;
    metrics:=jsonb_build_object('paidOrders',(select count(*) from public.orders where payment_mode=active_payment_mode and paid_at>=period_start and paid_at<period_end),'capturedPaise',captured,'refundedPaise',refunded,'netPaise',captured-refunded);
  end if;
  return jsonb_build_object('metrics',metrics,'refreshedAt',now(),
    'unfulfilled',(select count(*) from public.orders o left join public.order_operations op on op.order_id=o.id where o.payment_mode=active_payment_mode and o.payment_state='paid' and coalesce(op.state,'unfulfilled') in('unfulfilled','processing','packed') and coalesce(op.cancellation_state,'none')<>'accepted'),
    'newInquiries',(select count(*) from public.inquiries where status='new'),
    'lowStock',case when r<>'support' then (select count(*) from public.product_variants v join public.products p on p.id=v.product_id where v.is_active and p.is_active and v.stock_quantity-v.reserved_quantity<=v.low_stock_threshold) else null end,
    'paymentReview',(select count(*) from public.orders where payment_mode=active_payment_mode and (payment_state='payment_received_review' or provider_state='uncertain' and payment_state in('pending','authorized'))),
    'refundReview',case when r<>'support' then (select count(*) from public.refund_intents f join public.orders o on o.id=f.order_id where o.payment_mode=active_payment_mode and f.state in('uncertain','review')) else null end,
    'resolutionRequests',(select count(*) from public.order_resolution_requests q join public.orders o on o.id=q.order_id where o.payment_mode=active_payment_mode and q.state='requested'),
    'queuedNotifications',case when r<>'support' then (select count(*) from public.transactional_outbox t join public.orders o on o.id=t.order_id where o.payment_mode=active_payment_mode and t.state in('queued','failed','uncertain')) else null end);
end; $$;
create or replace function public.admin_orders_for_mode(active_payment_mode text,page_no integer default 1,query_text text default '',payment_filter text default '',fulfillment_filter text default '',event_filter text default '',period_start timestamptz default null,period_end timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r text;result jsonb;
begin
  if active_payment_mode is null or active_payment_mode not in('test','live') then raise exception 'Choose a payment mode' using errcode='23514';end if;
  r:=private.require_admin(array['owner','manager','support']);
  if page_no not between 1 and 10000 or length(query_text)>160 or payment_filter not in('','pending','authorized','paid','failed','expired','payment_received_review','attention')
    or fulfillment_filter not in('','unfulfilled','processing','packed','shipped','delivered','cancelled','needs_fulfillment','resolution','refund_review') or event_filter not in('','captures','refunds','net')
    or event_filter<>'' and (period_start is null or period_end is null or period_end<=period_start or period_end-period_start>interval '367 days') then raise exception 'Check order filters' using errcode='23514';end if;
  if r='support' and (event_filter<>'' or fulfillment_filter='refund_review') then raise exception 'Financial reporting permission required' using errcode='42501';end if;
  with filtered as(
    select o.*,coalesce(op.state,'unfulfilled') as operational_state,coalesce(op.cancellation_state,'none') as cancellation,
      case when r='support' then left(o.delivery_snapshot->>'recipient_name',1)||'…' else o.delivery_snapshot->>'recipient_name' end as customer
    from public.orders o left join public.order_operations op on op.order_id=o.id join auth.users u on u.id=o.user_id
    where o.payment_mode=active_payment_mode and (o.payment_state<>'expired' or not exists(select 1 from private.development_archived_orders a where a.order_id=o.id)) and (query_text='' or o.reference ilike '%'||query_text||'%' or o.delivery_snapshot->>'recipient_name' ilike '%'||query_text||'%' or u.email ilike '%'||query_text||'%')
      and (payment_filter='' or o.payment_state=payment_filter or payment_filter='attention' and (o.payment_state='payment_received_review' or o.provider_state='uncertain' and o.payment_state in('pending','authorized')))
      and (fulfillment_filter='' or coalesce(op.state,'unfulfilled')=fulfillment_filter
        or fulfillment_filter='needs_fulfillment' and o.payment_state='paid' and coalesce(op.state,'unfulfilled') in('unfulfilled','processing','packed') and coalesce(op.cancellation_state,'none')<>'accepted'
        or fulfillment_filter='refund_review' and exists(select 1 from public.refund_intents where order_id=o.id and state in('uncertain','review'))
        or fulfillment_filter='resolution' and exists(select 1 from public.order_resolution_requests where order_id=o.id and state='requested'))
      and (event_filter='' or event_filter in('captures','net') and o.paid_at>=period_start and o.paid_at<period_end
        or event_filter in('refunds','net') and exists(select 1 from public.refund_intents where order_id=o.id and state='processed' and processed_at>=period_start and processed_at<period_end))
  ), page as(select * from filtered order by created_at desc,id limit 20 offset (page_no-1)*20)
  select jsonb_build_object('total',(select count(*) from filtered),'page',page_no,'items',coalesce(jsonb_agg(jsonb_build_object('id',id,'reference',reference,'paymentMode',payment_mode,'customer',customer,'paymentState',payment_state,'fulfillmentState',operational_state,'cancellationState',cancellation,'totalPaise',total_paise,'createdAt',created_at) order by created_at desc,id),'[]')) into result from page;
  return result;
end; $$;
create or replace function public.admin_order_detail(order_ref uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r text;o public.orders%rowtype;op public.order_operations%rowtype;delivery jsonb;email text;
begin
  r:=private.require_admin(array['owner','manager','support']);
  select * into o from public.orders where id=order_ref;if not found then return null;end if;
  select * into op from public.order_operations where order_id=o.id;
  select u.email into email from auth.users u where u.id=o.user_id;
  delivery:=o.delivery_snapshot;
  if r='support' then
    delivery:=jsonb_build_object('recipient_name',delivery->>'recipient_name','city',delivery->>'city','region',delivery->>'region','postal_code',delivery->>'postal_code','phone','••••••'||right(delivery->>'phone',4));
    email:=left(email,1)||'•••@'||split_part(email,'@',2);
  end if;
  return jsonb_build_object('id',o.id,'reference',o.reference,'paymentMode',o.payment_mode,'paymentState',o.payment_state,'providerState',o.provider_state,'totalPaise',o.total_paise,
    'subtotalPaise',o.subtotal_paise,'shippingPaise',o.shipping_paise,'taxPaise',o.tax_paise,'taxMode',o.tax_mode,'createdAt',o.created_at,'paidAt',o.paid_at,'expiresAt',o.expires_at,
    'held',o.fulfillment_state='on_hold' or o.payment_state='payment_received_review','version',coalesce(op.row_version,0),'fulfillmentState',coalesce(op.state,'unfulfilled'),'cancellationState',coalesce(op.cancellation_state,'none'),
    'delivery',delivery,'email',email,'providerPaymentId',case when r='owner' then o.provider_payment_id else null end,
    'shipment',case when op.shipped_at is not null then jsonb_build_object('carrier',op.carrier,'reference',op.tracking_reference,'url',op.tracking_url,'shippedAt',op.shipped_at,'deliveredAt',op.delivered_at) else null end,
    'items',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'variantId',i.variant_id,'name',i.product_name,'variantName',i.variant_name,'sku',i.sku,'image',i.image,'personalization',i.personalization,'quantity',i.quantity,'unitPaise',i.unit_paise,'totalPaise',i.total_paise) order by i.id) from public.order_items i where i.order_id=o.id),'[]'),
    'notes',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'actorId',n.actor_id,'note',n.note,'createdAt',n.created_at) order by n.created_at,n.id) from (select * from public.order_internal_notes where order_id=o.id order by created_at desc,id limit 100) n),'[]'),
    'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'previousState',e.previous_state,'state',e.next_state,'createdAt',e.created_at) order by e.created_at,e.id) from (select * from public.order_operation_events where order_id=o.id order by created_at desc,id limit 100) e),'[]'),
    'refunds',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'amountPaise',f.amount_paise,'state',f.state,'reason',case when r='owner' then f.reason else null end,'createdAt',f.created_at,'processedAt',f.processed_at) order by f.created_at,f.id) from public.refund_intents f where f.order_id=o.id),'[]'),
    'requests',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'kind',q.kind,'reason',q.reason,'state',q.state,'version',q.row_version,'disposition',q.disposition,'decisionReason',q.decision_reason,'createdAt',q.created_at) order by q.created_at,q.id) from public.order_resolution_requests q where q.order_id=o.id),'[]'));
end; $$;
create or replace function public.admin_overview(period_start timestamptz,period_end timestamptz) returns jsonb language sql stable security definer set search_path='' as $$
 select public.admin_overview_for_mode('test',period_start,period_end);
$$;
create or replace function public.admin_orders(page_no integer default 1,query_text text default '',payment_filter text default '',fulfillment_filter text default '',event_filter text default '',period_start timestamptz default null,period_end timestamptz default null) returns jsonb language sql stable security definer set search_path='' as $$
 select public.admin_orders_for_mode('test',page_no,query_text,payment_filter,fulfillment_filter,event_filter,period_start,period_end);
$$;
revoke all on function public.admin_overview_for_mode(text,timestamptz,timestamptz),public.admin_orders_for_mode(text,integer,text,text,text,text,timestamptz,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.admin_overview_for_mode(text,timestamptz,timestamptz),public.admin_orders_for_mode(text,integer,text,text,text,text,timestamptz,timestamptz) to authenticated;
