create function public.admin_overview(period_start timestamptz,period_end timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text;metrics jsonb;captured bigint;refunded bigint;
begin
  r:=private.require_admin(array['owner','manager','support']);
  if period_start is null or period_end is null or period_end<=period_start or period_end-period_start>interval '367 days' then raise exception 'Choose a valid date range of at most one year' using errcode='23514';end if;
  if r<>'support' then
    select coalesce(sum(total_paise),0) into captured from public.orders where paid_at>=period_start and paid_at<period_end;
    select coalesce(sum(amount_paise),0) into refunded from public.refund_intents where state='processed' and processed_at>=period_start and processed_at<period_end;
    metrics:=jsonb_build_object('paidOrders',(select count(*) from public.orders where paid_at>=period_start and paid_at<period_end),'capturedPaise',captured,'refundedPaise',refunded,'netPaise',captured-refunded);
  end if;
  return jsonb_build_object('metrics',metrics,'refreshedAt',now(),
    'unfulfilled',(select count(*) from public.orders o left join public.order_operations op on op.order_id=o.id where o.payment_state='paid' and coalesce(op.state,'unfulfilled') in('unfulfilled','processing','packed') and coalesce(op.cancellation_state,'none')<>'accepted'),
    'newInquiries',(select count(*) from public.inquiries where status='new'),
    'lowStock',case when r<>'support' then (select count(*) from public.product_variants v join public.products p on p.id=v.product_id where v.is_active and p.is_active and v.stock_quantity-v.reserved_quantity<=v.low_stock_threshold) else null end,
    'paymentReview',(select count(*) from public.orders where payment_state='payment_received_review' or provider_state='uncertain' and payment_state in('pending','authorized')),
    'refundReview',case when r<>'support' then (select count(*) from public.refund_intents where state in('uncertain','review')) else null end,
    'resolutionRequests',(select count(*) from public.order_resolution_requests where state='requested'),
    'queuedNotifications',case when r<>'support' then (select count(*) from public.transactional_outbox where state in('queued','failed','uncertain')) else null end);
end; $$;

create function public.admin_orders(page_no integer default 1,query_text text default '',payment_filter text default '',fulfillment_filter text default '',event_filter text default '',period_start timestamptz default null,period_end timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r text;result jsonb;
begin
  r:=private.require_admin(array['owner','manager','support']);
  if page_no not between 1 and 10000 or length(query_text)>160 or payment_filter not in('','pending','authorized','paid','failed','expired','payment_received_review')
    or fulfillment_filter not in('','unfulfilled','processing','packed','shipped','delivered','cancelled','needs_fulfillment','resolution') or event_filter not in('','captures','refunds')
    or event_filter<>'' and (period_start is null or period_end is null or period_end<=period_start or period_end-period_start>interval '367 days') then raise exception 'Check order filters' using errcode='23514';end if;
  if r='support' and event_filter<>'' then raise exception 'Financial reporting permission required' using errcode='42501';end if;
  with filtered as(
    select o.*,coalesce(op.state,'unfulfilled') as operational_state,coalesce(op.cancellation_state,'none') as cancellation,
      case when r='support' then left(o.delivery_snapshot->>'recipient_name',1)||'…' else o.delivery_snapshot->>'recipient_name' end as customer
    from public.orders o left join public.order_operations op on op.order_id=o.id join auth.users u on u.id=o.user_id
    where (query_text='' or o.reference ilike '%'||query_text||'%' or o.delivery_snapshot->>'recipient_name' ilike '%'||query_text||'%' or u.email ilike '%'||query_text||'%')
      and (payment_filter='' or o.payment_state=payment_filter)
      and (fulfillment_filter='' or coalesce(op.state,'unfulfilled')=fulfillment_filter
        or fulfillment_filter='needs_fulfillment' and o.payment_state='paid' and coalesce(op.state,'unfulfilled') in('unfulfilled','processing','packed') and coalesce(op.cancellation_state,'none')<>'accepted'
        or fulfillment_filter='resolution' and exists(select 1 from public.order_resolution_requests where order_id=o.id and state='requested'))
      and (event_filter='' or event_filter='captures' and o.paid_at>=period_start and o.paid_at<period_end
        or event_filter='refunds' and exists(select 1 from public.refund_intents where order_id=o.id and state='processed' and processed_at>=period_start and processed_at<period_end))
  ), page as(select * from filtered order by created_at desc,id limit 20 offset (page_no-1)*20)
  select jsonb_build_object('total',(select count(*) from filtered),'page',page_no,'items',coalesce(jsonb_agg(jsonb_build_object('id',id,'reference',reference,'customer',customer,'paymentState',payment_state,'fulfillmentState',operational_state,'cancellationState',cancellation,'totalPaise',total_paise,'createdAt',created_at) order by created_at desc,id),'[]')) into result from page;
  return result;
end; $$;

create function public.admin_order_detail(order_ref uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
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
  return jsonb_build_object('id',o.id,'reference',o.reference,'paymentState',o.payment_state,'providerState',o.provider_state,'totalPaise',o.total_paise,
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
revoke all on function public.admin_overview(timestamptz,timestamptz),public.admin_orders(integer,text,text,text,text,timestamptz,timestamptz),public.admin_order_detail(uuid) from public,anon,authenticated;
grant execute on function public.admin_overview(timestamptz,timestamptz),public.admin_orders(integer,text,text,text,text,timestamptz,timestamptz),public.admin_order_detail(uuid) to authenticated;

-- Safe owner projection: staff notes, actor identities and decision text remain private.
revoke select on public.order_resolution_requests from authenticated;
grant select(id,order_id,user_id,kind,reason,policy_snapshot,state,created_at,updated_at) on public.order_resolution_requests to authenticated;
