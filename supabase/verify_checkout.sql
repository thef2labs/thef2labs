create temporary table checkout_check(a uuid,b uuid,collection_id uuid,product_id uuid,variant_id uuid,first_order uuid) on commit drop;
insert into checkout_check values(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),null);
grant select on checkout_check to anon,authenticated,service_role;
insert into auth.users(id,email,email_confirmed_at) select a,a::text||'@f2labs.invalid',now() from checkout_check union all select b,b::text||'@f2labs.invalid',now() from checkout_check;
insert into public.collections(id,slug,name) select collection_id,'checkout-'||collection_id::text,'Checkout verification' from checkout_check;
insert into public.products(id,collection_id,slug,name,base_price_paise,is_active,personalization_max_length,personalization_surcharge_paise)
  select product_id,collection_id,'checkout-'||product_id::text,'Synthetic checkout item',99900,true,12,30000 from checkout_check;
insert into public.product_variants(id,product_id,sku,option_values,stock_quantity)
  select variant_id,product_id,'VERIFY-'||variant_id::text,'{"name":"Test","color":"#123456"}',4 from checkout_check;
do $$
declare s record; cart jsonb; delivery jsonb; rules jsonb; q jsonb; first_id uuid; second_id uuid; late_id uuid; short_id uuid; request_id uuid:=gen_random_uuid(); result text; suffix text;
begin
  select * into s from checkout_check;
  cart:=jsonb_build_array(jsonb_build_object('slug','checkout-'||s.product_id::text,'variantId',s.variant_id,'text','TEST','quantity',2));
  delivery:='{"recipient_name":"Synthetic customer","phone":"9000000000","address_line_1":"Synthetic street","address_line_2":"","city":"Test","region":"Test","postal_code":"560001","country_code":"IN","label":"Test"}';
  rules:='{"revision":"verification-v1","kind":"development-test","shippingPaise":0,"taxMode":"none","taxBasisPoints":0,"pinPrefixes":["all"]}';
  q:=public.checkout_quote(s.a,null,cart,delivery,rules);
  if (q->>'totalPaise')::integer<>259800 then raise exception 'Personalized server total failed'; end if;
  q:=public.checkout_quote(s.a,null,cart,delivery,rules||'{"shippingPaise":10000,"taxMode":"exclusive","taxBasisPoints":1800}');
  if (q->>'taxPaise')::integer<>48564 or (q->>'totalPaise')::integer<>318364 then raise exception 'Exclusive tax and shipping failed'; end if;
  q:=public.checkout_quote(s.a,null,cart,delivery,rules||'{"shippingPaise":10000,"taxMode":"inclusive","taxBasisPoints":1800}');
  if (q->>'taxPaise')::integer<>41156 or (q->>'totalPaise')::integer<>269800 then raise exception 'Inclusive tax failed'; end if;
  begin perform public.checkout_quote(s.a,null,cart,delivery,rules-'shippingPaise'); raise exception 'Missing fee setting accepted'; exception when check_violation then null; end;
  begin perform public.checkout_quote(s.a,null,cart,delivery,rules||'{"pinPrefixes":["110"]}'); raise exception 'Unserviceable PIN accepted'; exception when check_violation then null; end;
  q:=public.checkout_quote(s.a,null,cart,delivery,rules);
  first_id:=public.checkout_reserve(s.a,request_id,cart,delivery,rules,q->>'token');
  update checkout_check set first_order=first_id;
  if public.checkout_reserve(s.a,request_id,cart,delivery,rules,q->>'token')<>first_id or public.checkout_reserve(s.a,gen_random_uuid(),cart,delivery,rules,q->>'token')<>first_id then raise exception 'Reservation retries created another order'; end if;
  if not exists(select 1 from public.product_variants where id=s.variant_id and stock_quantity=4 and reserved_quantity=2) then raise exception 'Reservation balance failed'; end if;
  if public.checkout_quote(s.a,request_id,cart,delivery,rules)->>'resumeOrderId'<>first_id::text then raise exception 'Pending checkout could not resume'; end if;
  perform public.attach_checkout_provider_order(first_id,'order_TestFirst',259800,'INR','f2_'||replace(first_id::text,'-',''));
  result:=public.record_verified_checkout_payment(first_id,'pay_TestFirst','order_TestFirst',259800,'INR','authorized',false,false,'test:authorized');
  if result<>'authorized' then raise exception 'Authorized-only state failed'; end if;
  result:=public.record_verified_checkout_payment(first_id,'pay_TestFirst','order_TestFirst',259800,'INR','captured',true,false,'test:unconfirmed-order');
  if result='paid' then raise exception 'An unpaid provider order became paid'; end if;
  result:=public.record_verified_checkout_payment(first_id,'pay_TestFirst','order_TestFirst',259800,'INR','captured',true,true,'test:captured');
  if result<>'paid' then raise exception 'Valid capture failed'; end if;
  perform public.record_verified_checkout_payment(first_id,'pay_TestFirst','order_TestFirst',259800,'INR','captured',true,true,'test:captured');
  perform public.record_verified_checkout_payment(first_id,'pay_TestFirst','order_TestFirst',259800,'INR','failed',false,false,'test:old-failure');
  if not exists(select 1 from public.product_variants where id=s.variant_id and stock_quantity=2 and reserved_quantity=0) or (select payment_state from public.orders where id=first_id)<>'paid' then raise exception 'Duplicate/reordered events changed paid stock'; end if;
  begin perform public.record_verified_checkout_payment(first_id,'pay_Wrong','order_TestFirst',1,'INR','captured',true,true,'test:wrong-amount'); raise exception 'Wrong amount accepted'; exception when check_violation then null; end;
  begin update public.orders set delivery_snapshot='{}' where id=first_id; raise exception 'Order address changed'; exception when check_violation then null; end;
  begin update public.order_items set unit_paise=1 where order_id=first_id; raise exception 'Purchased price changed'; exception when check_violation then null; end;
  begin delete from public.payment_events where order_id=first_id; raise exception 'Payment event deletion succeeded'; exception when check_violation then null; end;
  update public.products set name='Changed catalog name' where id=s.product_id;
  if not exists(select 1 from public.order_items where order_id=first_id and product_name='Synthetic checkout item') then raise exception 'Purchase snapshot followed catalog changes'; end if;
  q:=public.checkout_quote(s.b,null,cart,delivery,rules);
  update public.products set base_price_paise=100000 where id=s.product_id;
  begin perform public.checkout_reserve(s.b,gen_random_uuid(),cart,delivery,rules,q->>'token'); raise exception 'A stale price was accepted'; exception when serialization_failure then null; end;
  update public.products set base_price_paise=99900 where id=s.product_id;
  q:=public.checkout_quote(s.b,null,cart,delivery,rules);
  second_id:=public.checkout_reserve(s.b,gen_random_uuid(),cart,delivery,rules,q->>'token');
  begin perform public.checkout_quote(s.a,null,cart,delivery,rules); raise exception 'Another customer obtained held stock'; exception when check_violation then null; end;
  perform public.cancel_checkout(s.b,second_id);
  if not exists(select 1 from public.product_variants where id=s.variant_id and stock_quantity=2 and reserved_quantity=0) then raise exception 'Cancellation failed to release stock'; end if;
  perform public.attach_checkout_provider_order(second_id,'order_TestCancelled',259800,'INR','f2_'||replace(second_id::text,'-',''));
  result:=public.record_verified_checkout_payment(second_id,'pay_TestCancelled','order_TestCancelled',259800,'INR','captured',true,true,'test:cancelled-capture');
  if result<>'payment_received_review' then raise exception 'Cancelled capture promised fulfillment'; end if;
  late_id:=gen_random_uuid(); short_id:=gen_random_uuid();
  foreach second_id in array array[late_id,short_id] loop
    suffix:=replace(second_id::text,'-','');
    insert into public.orders(id,user_id,reference,receipt,subtotal_paise,shipping_paise,tax_paise,total_paise,tax_mode,rules_snapshot,delivery_snapshot,quote_snapshot,quote_token,expires_at)
      select second_id,user_id,'F2-'||upper(left(suffix,12)),'f2_'||suffix,subtotal_paise,shipping_paise,tax_paise,total_paise,tax_mode,rules_snapshot,delivery_snapshot,quote_snapshot,quote_token,now()-interval '1 minute' from public.orders where id=first_id;
    insert into public.order_items(order_id,product_id,variant_id,product_slug,product_name,variant_name,sku,image,personalization,quantity,unit_paise,personalization_paise,total_paise)
      select second_id,product_id,variant_id,product_slug,product_name,variant_name,sku,image,personalization,quantity,unit_paise,personalization_paise,total_paise from public.order_items where order_id=first_id;
    insert into public.inventory_reservations(order_id,variant_id,quantity,state,expires_at) values(second_id,s.variant_id,2,case when second_id=late_id then 'reserved' else 'released' end,now()-interval '1 minute');
    if second_id=late_id then update public.product_variants set reserved_quantity=reserved_quantity+2 where id=s.variant_id; end if;
    perform public.expire_checkout_reservations();
    if (select reserved_quantity from public.product_variants where id=s.variant_id)<>0 or (select payment_state from public.orders where id=first_id)<>'paid' then raise exception 'Expiry leaked holds or changed paid order'; end if;
    perform public.attach_checkout_provider_order(second_id,'order_'||suffix,259800,'INR','f2_'||suffix);
    result:=public.record_verified_checkout_payment(second_id,'pay_'||suffix,'order_'||suffix,259800,'INR','captured',true,true,'test:'||suffix);
    if second_id=late_id and result<>'paid' then raise exception 'Late capture failed to reacquire free stock'; end if;
    if second_id=short_id and result<>'payment_received_review' then raise exception 'Late capture oversold unavailable stock'; end if;
  end loop;
  perform public.expire_checkout_reservations();
  if (select payment_state from public.orders where id=late_id)<>'paid' or (select stock_quantity from public.product_variants where id=s.variant_id)<>0 then raise exception 'Expiry released an overdue paid purchase'; end if;
  if (select stock_quantity from public.product_variants where id=s.variant_id)<>0 then raise exception 'Late stock consumption mismatch'; end if;
end; $$;
set local role anon;
do $$ begin
  begin perform 1 from public.orders; raise exception 'Anonymous order read succeeded'; exception when insufficient_privilege then null; end;
  begin perform public.expire_checkout_reservations(); raise exception 'Anonymous reservation mutation succeeded'; exception when insufficient_privilege then null; end;
end; $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal1')::text,true) from checkout_check;
set local role authenticated;
do $$ begin
  if not exists(select 1 from public.orders where id=(select first_order from checkout_check)) then raise exception 'Owner order read failed'; end if;
  if not exists(select 1 from public.order_items where order_id=(select first_order from checkout_check)) then raise exception 'Owner purchase items read failed'; end if;
  begin update public.orders set payment_state='paid'; raise exception 'Customer changed payment status'; exception when insufficient_privilege then null; end;
end; $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated','aal','aal1')::text,true) from checkout_check;
set local role authenticated;
do $$ begin
  if exists(select 1 from public.orders where id=(select first_order from checkout_check)) or exists(select 1 from public.order_items where order_id=(select first_order from checkout_check)) then raise exception 'Cross-customer order read succeeded'; end if;
  begin perform 1 from public.payment_events; raise exception 'Customer read private payment events'; exception when insufficient_privilege then null; end;
end; $$;
reset role;
select 'Order snapshots, ownership, totals, stale prices, holds, cancellation, duplicate/reordered payments and late capture checks passed' as result;
