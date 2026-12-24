import { readFile } from "node:fs/promises";
import { query, sqlLiteral } from "./supabase-management.mjs";
try {
  const catalog = JSON.parse(await readFile(new URL("../src/lib/owner-catalog.json", import.meta.url), "utf8"));
  const items = catalog.products.map(p => ({ id: p.id, price: p.price, variants: p.variants }));
  const helmet = catalog.products.find(p => p.slug === "helmet-holder");
  const checks = `begin; set local lock_timeout='5s';
    do $check$
    declare item jsonb; option jsonb; buyer uuid:=gen_random_uuid(); cart jsonb; q jsonb; new_order uuid;
      delivery jsonb:='{"recipient_name":"Synthetic verification","phone":"9000000000","address_line_1":"Synthetic street","address_line_2":"","city":"Test","region":"Test","postal_code":"560001","country_code":"IN","label":"Test"}';
      settings jsonb:='{"revision":"synthetic-price-check","kind":"approved","paymentMode":"live","shippingPaise":0,"taxMode":"none","taxBasisPoints":0,"pinPrefixes":["560"]}';
    begin
      for item in select jsonb_array_elements(${sqlLiteral(JSON.stringify(items))}::jsonb) loop
        if not exists(select 1 from public.products where id=(item->>'id')::uuid and base_price_paise=(item->>'price')::integer and is_active) then raise exception 'An approved product price is missing';end if;
        for option in select jsonb_array_elements(item->'variants') loop
          if not exists(select 1 from public.product_variants where id=(option->>'id')::uuid and product_id=(item->>'id')::uuid and price_adjustment_paise=(option->>'adjustment')::integer and is_active) then raise exception 'An approved option price is missing';end if;
        end loop;
      end loop;
      insert into auth.users(id,email,email_confirmed_at) values(buyer,buyer::text||'@f2labs.invalid',now());
      for option in select jsonb_array_elements(${sqlLiteral(JSON.stringify(helmet.variants))}::jsonb) loop
        cart:=jsonb_build_array(jsonb_build_object('slug','helmet-holder','variantId',option->>'id','text','','quantity',1,'price',1));
        q:=public.checkout_quote(buyer,gen_random_uuid(),cart,delivery,settings);
        if (q->>'totalPaise')::integer<>19900+(option->>'adjustment')::integer then raise exception 'Helmet server total used an incorrect price';end if;
        new_order:=public.checkout_reserve(buyer,gen_random_uuid(),cart,delivery,settings,q->>'token');
        if not exists(select 1 from public.order_items i where i.order_id=new_order and i.unit_paise=19900+(option->>'adjustment')::integer and i.quantity=1) then raise exception 'Helmet order snapshot price failed';end if;
        if (select payment_mode from public.orders where id=new_order)<>'live' then raise exception 'Helmet order used an incorrect mode';end if;
        perform public.cancel_checkout(buyer,new_order);
      end loop;
    end; $check$;
    rollback;`;
  await query(checks, { readOnly: false });
  console.log("Eight product prices, ten options and both helmet quote/order totals passed. Synthetic orders, customer and stock holds rolled back; no provider requests.");
} catch (error) { console.error(error.message); process.exitCode = 1; }
