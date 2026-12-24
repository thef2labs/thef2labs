create or replace view public.storefront_catalog with(security_barrier=true) as
select jsonb_build_object(
  'id',p.id::text,'slug',p.slug,'name',p.name,'category',c.slug,'summary',p.summary,'description',p.description,
  'price',p.base_price_paise,'compareAt',p.compare_at_price_paise,'created',p.created_at::text,'active',true,
  'material',coalesce(p.structured_details->>'material','Specification pending'),
  'dimensions',coalesce(p.structured_details->>'dimensions','Specification pending'),
  'contents',coalesce(p.structured_details->>'contents','Package details pending'),
  'personalization',case when p.personalization_max_length is null then null else jsonb_build_object('limit',p.personalization_max_length,'surcharge',p.personalization_surcharge_paise) end,
  'images',coalesce((select jsonb_agg(m.storage_path order by m.display_order) from public.product_media m where m.product_id=p.id and m.storage_path ~ '^/images/[a-zA-Z0-9/_-]+\.(png|webp|jpe?g)$'),'[]'::jsonb),
  'variants',(select jsonb_agg(jsonb_build_object('id',v.id::text,'name',coalesce(v.option_values->>'name','Standard'),
    'color',case when v.option_values->>'color' ~ '^#[0-9A-Fa-f]{6}$' then v.option_values->>'color' else '#626966' end,
    'stock',v.stock_quantity-v.reserved_quantity,'adjustment',v.price_adjustment_paise,
    'image',(select vm.storage_path from public.product_variant_media vm where vm.variant_id=v.id and vm.storage_path ~ '^/images/[a-zA-Z0-9/_-]+\.(png|webp|jpe?g)$' order by vm.display_order limit 1))
    order by v.created_at,v.id) from public.product_variants v where v.product_id=p.id and v.is_active)
) as product from public.products p join public.collections c on c.id=p.collection_id
where p.is_active and c.is_active and exists(select 1 from public.product_variants v where v.product_id=p.id and v.is_active);

-- Expiry does not depend on a browser staying open or a hosting plan's cron.
create extension if not exists pg_cron;
revoke all on schema cron from public,anon,authenticated;
select cron.schedule('f2-checkout-reservation-expiry','* * * * *','select public.expire_checkout_reservations()');
