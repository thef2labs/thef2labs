create view public.admin_inventory with(security_barrier=true) as
  select v.id,v.product_id,p.name as product_name,v.sku,coalesce(v.option_values->>'name','Standard') as option_name,
    v.stock_quantity,v.reserved_quantity,v.stock_quantity-v.reserved_quantity as available,v.low_stock_threshold,
    v.stock_quantity-v.reserved_quantity<=v.low_stock_threshold as low_stock,v.is_active,p.is_active as product_active,v.row_version
  from public.product_variants v join public.products p on p.id=v.product_id
  where (select private.has_staff_role(array['owner','manager']));
revoke all on public.admin_inventory from public,anon,authenticated;
grant select on public.admin_inventory to authenticated;
create view public.storefront_collections with(security_barrier=true) as
  select slug,name,description,display_order from public.collections where is_active;
revoke all on public.storefront_collections from public,anon,authenticated;
grant select on public.storefront_collections to anon,authenticated;

create function public.admin_inventory_threshold(request_id uuid,variant_ref uuid,expected_version bigint,threshold integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.product_variants%rowtype;input jsonb;previous jsonb;result jsonb;
begin
  perform private.require_admin(array['owner','manager']);input:=jsonb_build_object('variant',variant_ref,'version',expected_version,'threshold',threshold);
  previous:=private.admin_replay(request_id,'inventory.threshold',input);if previous is not null then return previous;end if;
  if threshold is null or threshold not between 0 and 1000000 then raise exception 'Check the stock threshold' using errcode='23514';end if;
  perform pg_advisory_xact_lock(2622122501);
  select * into v from public.product_variants where id=variant_ref for update;
  if not found or v.row_version is distinct from expected_version then raise exception 'Record changed; reload before saving' using errcode='40001';end if;
  update public.product_variants set low_stock_threshold=threshold where id=v.id returning * into v;
  perform private.admin_audit('inventory.threshold_changed',v.id,request_id,jsonb_build_object('threshold',threshold));result:=jsonb_build_object('version',v.row_version);
  return private.admin_finish(request_id,'inventory.threshold',input,result);
end; $$;
revoke all on function public.admin_inventory_threshold(uuid,uuid,bigint,integer) from public,anon,authenticated;
grant execute on function public.admin_inventory_threshold(uuid,uuid,bigint,integer) to authenticated;
