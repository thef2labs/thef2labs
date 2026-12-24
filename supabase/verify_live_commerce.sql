-- Execute only inside a transaction that is rolled back. No provider calls.
do $$
declare
  owner_id uuid:=gen_random_uuid(); buyer_id uuid:=gen_random_uuid(); collection_id uuid:=gen_random_uuid();
  product_id uuid:=gen_random_uuid(); variant_id uuid:=gen_random_uuid(); live_order uuid; test_order uuid; refund_id uuid:=gen_random_uuid();
  suffix text:=replace(gen_random_uuid()::text,'-',''); cart jsonb; delivery jsonb; live_rules jsonb; test_rules jsonb; q jsonb; result jsonb; before_metrics jsonb;
begin
  insert into auth.users(id,email,email_confirmed_at) values(owner_id,owner_id::text||'@f2labs.invalid',now()),(buyer_id,buyer_id::text||'@f2labs.invalid',now());
  insert into public.staff_memberships(user_id,role,status) values(owner_id,'owner','active');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2','amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',extract(epoch from now())::bigint)))::text,true);
  before_metrics:=public.admin_overview_for_mode('live',now()-interval '1 day',now()+interval '1 day')->'metrics';
  insert into public.collections(id,slug,name) values(collection_id,'live-check-'||suffix,'Synthetic verification');
  insert into public.products(id,collection_id,slug,name,base_price_paise,is_active) values(product_id,collection_id,'live-check-'||suffix,'Synthetic live-mode verification',10000,true);
  insert into public.product_variants(id,product_id,sku,option_values,stock_quantity) values(variant_id,product_id,'LIVE-CHECK-'||suffix,'{"name":"Synthetic"}',10);
  cart:=jsonb_build_array(jsonb_build_object('slug','live-check-'||suffix,'variantId',variant_id,'quantity',1,'text',''));
  delivery:='{"recipient_name":"Synthetic customer","phone":"9000000000","address_line_1":"Synthetic street","address_line_2":"","city":"Test","region":"Test","postal_code":"560001","country_code":"IN","label":"Test"}';
  live_rules:='{"revision":"synthetic-approved-v1","kind":"approved","shippingPaise":0,"taxMode":"none","taxBasisPoints":0,"pinPrefixes":["560"],"paymentMode":"live"}';
  test_rules:=live_rules||'{"kind":"development-test","paymentMode":"test"}';
  begin
    perform public.checkout_quote(buyer_id,gen_random_uuid(),cart,delivery,live_rules||'{"kind":"development-test"}');
    raise exception 'Live checkout accepted development rules';
  exception when check_violation then null; end;
  begin
    perform public.checkout_quote(buyer_id,gen_random_uuid(),cart,delivery,live_rules||'{"paymentMode":"other"}');
    raise exception 'Unknown payment mode accepted';
  exception when check_violation then null; end;
  q:=public.checkout_quote(buyer_id,gen_random_uuid(),cart,delivery,live_rules);
  live_order:=public.checkout_reserve(buyer_id,gen_random_uuid(),cart,delivery,live_rules,q->>'token');
  q:=public.checkout_quote(buyer_id,gen_random_uuid(),cart,delivery,test_rules);
  test_order:=public.checkout_reserve(buyer_id,gen_random_uuid(),cart,delivery,test_rules,q->>'token');
  if (select payment_mode from public.orders where id=live_order)<>'live' or (select payment_mode from public.orders where id=test_order)<>'test' then raise exception 'Order mode was not saved'; end if;
  begin update public.orders set payment_mode='test' where id=live_order; raise exception 'Order mode was mutable'; exception when check_violation then null; end;
  perform public.attach_checkout_provider_order(live_order,'order_Live'||suffix,10000,'INR','f2_'||replace(live_order::text,'-',''));
  perform public.attach_checkout_provider_order(test_order,'order_Test'||suffix,10000,'INR','f2_'||replace(test_order::text,'-',''));
  result:=public.claim_checkout_reconciliation(20);
  if exists(select 1 from jsonb_array_elements(result) x where x->>'payment_mode'<>'test') then raise exception 'Legacy worker claimed live checkout'; end if;
  result:=public.claim_checkout_reconciliation_for_mode('live',20);
  if not exists(select 1 from jsonb_array_elements(result) x where x->>'id'=live_order::text) or exists(select 1 from jsonb_array_elements(result) x where x->>'payment_mode'<>'live') then raise exception 'Live worker mode isolation failed'; end if;
  perform public.enqueue_checkout_webhook_for_mode('same-event-'||suffix,repeat('a',64),'payment.captured','order_Live'||suffix,'pay_Live'||suffix,'live');
  perform public.enqueue_checkout_webhook_for_mode('same-event-'||suffix,repeat('a',64),'payment.captured','order_Test'||suffix,'pay_Test'||suffix,'test');
  if public.enqueue_checkout_webhook_for_mode('same-event-'||suffix,repeat('b',64),'payment.captured','order_Live'||suffix,'pay_Live'||suffix,'live')<>'conflict' then raise exception 'Webhook event collision accepted'; end if;
  result:=public.claim_checkout_webhooks(20);
  if exists(select 1 from jsonb_array_elements(result) x where x->>'payment_mode'<>'test') then raise exception 'Legacy worker claimed live webhook'; end if;
  result:=public.claim_checkout_webhooks_for_mode('live',20);
  if not exists(select 1 from jsonb_array_elements(result) x where x->>'provider_order_id'='order_Live'||suffix) or exists(select 1 from jsonb_array_elements(result) x where x->>'payment_mode'<>'live') then raise exception 'Live webhook isolation failed'; end if;
  perform public.record_verified_checkout_payment(live_order,'pay_Live'||suffix,'order_Live'||suffix,10000,'INR','authorized',false,false,'authorized-'||suffix);
  if (select payment_state from public.orders where id=live_order)<>'authorized' then raise exception 'Authorization state failed'; end if;
  perform public.record_verified_checkout_payment(live_order,'pay_Live'||suffix,'order_Live'||suffix,10000,'INR','captured',true,true,'captured-'||suffix);
  perform public.record_verified_checkout_payment(live_order,'pay_Live'||suffix,'order_Live'||suffix,10000,'INR','captured',true,true,'captured-'||suffix);
  perform public.record_verified_checkout_payment(live_order,'pay_Live'||suffix,'order_Live'||suffix,10000,'INR','failed',false,false,'reordered-'||suffix);
  if (select payment_state from public.orders where id=live_order)<>'paid' or (select stock_quantity from public.product_variants where id=variant_id)<>9 or (select count(*) from public.inventory_stock_events where order_id=live_order and kind='consumed')<>1 then raise exception 'Live capture stock idempotency failed'; end if;
  perform public.admin_request_refund(refund_id,live_order,5000,'Synthetic refund verification',true);
  if public.claim_refund_intent(refund_id) is not null or (select state from public.refund_intents where id=refund_id)<>'requested' then raise exception 'Legacy worker claimed live refund'; end if;
  result:=public.claim_refund_reconciliation(20);
  if exists(select 1 from jsonb_array_elements(result) x where x->>'id'=refund_id::text) then raise exception 'Legacy refund reconciliation claimed live intent'; end if;
  result:=public.claim_refund_reconciliation_for_mode('live',20);
  if not exists(select 1 from jsonb_array_elements(result) x where x->>'id'=refund_id::text) then raise exception 'Live refund recovery did not claim intent'; end if;
  result:=public.claim_refund_intent_for_mode(refund_id,'live');
  if result->>'paymentMode'<>'live' or public.claim_refund_intent_for_mode(refund_id,'live') is not null then raise exception 'Live refund was claimed twice'; end if;
  begin
    perform public.record_verified_refund(refund_id,'rfnd_Live'||suffix,'pay_Live'||suffix,6000,'INR','f2r_'||replace(refund_id::text,'-',''),'processed');
    raise exception 'Mismatched refund amount accepted';
  exception when check_violation then null; end;
  perform public.record_verified_refund(refund_id,'rfnd_Live'||suffix,'pay_Live'||suffix,5000,'INR','f2r_'||replace(refund_id::text,'-',''),'pending');
  perform public.record_verified_refund(refund_id,'rfnd_Live'||suffix,'pay_Live'||suffix,5000,'INR','f2r_'||replace(refund_id::text,'-',''),'processed');
  perform public.record_verified_refund(refund_id,'rfnd_Live'||suffix,'pay_Live'||suffix,5000,'INR','f2r_'||replace(refund_id::text,'-',''),'processed');
  begin perform public.admin_request_refund(gen_random_uuid(),live_order,6000,'Synthetic over-refund rejection',true); raise exception 'Refund exceeded captured balance'; exception when check_violation then null; end;
  result:=public.admin_overview_for_mode('live',now()-interval '1 day',now()+interval '1 day')->'metrics';
  if (result->>'capturedPaise')::bigint<>(before_metrics->>'capturedPaise')::bigint+10000 or (result->>'refundedPaise')::bigint<>(before_metrics->>'refundedPaise')::bigint+5000 then raise exception 'Mode-specific financial totals failed'; end if;
  result:=public.admin_orders_for_mode('test');
  if exists(select 1 from jsonb_array_elements(result->'items') x where x->>'id'=live_order::text) then raise exception 'Test order workspace leaked live order'; end if;
  if public.admin_order_detail(live_order)->>'paymentMode'<>'live' then raise exception 'Admin order omitted live label'; end if;
end; $$;
set local role authenticated;
do $$ begin
  begin perform public.claim_checkout_webhooks_for_mode('live',1); raise exception 'Customer claimed live webhooks'; exception when insufficient_privilege then null; end;
  begin perform public.claim_checkout_reconciliation_for_mode('live',1); raise exception 'Customer claimed live payments'; exception when insufficient_privilege then null; end;
  begin perform public.claim_refund_reconciliation_for_mode('live',1); raise exception 'Customer claimed live refunds'; exception when insufficient_privilege then null; end;
end; $$;
reset role;
