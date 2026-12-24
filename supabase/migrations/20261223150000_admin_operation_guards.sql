-- Forward corrections: cumulative returns and exact operational drill-downs.
create or replace function public.admin_adjust_inventory(request_id uuid,variant_ref uuid,expected_version bigint,delta integer,reason text,adjustment_kind text,threshold integer default null,return_ref uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.product_variants%rowtype; previous jsonb; input jsonb; result jsonb; r public.order_resolution_requests%rowtype; bought integer;
begin
  perform private.require_admin(array['owner','manager']);
  input:=jsonb_build_object('variant',variant_ref,'version',expected_version,'delta',delta,'reason',reason,'kind',adjustment_kind,'threshold',threshold,'return',return_ref);
  previous:=private.admin_replay(request_id,'inventory.adjust',input); if previous is not null then return previous; end if;
  if delta is null or delta=0 or abs(delta::bigint)>1000000 or length(btrim(reason)) not between 3 and 500 or reason is null
    or adjustment_kind is null or adjustment_kind not in('correction','received','damaged','return_restock') or adjustment_kind='received' and delta<=0 or adjustment_kind='damaged' and delta>=0
    or threshold is not null and threshold not between 0 and 1000000 then raise exception 'Check the stock adjustment and reason' using errcode='23514'; end if;
  perform pg_advisory_xact_lock(2622122501);
  select * into v from public.product_variants where id=variant_ref for update;
  if not found or v.row_version is distinct from expected_version then raise exception 'Record changed; reload before saving' using errcode='40001'; end if;
  if v.stock_quantity::bigint+delta<v.reserved_quantity or v.stock_quantity::bigint+delta>1000000 then raise exception 'This adjustment would consume reserved stock or exceed limits' using errcode='23514'; end if;
  if adjustment_kind='return_restock' then
    select * into r from public.order_resolution_requests where id=return_ref for update;
    select coalesce(sum(quantity),0)-(select coalesce(sum(a.delta),0) from public.inventory_adjustments a join public.order_resolution_requests q on q.id=a.linked_return where q.order_id=r.order_id and a.variant_id=variant_ref) into bought from public.order_items where order_id=r.order_id and variant_id=variant_ref;
    if r.id is null or r.state<>'inspected' or r.kind<>'return' or r.disposition<>'restock' or delta<=0 or delta>bought then raise exception 'An inspected, approved restock disposition is required' using errcode='23514'; end if;
  elsif return_ref is not null then raise exception 'Use a return disposition for linked restocks' using errcode='23514'; end if;
  update public.product_variants set stock_quantity=stock_quantity+delta,low_stock_threshold=coalesce(threshold,low_stock_threshold) where id=v.id returning * into v;
  insert into public.inventory_adjustments values(request_id,v.id,auth.uid(),delta,btrim(reason),adjustment_kind,return_ref,v.stock_quantity,v.reserved_quantity,now());
  perform private.admin_audit('inventory.adjusted',v.id,request_id,jsonb_build_object('delta',delta,'kind',adjustment_kind,'balance',v.stock_quantity));
  result:=jsonb_build_object('version',v.row_version,'onHand',v.stock_quantity,'reserved',v.reserved_quantity);
  return private.admin_finish(request_id,'inventory.adjust',input,result);
end; $$;

create or replace function public.admin_orders(page_no integer default 1,query_text text default '',payment_filter text default '',fulfillment_filter text default '',event_filter text default '',period_start timestamptz default null,period_end timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r text;result jsonb;
begin
  r:=private.require_admin(array['owner','manager','support']);
  if page_no not between 1 and 10000 or length(query_text)>160 or payment_filter not in('','pending','authorized','paid','failed','expired','payment_received_review','attention')
    or fulfillment_filter not in('','unfulfilled','processing','packed','shipped','delivered','cancelled','needs_fulfillment','resolution','refund_review') or event_filter not in('','captures','refunds','net')
    or event_filter<>'' and (period_start is null or period_end is null or period_end<=period_start or period_end-period_start>interval '367 days') then raise exception 'Check order filters' using errcode='23514';end if;
  if r='support' and (event_filter<>'' or fulfillment_filter='refund_review') then raise exception 'Financial reporting permission required' using errcode='42501';end if;
  with filtered as(
    select o.*,coalesce(op.state,'unfulfilled') as operational_state,coalesce(op.cancellation_state,'none') as cancellation,
      case when r='support' then left(o.delivery_snapshot->>'recipient_name',1)||'…' else o.delivery_snapshot->>'recipient_name' end as customer
    from public.orders o left join public.order_operations op on op.order_id=o.id join auth.users u on u.id=o.user_id
    where (query_text='' or o.reference ilike '%'||query_text||'%' or o.delivery_snapshot->>'recipient_name' ilike '%'||query_text||'%' or u.email ilike '%'||query_text||'%')
      and (payment_filter='' or o.payment_state=payment_filter or payment_filter='attention' and (o.payment_state='payment_received_review' or o.provider_state='uncertain' and o.payment_state in('pending','authorized')))
      and (fulfillment_filter='' or coalesce(op.state,'unfulfilled')=fulfillment_filter
        or fulfillment_filter='needs_fulfillment' and o.payment_state='paid' and coalesce(op.state,'unfulfilled') in('unfulfilled','processing','packed') and coalesce(op.cancellation_state,'none')<>'accepted'
        or fulfillment_filter='refund_review' and exists(select 1 from public.refund_intents where order_id=o.id and state in('uncertain','review'))
        or fulfillment_filter='resolution' and exists(select 1 from public.order_resolution_requests where order_id=o.id and state='requested'))
      and (event_filter='' or event_filter in('captures','net') and o.paid_at>=period_start and o.paid_at<period_end
        or event_filter in('refunds','net') and exists(select 1 from public.refund_intents where order_id=o.id and state='processed' and processed_at>=period_start and processed_at<period_end))
  ), page as(select * from filtered order by created_at desc,id limit 20 offset (page_no-1)*20)
  select jsonb_build_object('total',(select count(*) from filtered),'page',page_no,'items',coalesce(jsonb_agg(jsonb_build_object('id',id,'reference',reference,'customer',customer,'paymentState',payment_state,'fulfillmentState',operational_state,'cancellationState',cancellation,'totalPaise',total_paise,'createdAt',created_at) order by created_at desc,id),'[]')) into result from page;
  return result;
end; $$;


create or replace function public.create_customer_resolution(customer_ref uuid,request_id uuid,order_ref uuid,kind text,reason text,policy jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare o public.orders%rowtype;op public.order_operations%rowtype;previous public.order_resolution_requests%rowtype;hours integer;
begin
  if kind is null or kind not in('cancellation','return') or coalesce(length(btrim(reason)),0) not between 3 and 1000
    or coalesce(policy->>'revision','')='' or coalesce(policy->>'kind','') not in('development-test','approved') or coalesce(policy->>'windowHours','') !~ '^[1-9][0-9]{0,3}$' then raise exception 'Resolution rules are unavailable' using errcode='23514';end if;
  perform pg_advisory_xact_lock(2622122501);
  select * into o from public.orders where id=order_ref and user_id=customer_ref for update;
  if not found then raise exception 'Order not found' using errcode='P0002';end if;
  select * into previous from public.order_resolution_requests where id=request_id;
  if found then
    if previous.order_id<>o.id or previous.user_id<>customer_ref or previous.kind<>kind or previous.reason<>btrim(reason) then raise exception 'Request reference conflicts' using errcode='40001';end if;return previous.id;
  end if;
  if (select count(*) from public.order_resolution_requests where user_id=customer_ref and created_at>now()-interval '24 hours')>=10 then raise exception 'Too many requests; contact support for assistance' using errcode='23514';end if;
  hours:=(policy->>'windowHours')::integer;
  insert into public.order_operations(order_id,row_version) values(o.id,0) on conflict do nothing;
  select * into op from public.order_operations where order_id=o.id for update;
  if o.payment_state<>'paid' or o.fulfillment_state='on_hold' or op.cancellation_state='accepted' then raise exception 'This order needs a staff review' using errcode='23514';end if;
  if kind='cancellation' and (op.state in('shipped','delivered','cancelled') or now()>o.created_at+make_interval(hours=>hours))
    or kind='return' and (op.state<>'delivered' or now()>op.delivered_at+make_interval(hours=>hours)) then raise exception 'This request is outside the configured eligibility window' using errcode='23514';end if;
  insert into public.order_resolution_requests(id,order_id,user_id,kind,reason,policy_snapshot) values(request_id,o.id,customer_ref,kind,btrim(reason),policy);
  if kind='cancellation' then update public.order_operations set cancellation_state='requested',row_version=row_version+1,updated_at=now() where order_id=o.id;end if;
  insert into public.order_operation_events(order_id,actor_id,kind,next_state,request_id) values(o.id,customer_ref,'customer.'||kind||'_requested','requested',request_id);
  return request_id;
end; $$;
