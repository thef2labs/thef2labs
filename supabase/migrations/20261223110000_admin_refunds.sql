create function public.admin_request_refund(request_id uuid,order_ref uuid,amount integer,reason text,confirmed boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o public.orders%rowtype;committed bigint;input jsonb;previous jsonb;result jsonb;
begin
  perform private.require_admin(array['owner'],true);
  input:=jsonb_build_object('order',order_ref,'amount',amount,'reason',reason,'confirmed',confirmed);
  previous:=private.admin_replay(request_id,'refund.request',input);if previous is not null then return previous;end if;
  select * into o from public.orders where id=order_ref for update;
  if not found then raise exception 'Order not found' using errcode='P0002';end if;
  if o.payment_mode<>'test' or o.payment_state not in('paid','payment_received_review') or o.provider_payment_id is null or o.paid_at is null
    or confirmed is distinct from true or amount is null or amount<1 or coalesce(length(btrim(reason)),0) not between 3 and 500 then raise exception 'A captured test payment, confirmation, amount and refund reason are required' using errcode='23514';end if;
  select coalesce(sum(amount_paise),0) into committed from public.refund_intents where order_id=o.id and state<>'failed';
  if committed+amount>o.total_paise then raise exception 'Refund exceeds the uncommitted captured balance' using errcode='23514';end if;
  insert into public.refund_intents(id,order_id,actor_id,amount_paise,reason,receipt) values(request_id,o.id,auth.uid(),amount,btrim(reason),'f2r_'||replace(request_id::text,'-',''));
  perform private.admin_audit('refund.requested',o.id,request_id,jsonb_build_object('amountPaise',amount,'intentId',request_id));
  result:=jsonb_build_object('id',request_id,'state','requested');return private.admin_finish(request_id,'refund.request',input,result);
end; $$;
create function public.claim_refund_intent(refund_ref uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.refund_intents%rowtype;o public.orders%rowtype;
begin
  -- Monetary creation is claimed once. Ambiguous requests are read/reconciled,
  -- never replaced by another POST, even though the provider supports an idempotency header.
  update public.refund_intents set state='dispatching',last_checked_at=now() where id=refund_ref and state='requested' returning * into r;
  if not found then return null;end if;
  select * into o from public.orders where id=r.order_id;
  return to_jsonb(r)||jsonb_build_object('paymentId',o.provider_payment_id,'currency',o.currency,'paymentMode',o.payment_mode);
end; $$;
create function public.mark_refund_uncertain(refund_ref uuid) returns void language sql security definer set search_path='' as $$
  update public.refund_intents set state='uncertain' where id=refund_ref and state='dispatching';
$$;
create function public.record_verified_refund(refund_ref uuid,provider_id text,payment_id text,amount integer,currency text,receipt text,status text) returns text
language plpgsql security definer set search_path='' as $$
declare r public.refund_intents%rowtype;o public.orders%rowtype;event_ref text;next_state text;
begin
  select * into r from public.refund_intents where id=refund_ref for update;
  if not found then raise exception 'Refund intent not found' using errcode='P0002';end if;
  select * into o from public.orders where id=r.order_id for update;
  if coalesce(provider_id,'') !~ '^rfnd_[A-Za-z0-9]+$' or payment_id is distinct from o.provider_payment_id or amount is distinct from r.amount_paise
    or currency is distinct from o.currency or receipt is distinct from r.receipt or coalesce(status,'') not in('pending','processed','failed')
    or r.provider_refund_id is not null and r.provider_refund_id<>provider_id then raise exception 'Refund evidence does not match the intent' using errcode='23514';end if;
  event_ref:=provider_id||':'||status;
  insert into public.refund_events(event_key,refund_id,state) values(event_ref,r.id,status) on conflict do nothing;
  if r.state='processed' then return r.state;end if;
  -- A reordered pending notification cannot resurrect a failed operation or
  -- release a refund commitment without a verified terminal observation.
  if r.state='failed' and status='pending' then return r.state;end if;
  next_state:=status;
  update public.refund_intents set provider_refund_id=provider_id,state=next_state,processed_at=case when status='processed' then now() else processed_at end,last_checked_at=now() where id=r.id;
  if status='processed' then
    insert into public.transactional_outbox(event_key,order_id,kind,snapshot) values('refund:'||r.id::text||':processed',o.id,'refunded',jsonb_build_object('reference',o.reference,'amountPaise',r.amount_paise)) on conflict(event_key) do nothing;
  end if;
  insert into public.staff_audit_events(actor_user_id,action,target_id,correlation_id,details) values(null,'refund.'||status,o.id,r.id,jsonb_build_object('amountPaise',r.amount_paise,'intentId',r.id));
  return next_state;
end; $$;
create function public.claim_refund_reconciliation(batch_size integer default 5) returns jsonb language sql security definer set search_path='' as $$
  with selected as(select id from public.refund_intents where state in('requested','dispatching','pending','uncertain','review')
    and (last_checked_at is null or last_checked_at<now()-interval '1 minute') order by last_checked_at nulls first,created_at,id for update skip locked limit greatest(1,least(batch_size,10))),
  claimed as(update public.refund_intents r set last_checked_at=now() from selected s where r.id=s.id returning r.*)
  select coalesce(jsonb_agg(to_jsonb(claimed)),'[]') from claimed;
$$;
create function public.customer_refund_status(order_ref uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'amountPaise',r.amount_paise,'state',r.state,'processedAt',r.processed_at,'createdAt',r.created_at) order by r.created_at,r.id),'[]')
    from public.refund_intents r join public.orders o on o.id=r.order_id where o.id=order_ref and o.user_id=auth.uid();
$$;
revoke all on function public.admin_request_refund(uuid,uuid,integer,text,boolean),public.customer_refund_status(uuid) from public,anon,authenticated;
grant execute on function public.admin_request_refund(uuid,uuid,integer,text,boolean),public.customer_refund_status(uuid) to authenticated;
revoke all on function public.claim_refund_intent(uuid),public.mark_refund_uncertain(uuid),public.record_verified_refund(uuid,text,text,integer,text,text,text),public.claim_refund_reconciliation(integer) from public,anon,authenticated;
grant execute on function public.claim_refund_intent(uuid),public.mark_refund_uncertain(uuid),public.record_verified_refund(uuid,text,text,integer,text,text,text),public.claim_refund_reconciliation(integer) to service_role;
