create function public.claim_checkout_provider_order(order_ref uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
  update public.orders set provider_state='creating' where id=order_ref and provider_state='new' and payment_state='pending' and expires_at>now();
  return found;
end; $$;
create function public.attach_checkout_provider_order(order_ref uuid, provider_id text, provider_amount integer, provider_currency text, provider_receipt text)
returns void language plpgsql security definer set search_path='' as $$
declare o public.orders%rowtype;
begin
  select * into o from public.orders where id=order_ref for update;
  if not found or provider_id is null or provider_id !~ '^order_[A-Za-z0-9]+$' or o.total_paise<>provider_amount or provider_amount is null or provider_currency is distinct from o.currency or provider_receipt is distinct from o.receipt then
    raise exception 'Provider order does not match checkout' using errcode='23514';
  end if;
  if o.provider_order_id is not null and o.provider_order_id<>provider_id then raise exception 'A different provider order is already attached' using errcode='23514'; end if;
  update public.orders set provider_order_id=provider_id,provider_state='ready' where id=o.id;
end; $$;
create function public.mark_checkout_provider_uncertain(order_ref uuid) returns void language sql security definer set search_path='' as $$
  update public.orders set provider_state='uncertain' where id=order_ref and provider_state='creating' and provider_order_id is null;
$$;

create function public.record_verified_checkout_payment(order_ref uuid, payment_id text, provider_order_ref text, amount_paise integer, payment_currency text, provider_status text, is_captured boolean, order_is_paid boolean, event_ref text)
returns text language plpgsql security definer set search_path='' as $$
declare o public.orders%rowtype; r record; v public.product_variants%rowtype; shortage boolean:=false; inserted integer;
begin
  perform pg_advisory_xact_lock(2622122501);
  perform public.expire_checkout_reservations();
  select * into o from public.orders where id=order_ref for update;
  if not found or o.provider_order_id is distinct from provider_order_ref or payment_id is null or payment_id !~ '^pay_[A-Za-z0-9]+$'
     or amount_paise is distinct from o.total_paise or payment_currency is distinct from o.currency
     or coalesce(provider_status,'') not in('created','authorized','captured','failed','refunded') or event_ref is null or length(event_ref)>180 then
    raise exception 'Payment evidence does not match checkout' using errcode='23514';
  end if;
  if exists(select 1 from public.payment_events e where e.event_key=event_ref and (e.order_id<>o.id or e.payment_id<>record_verified_checkout_payment.payment_id)) then
    raise exception 'Payment event reference conflicts' using errcode='23514';
  end if;
  insert into public.payment_events(event_key,order_id,payment_id,observed_state) values(event_ref,o.id,payment_id,provider_status) on conflict do nothing;
  get diagnostics inserted=row_count;
  if inserted=0 then return o.payment_state; end if;
  if o.payment_state='payment_received_review' then return o.payment_state; end if;
  if o.payment_state='paid' then
    if provider_status='captured' and is_captured and o.provider_payment_id<>payment_id then
      update public.orders set payment_state='payment_received_review',fulfillment_state='on_hold' where id=o.id;
      return 'payment_received_review';
    end if;
    return 'paid';
  end if;
  if provider_status='captured' and is_captured is true and order_is_paid is true then
    if o.closure_reason='customer_cancelled' then shortage:=true; end if;
    for r in select * from public.inventory_reservations where order_id=o.id order by variant_id for update loop
      select * into v from public.product_variants where id=r.variant_id for update;
      if r.state='released' and v.stock_quantity-v.reserved_quantity<r.quantity then shortage:=true; end if;
    end loop;
    if not exists(select 1 from public.inventory_reservations where order_id=o.id) then raise exception 'Reservation evidence is missing' using errcode='23514'; end if;
    if shortage then
      perform private.release_checkout(o.id);
      update public.orders set payment_state='payment_received_review',fulfillment_state='on_hold',provider_payment_id=payment_id,paid_at=now() where id=o.id;
      return 'payment_received_review';
    end if;
    for r in select * from public.inventory_reservations where order_id=o.id order by variant_id loop
      if r.state='reserved' then
        update public.product_variants set stock_quantity=stock_quantity-r.quantity,reserved_quantity=reserved_quantity-r.quantity where id=r.variant_id returning * into v;
      elsif r.state='released' then
        update public.product_variants set stock_quantity=stock_quantity-r.quantity where id=r.variant_id returning * into v;
      else continue;
      end if;
      update public.inventory_reservations set state='consumed' where order_id=o.id and variant_id=r.variant_id;
      insert into public.inventory_stock_events(order_id,variant_id,kind,quantity,on_hand_after,reserved_after)
        values(o.id,r.variant_id,case when r.state='reserved' then 'consumed' else 'late_consumed' end,r.quantity,v.stock_quantity,v.reserved_quantity) on conflict do nothing;
    end loop;
    update public.orders set payment_state='paid',provider_payment_id=payment_id,paid_at=now() where id=o.id;
    return 'paid';
  end if;
  if provider_status='authorized' and o.payment_state='pending' then
    update public.orders set payment_state='authorized' where id=o.id;
    return 'authorized';
  end if;
  -- Failed attempts and old notifications never undo captured evidence or
  -- invalidate another in-flight attempt on the same provider order.
  return o.payment_state;
end; $$;

create function public.enqueue_checkout_webhook(event_ref text, payload_hash text, event_kind text, provider_order_ref text, provider_payment_ref text)
returns text language plpgsql security definer set search_path='' as $$
declare previous_hash text;
begin
  if event_ref is null or length(event_ref) not between 1 and 150 or coalesce(payload_hash,'') !~ '^[0-9a-f]{64}$'
    or coalesce(event_kind,'') not in('payment.authorized','payment.captured','payment.failed','order.paid')
    or coalesce(provider_order_ref,'') !~ '^order_[A-Za-z0-9]+$'
    or (provider_payment_ref is not null and provider_payment_ref !~ '^pay_[A-Za-z0-9]+$') then raise exception 'Invalid webhook receipt' using errcode='23514'; end if;
  insert into public.payment_webhook_inbox(event_id,body_hash,kind,provider_order_id,payment_id)
    values(event_ref,payload_hash,event_kind,provider_order_ref,provider_payment_ref) on conflict do nothing;
  select body_hash into previous_hash from public.payment_webhook_inbox where event_id=event_ref;
  if previous_hash<>payload_hash then return 'conflict'; end if;
  return 'accepted';
end; $$;
create function public.claim_checkout_webhooks(batch_size integer default 10) returns jsonb language sql security definer set search_path='' as $$
  with selected as(select event_id from public.payment_webhook_inbox where state='pending' and available_at<=now() order by created_at,event_id for update skip locked limit greatest(1,least(batch_size,20))),
  claimed as(update public.payment_webhook_inbox i set attempts=attempts+1,available_at=now()+interval '2 minutes' from selected s where i.event_id=s.event_id returning i.*)
  select coalesce(jsonb_agg(to_jsonb(claimed)),'[]'::jsonb) from claimed;
$$;
create function public.finish_checkout_webhook(event_ref text, outcome text) returns void language plpgsql security definer set search_path='' as $$
begin
  if outcome not in('processed','ignored','retry') or outcome is null then raise exception 'Invalid processing result'; end if;
  update public.payment_webhook_inbox set state=case when outcome='retry' then 'pending' else outcome end,
    available_at=now()+make_interval(secs=>least(3600,15*(2^least(attempts,8))::integer)) where event_id=event_ref;
end; $$;
create function public.claim_checkout_reconciliation(batch_size integer default 10) returns jsonb language sql security definer set search_path='' as $$
  with selected as(select id from public.orders where payment_state in('pending','authorized','expired') and provider_state in('creating','ready','uncertain')
    and created_at>now()-interval '7 days' and (last_checked_at is null or last_checked_at<now()-interval '30 seconds')
    order by last_checked_at nulls first,created_at for update skip locked limit greatest(1,least(batch_size,20))),
  claimed as(update public.orders o set last_checked_at=now() from selected s where o.id=s.id returning o.*)
  select coalesce(jsonb_agg(to_jsonb(claimed)),'[]'::jsonb) from claimed;
$$;

revoke all on function public.claim_checkout_provider_order(uuid),public.attach_checkout_provider_order(uuid,text,integer,text,text),public.mark_checkout_provider_uncertain(uuid),
  public.record_verified_checkout_payment(uuid,text,text,integer,text,text,boolean,boolean,text),public.enqueue_checkout_webhook(text,text,text,text,text),
  public.claim_checkout_webhooks(integer),public.finish_checkout_webhook(text,text),public.claim_checkout_reconciliation(integer) from public,anon,authenticated;
grant execute on function public.claim_checkout_provider_order(uuid),public.attach_checkout_provider_order(uuid,text,integer,text,text),public.mark_checkout_provider_uncertain(uuid),
  public.record_verified_checkout_payment(uuid,text,text,integer,text,text,boolean,boolean,text),public.enqueue_checkout_webhook(text,text,text,text,text),
  public.claim_checkout_webhooks(integer),public.finish_checkout_webhook(text,text),public.claim_checkout_reconciliation(integer) to service_role;
