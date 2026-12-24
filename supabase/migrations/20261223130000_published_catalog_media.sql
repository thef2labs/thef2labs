-- Immutable approved media routes supplement trusted repository images.
create or replace function private.checkout_base_quote(customer_id uuid, cart jsonb, delivery jsonb, settings jsonb)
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
        (select storage_path from public.product_variant_media where variant_id=v.id and storage_path ~ '^(/images/[a-zA-Z0-9/_-]+\.(png|webp|jpe?g)|/media/catalog/[0-9a-f-]{36}[.]webp)$' order by display_order limit 1),
        (select storage_path from public.product_media where product_id=v.pid and storage_path ~ '^(/images/[a-zA-Z0-9/_-]+\.(png|webp|jpe?g)|/media/catalog/[0-9a-f-]{36}[.]webp)$' order by display_order limit 1),'/images/unavailable.svg'));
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

create or replace view public.storefront_catalog with(security_barrier=true) as
select jsonb_build_object(
  'id',p.id::text,'slug',p.slug,'name',p.name,'category',c.slug,'summary',p.summary,'description',p.description,
  'price',p.base_price_paise,'compareAt',p.compare_at_price_paise,'created',p.created_at::text,'active',true,
  'material',coalesce(p.structured_details->>'material','Specification pending'),
  'dimensions',coalesce(p.structured_details->>'dimensions','Specification pending'),
  'contents',coalesce(p.structured_details->>'contents','Package details pending'),
  'personalization',case when p.personalization_max_length is null then null else jsonb_build_object('limit',p.personalization_max_length,'surcharge',p.personalization_surcharge_paise) end,
  'images',coalesce((select jsonb_agg(m.storage_path order by m.display_order) from public.product_media m where m.product_id=p.id and m.storage_path ~ '^(/images/[a-zA-Z0-9/_-]+\.(png|webp|jpe?g)|/media/catalog/[0-9a-f-]{36}[.]webp)$'),'[]'::jsonb),
  'variants',(select jsonb_agg(jsonb_build_object('id',v.id::text,'name',coalesce(v.option_values->>'name','Standard'),
    'color',case when v.option_values->>'color' ~ '^#[0-9A-Fa-f]{6}$' then v.option_values->>'color' else '#626966' end,
    'stock',v.stock_quantity-v.reserved_quantity,'adjustment',v.price_adjustment_paise,
    'image',(select vm.storage_path from public.product_variant_media vm where vm.variant_id=v.id and vm.storage_path ~ '^(/images/[a-zA-Z0-9/_-]+\.(png|webp|jpe?g)|/media/catalog/[0-9a-f-]{36}[.]webp)$' order by vm.display_order limit 1))
    order by v.created_at,v.id) from public.product_variants v where v.product_id=p.id and v.is_active)
) as product from public.products p join public.collections c on c.id=p.collection_id
where p.is_active and c.is_active and exists(select 1 from public.product_variants v where v.product_id=p.id and v.is_active);

