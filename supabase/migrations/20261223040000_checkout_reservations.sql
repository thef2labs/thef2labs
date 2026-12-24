create function private.checkout_hash(value jsonb) returns text language sql immutable set search_path='' as $$
  select encode(sha256(convert_to(value::text,'UTF8')),'hex');
$$;
revoke all on function private.checkout_hash(jsonb) from public,anon,authenticated,service_role;

create function private.release_checkout(order_ref uuid) returns void language plpgsql security definer set search_path='' as $$
declare r record; v public.product_variants%rowtype;
begin
  for r in select * from public.inventory_reservations where order_id=order_ref and state='reserved' order by variant_id for update loop
    update public.product_variants set reserved_quantity=reserved_quantity-r.quantity where id=r.variant_id returning * into v;
    update public.inventory_reservations set state='released' where order_id=order_ref and variant_id=r.variant_id;
    insert into public.inventory_stock_events(order_id,variant_id,kind,quantity,on_hand_after,reserved_after)
      values(order_ref,r.variant_id,'released',r.quantity,v.stock_quantity,v.reserved_quantity) on conflict do nothing;
  end loop;
end; $$;
revoke all on function private.release_checkout(uuid) from public,anon,authenticated,service_role;

create function public.expire_checkout_reservations() returns integer language plpgsql security definer set search_path='' as $$
declare r record; expired integer:=0;
begin
  perform pg_advisory_xact_lock(2622122501);
  for r in select id from public.orders where expires_at<=now() and payment_state in('pending','authorized') order by id for update loop
    perform private.release_checkout(r.id);
    update public.orders set payment_state='expired',closure_reason='timeout' where id=r.id;
    expired:=expired+1;
  end loop;
  return expired;
end; $$;
revoke all on function public.expire_checkout_reservations() from public,anon,authenticated;
grant execute on function public.expire_checkout_reservations() to service_role;

create function private.checkout_base_quote(customer_id uuid, cart jsonb, delivery jsonb, settings jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare line jsonb; item jsonb; items jsonb:='[]'; v record; wanted record;
  qty integer; personal text; unit bigint; subtotal bigint; shipping bigint; tax bigint; total bigint; rate integer;
  tax_mode text; result jsonb; prefix text; serviceable boolean:=false;
begin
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
        (select storage_path from public.product_variant_media where variant_id=v.id and storage_path ~ '^/images/[a-zA-Z0-9/_-]+\.(png|webp|jpe?g)$' order by display_order limit 1),
        (select storage_path from public.product_media where product_id=v.pid and storage_path ~ '^/images/[a-zA-Z0-9/_-]+\.(png|webp|jpe?g)$' order by display_order limit 1),'/images/unavailable.svg'));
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
revoke all on function private.checkout_base_quote(uuid,jsonb,jsonb,jsonb) from public,anon,authenticated,service_role;

create function public.checkout_quote(customer_id uuid, request_id uuid, cart jsonb, delivery jsonb, settings jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare previous public.orders%rowtype; body_hash text; result jsonb; closed boolean:=false;
begin
  perform public.expire_checkout_reservations();
  body_hash:=private.checkout_hash(jsonb_build_object('cart',cart,'delivery',delivery,'settings',settings));
  select o.* into previous from private.checkout_attempts a join public.orders o on o.id=a.order_id where a.user_id=customer_id and a.request_id=checkout_quote.request_id and a.request_hash=body_hash;
  if found then
    if previous.payment_state in('paid','payment_received_review') or (previous.payment_state in('pending','authorized') and previous.expires_at>now()) then
      return previous.quote_snapshot||jsonb_build_object('resumeOrderId',previous.id,'resumeState',previous.payment_state,'closedAttempt',false);
    end if;
    closed:=true;
  end if;
  result:=private.checkout_base_quote(customer_id,cart,delivery,settings);
  return result||jsonb_build_object('closedAttempt',closed);
end; $$;
revoke all on function public.checkout_quote(uuid,uuid,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.checkout_quote(uuid,uuid,jsonb,jsonb,jsonb) to service_role;

create function public.checkout_reserve(customer_id uuid, request_id uuid, cart jsonb, delivery jsonb, settings jsonb, expected_quote text)
returns uuid language plpgsql security definer set search_path='' as $$
declare previous public.orders%rowtype; q jsonb; line jsonb; wanted record; v public.product_variants%rowtype;
  new_id uuid; body_hash text; existing_hash text;
begin
  if request_id is null or expected_quote is null then raise exception 'Checkout reference required' using errcode='23514'; end if;
  perform pg_advisory_xact_lock(2622122501);
  perform public.expire_checkout_reservations();
  body_hash:=private.checkout_hash(jsonb_build_object('cart',cart,'delivery',delivery,'settings',settings));
  select o.* into previous from private.checkout_attempts a join public.orders o on o.id=a.order_id where a.user_id=customer_id and a.request_id=checkout_reserve.request_id;
  -- Read the attempt separately: a rowtype must not silently absorb extra fields.
  if found then
    select a.request_hash into existing_hash from private.checkout_attempts a where a.user_id=customer_id and a.request_id=checkout_reserve.request_id;
    if existing_hash<>body_hash or previous.quote_token<>expected_quote then raise exception 'Checkout reference conflicts with another request' using errcode='40001'; end if;
    return previous.id;
  end if;
  select * into previous from public.orders o where user_id=customer_id and quote_token=expected_quote and payment_state in('pending','authorized') and expires_at>now()
    and exists(select 1 from private.checkout_attempts a where a.order_id=o.id and a.request_hash=body_hash) order by created_at desc limit 1;
  if found then
    insert into private.checkout_attempts values(customer_id,request_id,previous.id,body_hash);
    return previous.id;
  end if;
  if (select count(*) from public.orders where user_id=customer_id and payment_state in('pending','authorized') and expires_at>now())>=3 then raise exception 'Review your pending checkouts before starting another' using errcode='23514'; end if;
  -- One global inventory guard plus ordered row locks gives atomic multi-SKU
  -- reservations and serializes expiry/capture without network calls in a lock.
  perform pv.id from public.product_variants pv join public.products p on p.id=pv.product_id join public.collections c on c.id=p.collection_id
    where pv.id in(select (e->>'variantId')::uuid from jsonb_array_elements(cart) e) order by pv.id for update of pv for share of p,c;
  q:=private.checkout_base_quote(customer_id,cart,delivery,settings);
  if q->>'token'<>expected_quote then raise exception 'Prices or checkout rules changed; review the updated total' using errcode='40001'; end if;
  new_id:=gen_random_uuid();
  insert into public.orders(id,user_id,reference,receipt,subtotal_paise,shipping_paise,tax_paise,total_paise,tax_mode,rules_snapshot,delivery_snapshot,quote_snapshot,quote_token)
    values(new_id,customer_id,'F2-'||upper(left(replace(new_id::text,'-',''),12)),'f2_'||replace(new_id::text,'-',''),
      (q->>'subtotalPaise')::integer,(q->>'shippingPaise')::integer,(q->>'taxPaise')::integer,(q->>'totalPaise')::integer,q->>'taxMode',settings,delivery,q,q->>'token');
  for line in select jsonb_array_elements(q->'items') loop
    insert into public.order_items(order_id,product_id,variant_id,product_slug,product_name,variant_name,sku,image,personalization,quantity,unit_paise,personalization_paise,total_paise)
      values(new_id,(line->>'productId')::uuid,(line->>'variantId')::uuid,line->>'slug',line->>'name',line->>'variantName',line->>'sku',line->>'image',line->>'personalization',
        (line->>'quantity')::integer,(line->>'unitPaise')::integer,(line->>'personalizationPaise')::integer,(line->>'totalPaise')::bigint);
  end loop;
  for wanted in select variant_id,sum(quantity)::integer as quantity from public.order_items where order_id=new_id group by variant_id order by variant_id loop
    update public.product_variants set reserved_quantity=reserved_quantity+wanted.quantity where id=wanted.variant_id returning * into v;
    insert into public.inventory_reservations(order_id,variant_id,quantity,expires_at) values(new_id,wanted.variant_id,wanted.quantity,now()+interval '15 minutes');
    insert into public.inventory_stock_events(order_id,variant_id,kind,quantity,on_hand_after,reserved_after) values(new_id,wanted.variant_id,'reserved',wanted.quantity,v.stock_quantity,v.reserved_quantity);
  end loop;
  insert into private.checkout_attempts values(customer_id,request_id,new_id,body_hash);
  return new_id;
end; $$;
revoke all on function public.checkout_reserve(uuid,uuid,jsonb,jsonb,jsonb,text) from public,anon,authenticated;
grant execute on function public.checkout_reserve(uuid,uuid,jsonb,jsonb,jsonb,text) to service_role;

create function public.cancel_checkout(customer_id uuid, order_ref uuid) returns void language plpgsql security definer set search_path='' as $$
declare o public.orders%rowtype;
begin
  perform pg_advisory_xact_lock(2622122501);
  select * into o from public.orders where id=order_ref and user_id=customer_id for update;
  if not found then raise exception 'Order not found' using errcode='42501'; end if;
  if o.payment_state in('pending','authorized') then
    perform private.release_checkout(o.id);
    update public.orders set payment_state='expired',closure_reason='customer_cancelled' where id=o.id;
  end if;
end; $$;
revoke all on function public.cancel_checkout(uuid,uuid) from public,anon,authenticated;
grant execute on function public.cancel_checkout(uuid,uuid) to service_role;
