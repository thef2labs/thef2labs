create function public.admin_order_action(request_id uuid,order_ref uuid,expected_version bigint,action text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor_role text;o public.orders%rowtype;op public.order_operations%rowtype;r public.order_resolution_requests%rowtype;
  input jsonb;previous jsonb;result jsonb;target text;previous_state text;reason text;disposition text;
begin
  actor_role:=private.require_admin(array['owner','manager','support']);
  if action<>'note' and actor_role='support' then raise exception 'Order management permission required' using errcode='42501';end if;
  input:=jsonb_build_object('order',order_ref,'version',expected_version,'action',action,'values',payload);
  previous:=private.admin_replay(request_id,'order.action',input);if previous is not null then return previous;end if;
  perform pg_advisory_xact_lock(2622122501);
  select * into o from public.orders where id=order_ref for update;
  if not found then raise exception 'Order not found' using errcode='P0002';end if;
  insert into public.order_operations(order_id,row_version) values(o.id,0) on conflict do nothing;
  select * into op from public.order_operations where order_id=o.id for update;
  if op.row_version is distinct from expected_version then raise exception 'Record changed; reload before saving' using errcode='40001';end if;
  previous_state:=op.state;
  if action='note' then
    reason:=btrim(payload->>'note');
    if reason is null or length(reason) not between 3 and 2000 then raise exception 'Enter a note between 3 and 2000 characters' using errcode='23514';end if;
    insert into public.order_internal_notes(id,order_id,actor_id,note) values(request_id,o.id,auth.uid(),reason);
  elsif action='fulfill' then
    target:=payload->>'state';
    if o.payment_state<>'paid' or o.fulfillment_state='on_hold' or op.cancellation_state in('requested','accepted')
      or exists(select 1 from public.refund_intents where order_id=o.id and state not in('failed','processed'))
      or coalesce((select sum(amount_paise) from public.refund_intents where order_id=o.id and state='processed'),0)>=o.total_paise then raise exception 'Payment, cancellation or refund review blocks fulfillment' using errcode='23514';end if;
    if target is null or not ((op.state='unfulfilled' and target='processing') or (op.state='processing' and target='packed') or (op.state='packed' and target='shipped') or (op.state='shipped' and target='delivered')) then raise exception 'Invalid fulfillment transition' using errcode='23514';end if;
    if target='shipped' then
      if coalesce(length(btrim(payload->>'carrier')),0) not between 2 and 80 or coalesce(length(btrim(payload->>'trackingReference')),0) not between 2 and 120
        or coalesce(length(payload->>'trackingUrl'),0)>400 or coalesce(payload->>'trackingUrl','')<>'' and (payload->>'trackingUrl') !~ '^https://[^[:space:]@]+$' then raise exception 'Enter a carrier, tracking reference and safe HTTPS tracking URL' using errcode='23514';end if;
      op.carrier:=btrim(payload->>'carrier');op.tracking_reference:=btrim(payload->>'trackingReference');op.tracking_url:=nullif(payload->>'trackingUrl','');op.shipped_at:=now();
      insert into public.transactional_outbox(event_key,order_id,kind,snapshot) values('order:'||o.id::text||':shipped',o.id,'shipped',jsonb_build_object('reference',o.reference,'carrier',op.carrier,'trackingReference',op.tracking_reference,'trackingUrl',op.tracking_url)) on conflict(event_key) do nothing;
    elsif target='delivered' then op.delivered_at:=now();end if;
    op.state:=target;
  elsif action='cancel' then
    reason:=btrim(payload->>'reason');
    if op.state in('shipped','delivered','cancelled') or coalesce(length(reason),0) not between 3 and 500 then raise exception 'Only an unshipped order can be cancelled with a reason' using errcode='23514';end if;
    perform public.cancel_checkout(o.user_id,o.id);
    op.cancellation_state:='accepted';op.state:='cancelled';
    insert into public.order_resolution_requests(id,order_id,user_id,kind,reason,policy_snapshot,state,decision_reason,actor_id)
      values(request_id,o.id,o.user_id,'cancellation',reason,'{"source":"staff_review"}','approved',reason,auth.uid())
      on conflict(order_id,kind) where state not in('rejected','closed') do update set state='approved',decision_reason=excluded.decision_reason,actor_id=excluded.actor_id,row_version=public.order_resolution_requests.row_version+1,updated_at=now();
  elsif action='resolution' then
    select * into r from public.order_resolution_requests where id=(payload->>'resolutionId')::uuid and order_id=o.id for update;
    if not found or r.row_version is distinct from (payload->>'resolutionVersion')::bigint then raise exception 'Record changed; reload before saving' using errcode='40001';end if;
    target:=payload->>'state';reason:=btrim(payload->>'reason');disposition:=payload->>'disposition';
    if coalesce(length(reason),0) not between 3 and 500 or target is null or not (
      r.state='requested' and target in('approved','rejected') or r.kind='return' and r.state='approved' and target='received'
      or r.kind='return' and r.state='received' and target='inspected' or r.state='inspected' and target='closed') then raise exception 'Invalid request transition or missing decision reason' using errcode='23514';end if;
    if r.kind='cancellation' then
      if op.state in('shipped','delivered') then raise exception 'This order has already shipped' using errcode='23514';end if;
      op.cancellation_state:=case when target='approved' then 'accepted' else 'rejected' end;
      if target='approved' then op.state:='cancelled';perform public.cancel_checkout(o.user_id,o.id);end if;
    end if;
    if target='inspected' then
      if disposition is null or disposition not in('restock','discard','keep') or disposition='restock' and exists(select 1 from public.order_items where order_id=o.id and personalization<>'') and (payload->>'personalizedReviewed') is distinct from 'true' then raise exception 'Record an inspected disposition and review personalized items before restocking' using errcode='23514';end if;
    else disposition:=r.disposition;end if;
    update public.order_resolution_requests set state=target,decision_reason=reason,disposition=admin_order_action.disposition,actor_id=auth.uid(),row_version=row_version+1,updated_at=now() where id=r.id;
  else raise exception 'Unknown order operation' using errcode='23514';end if;
  if op.cancellation_state='accepted' then
    insert into public.transactional_outbox(event_key,order_id,kind,snapshot) values('order:'||o.id::text||':cancelled',o.id,'cancelled',jsonb_build_object('reference',o.reference,'refundRequired',o.payment_state in('paid','payment_received_review'))) on conflict(event_key) do nothing;
  end if;
  update public.order_operations set state=op.state,cancellation_state=op.cancellation_state,carrier=op.carrier,tracking_reference=op.tracking_reference,tracking_url=op.tracking_url,
    shipped_at=op.shipped_at,delivered_at=op.delivered_at,row_version=row_version+1,updated_at=now() where order_id=o.id returning * into op;
  insert into public.order_operation_events(order_id,actor_id,kind,previous_state,next_state,request_id) values(o.id,auth.uid(),action,previous_state,op.state,request_id);
  perform private.admin_audit('order.'||action,o.id,request_id,jsonb_build_object('previous',previous_state,'next',op.state));
  result:=jsonb_build_object('version',op.row_version,'state',op.state,'cancellation',op.cancellation_state);
  return private.admin_finish(request_id,'order.action',input,result);
end; $$;

-- Server-only variant carries the verified customer; service-role is never sent to a client.
create function public.create_customer_resolution(customer_ref uuid,request_id uuid,order_ref uuid,kind text,reason text,policy jsonb) returns uuid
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
revoke all on function public.create_customer_resolution(uuid,uuid,uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.create_customer_resolution(uuid,uuid,uuid,text,text,jsonb) to service_role;
revoke all on function public.admin_order_action(uuid,uuid,bigint,text,jsonb) from public,anon,authenticated;
grant execute on function public.admin_order_action(uuid,uuid,bigint,text,jsonb) to authenticated;
