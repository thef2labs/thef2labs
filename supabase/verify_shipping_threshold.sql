do $check$
declare buyer uuid:=gen_random_uuid(); collection_id uuid:=gen_random_uuid(); product_id uuid:=gen_random_uuid(); variant_id uuid:=gen_random_uuid();
  slug text:='shipping-check-'||product_id::text; cart jsonb; q jsonb; order_id uuid; amount integer; expected_shipping integer; malformed jsonb;
  rules jsonb:='{"revision":"synthetic-threshold-v1","kind":"approved","paymentMode":"live","shippingPaise":9900,"freeShippingThresholdPaise":49900,"taxMode":"none","taxBasisPoints":0,"pinPrefixes":["560"]}';
  delivery jsonb:='{"recipient_name":"Synthetic shipping check","phone":"9000000000","address_line_1":"Synthetic street","address_line_2":"","city":"Test","region":"Test","postal_code":"560001","country_code":"IN","label":"Test"}';
begin
  insert into auth.users(id,email,email_confirmed_at) values(buyer,buyer::text||'@f2labs.invalid',now());
  insert into public.collections(id,slug,name) values(collection_id,slug,'Synthetic shipping check');
  insert into public.products(id,collection_id,slug,name,base_price_paise,is_active) values(product_id,collection_id,slug,'Synthetic shipping check',19900,true);
  insert into public.product_variants(id,product_id,sku,option_values,stock_quantity) values(variant_id,product_id,slug,'{"name":"Test"}',20);
  -- Fake submitted totals, fee overrides and eligibility flags never set prices.
  cart:=jsonb_build_array(jsonb_build_object('slug',slug,'variantId',variant_id,'text','','quantity',1,'price',49900,'shippingPaise',0,'freeShipping',true));
  foreach amount in array array[19900,49899,49900,49901,149900] loop
    update public.products set base_price_paise=amount where id=product_id;
    q:=public.checkout_quote(buyer,gen_random_uuid(),cart,delivery,rules);
    expected_shipping:=case when amount>=49900 then 0 else 9900 end;
    if (q->>'subtotalPaise')::integer<>amount or (q->>'shippingPaise')::integer<>expected_shipping
      or (q->>'totalPaise')::integer<>amount+expected_shipping then raise exception 'Shipping boundary calculation failed'; end if;
    order_id:=public.checkout_reserve(buyer,gen_random_uuid(),cart,delivery,rules,q->>'token');
    if not exists(select 1 from public.orders o where o.id=order_id and o.shipping_paise=(q->>'shippingPaise')::integer and o.total_paise=(q->>'totalPaise')::integer and o.rules_snapshot->>'freeShippingThresholdPaise'='49900') then raise exception 'Shipping order snapshot failed'; end if;
    perform public.cancel_checkout(buyer,order_id);
  end loop;
  update public.products set base_price_paise=24900 where id=product_id;
  q:=public.checkout_quote(buyer,gen_random_uuid(),jsonb_set(cart,'{0,quantity}','2'),delivery,rules);
  if (q->>'subtotalPaise')::integer<>49800 or (q->>'shippingPaise')::integer<>9900 then raise exception 'Two-item subtotal eligibility failed';end if;
  q:=public.checkout_quote(buyer,gen_random_uuid(),jsonb_set(cart,'{0,quantity}','3'),delivery,rules);
  if (q->>'shippingPaise')::integer<>0 then raise exception 'Three-item subtotal eligibility failed';end if;
  update public.products set base_price_paise=49899 where id=product_id;
  q:=public.checkout_quote(buyer,gen_random_uuid(),cart,delivery,rules||'{"taxMode":"exclusive","taxBasisPoints":1800}');
  if (q->>'shippingPaise')::integer<>9900 or (q->>'taxPaise')::integer<>10764 or (q->>'totalPaise')::integer<>70563 then raise exception 'Exclusive tax used incorrect shipping or eligibility';end if;
  q:=public.checkout_quote(buyer,gen_random_uuid(),cart,delivery,rules||'{"taxMode":"inclusive","taxBasisPoints":1800}');
  if (q->>'shippingPaise')::integer<>9900 or (q->>'taxPaise')::integer<>9122 or (q->>'totalPaise')::integer<>59799 then raise exception 'Inclusive tax used incorrect shipping';end if;
  update public.products set base_price_paise=49900 where id=product_id;
  q:=public.checkout_quote(buyer,gen_random_uuid(),cart,delivery,rules||'{"taxMode":"exclusive","taxBasisPoints":1800}');
  if (q->>'shippingPaise')::integer<>0 or (q->>'taxPaise')::integer<>8982 or (q->>'totalPaise')::integer<>58882 then raise exception 'Free shipping tax calculation failed';end if;
  q:=public.checkout_quote(buyer,gen_random_uuid(),cart,delivery,rules-'freeShippingThresholdPaise');
  if (q->>'shippingPaise')::integer<>9900 then raise exception 'Legacy flat shipping rules changed';end if;
  for malformed in select value from jsonb_array_elements('[0,-1,1.5,"49900",true,100000001,{}]') loop
    begin
      perform public.checkout_quote(buyer,gen_random_uuid(),cart,delivery,jsonb_set(rules,'{freeShippingThresholdPaise}',malformed));
      raise exception 'Malformed threshold was accepted';
    exception when check_violation then null;
    end;
  end loop;
end; $check$;
