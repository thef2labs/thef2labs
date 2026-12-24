create function private.catalog_snapshot(product_ref uuid) returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('name',p.name,'slug',p.slug,'collectionId',p.collection_id,'summary',p.summary,'description',p.description,
  'pricePaise',p.base_price_paise,'compareAtPaise',p.compare_at_price_paise,'personalizationLimit',p.personalization_max_length,'surchargePaise',p.personalization_surcharge_paise,
  'details',p.structured_details,'assetIds',coalesce((select jsonb_agg(a.id order by m.display_order) from public.product_media m join public.catalog_assets a on m.storage_path='/media/catalog/'||a.id::text||'.webp' where m.product_id=p.id),'[]'),
  'variants',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'sku',v.sku,'name',coalesce(v.option_values->>'name','Standard'),'color',coalesce(v.option_values->>'color','#626966'),
     'priceAdjustmentPaise',v.price_adjustment_paise,'active',v.is_active,'assetIds',coalesce((select jsonb_agg(a.id order by vm.display_order) from public.product_variant_media vm join public.catalog_assets a on vm.storage_path='/media/catalog/'||a.id::text||'.webp' where vm.variant_id=v.id),'[]')) order by v.created_at,v.id) from public.product_variants v where v.product_id=p.id),'[]'))
from public.products p where p.id=product_ref;
$$;
create function private.validate_catalog_draft(product_ref uuid,draft jsonb,publishing boolean) returns void language plpgsql security definer set search_path='' as $$
declare v jsonb; key text; ids uuid[]:='{}'; skus text[]:='{}'; asset_ref uuid; assets jsonb; amount bigint;
begin
  if jsonb_typeof(draft) is distinct from 'object' or length(btrim(draft->>'name')) not between 1 and 120 or draft->>'name' is null
    or coalesce(draft->>'slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(draft->>'slug')>80
    or coalesce(draft->>'collectionId','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    or not exists(select 1 from public.collections where id=(draft->>'collectionId')::uuid)
    or coalesce(draft->>'pricePaise','') !~ '^[1-9][0-9]{0,8}$' or (draft->>'pricePaise')::bigint>100000000
    or coalesce(draft->>'surchargePaise','') !~ '^[0-9]{1,9}$' or (draft->>'surchargePaise')::bigint>100000000
    or jsonb_typeof(draft->'details') is distinct from 'object' or jsonb_typeof(draft->'variants') is distinct from 'array'
    or jsonb_typeof(draft->'assetIds') is distinct from 'array' or jsonb_array_length(draft->'variants')>40 or jsonb_array_length(draft->'assetIds')>12
    or coalesce(length(draft->>'summary'),0)>300 or coalesce(length(draft->>'description'),0)>10000 then raise exception 'Check product fields, prices and options' using errcode='23514'; end if;
  if draft->>'compareAtPaise' is not null and ((draft->>'compareAtPaise') !~ '^[1-9][0-9]{0,8}$' or (draft->>'compareAtPaise')::bigint<=(draft->>'pricePaise')::bigint or (draft->>'compareAtPaise')::bigint>100000000)
    or draft->>'personalizationLimit' is not null and ((draft->>'personalizationLimit') !~ '^[1-9][0-9]{0,2}$' or (draft->>'personalizationLimit')::integer>200)
    or draft->>'personalizationLimit' is null and (draft->>'surchargePaise')::integer<>0 then raise exception 'Check compare-at price and personalization rules' using errcode='23514'; end if;
  if exists(select 1 from public.products p where p.id<>product_ref and (p.slug=draft->>'slug' or p.draft_data->>'slug'=draft->>'slug')) then raise exception 'That product slug is already in use' using errcode='23505'; end if;
  -- Published routes remain stable; archive instead of breaking links/order references.
  if exists(select 1 from public.products where id=product_ref and ever_published and slug<>draft->>'slug') then raise exception 'Published product URLs cannot be changed' using errcode='23514'; end if;
  assets:=draft->'assetIds';
  for v in select jsonb_array_elements(draft->'variants') loop
    if coalesce(v->>'id','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' or coalesce(v->>'sku','') !~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
      or coalesce(length(btrim(v->>'name')),0) not between 1 and 80 or coalesce(v->>'color','') !~ '^#[0-9A-Fa-f]{6}$'
      or jsonb_typeof(v->'active') is distinct from 'boolean' or coalesce(v->>'priceAdjustmentPaise','') !~ '^[0-9]{1,9}$'
      or (v->>'priceAdjustmentPaise')::bigint+(draft->>'pricePaise')::bigint+(draft->>'surchargePaise')::bigint>100000000
      or jsonb_typeof(v->'assetIds') is distinct from 'array' or jsonb_array_length(v->'assetIds')>12 then raise exception 'Check SKU, option name, color and price' using errcode='23514'; end if;
    if (v->>'id')::uuid=any(ids) or upper(v->>'sku')=any(skus) then raise exception 'Each option needs a unique ID and SKU' using errcode='23514'; end if;
    ids:=array_append(ids,(v->>'id')::uuid);skus:=array_append(skus,upper(v->>'sku'));
    if exists(select 1 from public.product_variants pv where (pv.id=(v->>'id')::uuid and pv.product_id<>product_ref) or (upper(pv.sku)=upper(v->>'sku') and pv.id<>(v->>'id')::uuid))
      or exists(select 1 from public.products p cross join lateral jsonb_array_elements(p.draft_data->'variants') x where p.id<>product_ref and upper(x->>'sku')=upper(v->>'sku')) then raise exception 'That SKU belongs to another option' using errcode='23505'; end if;
    assets:=assets||(v->'assetIds');
  end loop;
  for key in select jsonb_object_keys(draft->'details') loop
    if key not in('material','dimensions','compatibility','contents','care','development_sample') then raise exception 'Unknown product specification' using errcode='23514'; end if;
    if key<>'development_sample' and (jsonb_typeof(draft->'details'->key) is distinct from 'string' or length(draft->'details'->>key)>2000) then raise exception 'Check product specifications' using errcode='23514'; end if;
  end loop;
  for v in select jsonb_array_elements(assets) loop
    if jsonb_typeof(v)<>'string' or trim(both '"' from v::text) !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then raise exception 'Check selected media' using errcode='23514'; end if;
    asset_ref:=trim(both '"' from v::text)::uuid;
    if not exists(select 1 from public.catalog_assets where id=asset_ref and product_id=product_ref and ready and (not publishing or approved_at is not null)) then raise exception 'Selected media must be uploaded and approved' using errcode='23514'; end if;
  end loop;
  if publishing then
    if coalesce(length(btrim(draft->>'summary')),0)<10 or coalesce(length(btrim(draft->>'description')),0)<20
      or not exists(select 1 from public.collections where id=(draft->>'collectionId')::uuid and is_active)
      or not exists(select 1 from jsonb_array_elements(draft->'variants') x where (x->>'active')::boolean)
      or jsonb_array_length(draft->'assetIds')=0 then raise exception 'Publication needs an active collection, description, summary, approved image and active option' using errcode='23514'; end if;
    foreach key in array array['material','dimensions','compatibility','contents','care'] loop
      if coalesce(length(btrim(draft->'details'->>key)),0)<3 or (draft->'details'->>key) ~* '(pending|placeholder|tbd|not specified)' then raise exception 'Complete and review all required product specifications' using errcode='23514'; end if;
    end loop;
    if (draft->'details'->>'dimensions') !~* '[0-9].*(mm|cm|inch|inches|m\M)' then raise exception 'Dimensions must include measurements and units' using errcode='23514'; end if;
  end if;
end; $$;
revoke all on function private.catalog_snapshot(uuid),private.validate_catalog_draft(uuid,jsonb,boolean) from public,anon,authenticated,service_role;

create function public.admin_save_product(request_id uuid,product_ref uuid,expected_version bigint,draft jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.products%rowtype; input jsonb; previous jsonb; result jsonb;
begin
  perform private.require_admin(array['owner','manager']);
  input:=jsonb_build_object('product',product_ref,'version',expected_version,'draft',draft);
  previous:=private.admin_replay(request_id,'catalog.save',input);if previous is not null then return previous;end if;
  perform pg_advisory_xact_lock(2622122502);
  select * into p from public.products where id=product_ref for update;
  if found then
    if p.row_version is distinct from expected_version then raise exception 'Record changed; reload before saving' using errcode='40001';end if;
  elsif expected_version<>0 or expected_version is null then raise exception 'Record changed; reload before saving' using errcode='40001'; end if;
  perform private.validate_catalog_draft(product_ref,draft,false);
  if p.id is null then
    insert into public.products(id,collection_id,name,slug,base_price_paise,is_active,draft_data) values(product_ref,(draft->>'collectionId')::uuid,draft->>'name',draft->>'slug',(draft->>'pricePaise')::integer,false,draft) returning * into p;
  else update public.products set draft_data=draft,row_version=row_version+1 where id=product_ref returning * into p;end if;
  insert into public.catalog_revisions(product_id,revision,action,snapshot,actor_id) values(p.id,p.row_version,'draft',draft,auth.uid());
  perform private.admin_audit('catalog.draft_saved',p.id,request_id,jsonb_build_object('version',p.row_version));
  result:=jsonb_build_object('id',p.id,'version',p.row_version);
  return private.admin_finish(request_id,'catalog.save',input,result);
end; $$;
create function public.admin_publish_product(request_id uuid,product_ref uuid,expected_version bigint,reviewed boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.products%rowtype; d jsonb; v jsonb; asset_ref text; position integer; input jsonb; previous jsonb; result jsonb;
begin
  perform private.require_admin(array['owner','manager']);
  input:=jsonb_build_object('product',product_ref,'version',expected_version,'reviewed',reviewed);
  previous:=private.admin_replay(request_id,'catalog.publish',input);if previous is not null then return previous;end if;
  perform pg_advisory_xact_lock(2622122501);perform pg_advisory_xact_lock(2622122502);
  select * into p from public.products where id=product_ref for update;
  if not found or p.row_version is distinct from expected_version then raise exception 'Record changed; reload before saving' using errcode='40001';end if;
  if reviewed is distinct from true or p.draft_data is null then raise exception 'Save and review this product before publication' using errcode='23514';end if;
  d:=p.draft_data;perform private.validate_catalog_draft(p.id,d,true);
  update public.products set collection_id=(d->>'collectionId')::uuid,name=d->>'name',slug=d->>'slug',summary=d->>'summary',description=d->>'description',base_price_paise=(d->>'pricePaise')::integer,
    compare_at_price_paise=(d->>'compareAtPaise')::integer,personalization_max_length=(d->>'personalizationLimit')::smallint,personalization_surcharge_paise=(d->>'surchargePaise')::integer,
    structured_details=d->'details',is_active=true,ever_published=true,row_version=row_version+1,draft_data=null where id=p.id returning * into p;
  update public.product_variants set is_active=false where product_id=p.id and id not in(select (x->>'id')::uuid from jsonb_array_elements(d->'variants') x);
  for v in select jsonb_array_elements(d->'variants') loop
    insert into public.product_variants(id,product_id,sku,option_values,price_adjustment_paise,is_active)
      values((v->>'id')::uuid,p.id,upper(v->>'sku'),jsonb_build_object('name',v->>'name','color',v->>'color'),(v->>'priceAdjustmentPaise')::integer,(v->>'active')::boolean)
      on conflict(id) do update set sku=excluded.sku,option_values=excluded.option_values,price_adjustment_paise=excluded.price_adjustment_paise,is_active=excluded.is_active;
    delete from public.product_variant_media where variant_id=(v->>'id')::uuid;
    position:=0;
    for asset_ref in select jsonb_array_elements_text(v->'assetIds') loop
      insert into public.product_variant_media(variant_id,storage_path,alt_text,display_order) select (v->>'id')::uuid,'/media/catalog/'||a.id::text||'.webp',a.alt_text,position from public.catalog_assets a where a.id=asset_ref::uuid;
      update public.catalog_assets set published_at=now() where id=asset_ref::uuid and published_at is null;position:=position+1;
    end loop;
  end loop;
  delete from public.product_media where product_id=p.id;position:=0;
  for asset_ref in select jsonb_array_elements_text(d->'assetIds') loop
    insert into public.product_media(product_id,storage_path,alt_text,display_order) select p.id,'/media/catalog/'||a.id::text||'.webp',a.alt_text,position from public.catalog_assets a where a.id=asset_ref::uuid;
    update public.catalog_assets set published_at=now() where id=asset_ref::uuid and published_at is null;position:=position+1;
  end loop;
  insert into public.catalog_revisions(product_id,revision,action,snapshot,actor_id) values(p.id,p.row_version,'published',d,auth.uid());
  perform private.admin_audit('catalog.published',p.id,request_id,jsonb_build_object('version',p.row_version));
  result:=jsonb_build_object('id',p.id,'version',p.row_version,'slug',p.slug);
  return private.admin_finish(request_id,'catalog.publish',input,result);
end; $$;
create function public.admin_archive_product(request_id uuid,product_ref uuid,expected_version bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.products%rowtype; input jsonb; previous jsonb; result jsonb;
begin
  perform private.require_admin(array['owner','manager']);input:=jsonb_build_object('product',product_ref,'version',expected_version);
  previous:=private.admin_replay(request_id,'catalog.archive',input);if previous is not null then return previous;end if;
  perform pg_advisory_xact_lock(2622122501);perform pg_advisory_xact_lock(2622122502);
  select * into p from public.products where id=product_ref for update;
  if not found or p.row_version is distinct from expected_version then raise exception 'Record changed; reload before saving' using errcode='40001';end if;
  update public.products set is_active=false,row_version=row_version+1 where id=p.id returning * into p;
  insert into public.catalog_revisions(product_id,revision,action,snapshot,actor_id) values(p.id,p.row_version,'archived',private.catalog_snapshot(p.id),auth.uid());
  perform private.admin_audit('catalog.archived',p.id,request_id);result:=jsonb_build_object('id',p.id,'version',p.row_version);
  return private.admin_finish(request_id,'catalog.archive',input,result);
end; $$;
create function public.admin_catalog_detail(product_ref uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.products%rowtype;
begin
  perform private.require_admin(array['owner','manager']);select * into p from public.products where id=product_ref;
  if not found then return null;end if;
  return jsonb_build_object('id',p.id,'version',p.row_version,'active',p.is_active,'hasDraft',p.draft_data is not null,'draft',coalesce(p.draft_data,private.catalog_snapshot(p.id)));
end; $$;
create function public.admin_save_collection(request_id uuid,collection_ref uuid,expected_version bigint,collection_name text,slug text,description text,active boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.collections%rowtype; input jsonb; previous jsonb; result jsonb;
begin
  perform private.require_admin(array['owner','manager']);input:=jsonb_build_object('id',collection_ref,'version',expected_version,'name',collection_name,'slug',slug,'description',description,'active',active);
  previous:=private.admin_replay(request_id,'collection.save',input);if previous is not null then return previous;end if;
  if coalesce(length(btrim(collection_name)),0) not between 1 and 120 or coalesce(slug,'') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(slug)>80 or coalesce(length(description),0)>2000 or active is null then raise exception 'Check collection fields' using errcode='23514';end if;
  perform pg_advisory_xact_lock(2622122501);perform pg_advisory_xact_lock(2622122502);
  select * into c from public.collections where id=collection_ref for update;
  if found then
    if c.row_version is distinct from expected_version or c.slug<>slug then raise exception 'Record changed or collection URL is immutable' using errcode='40001';end if;
    update public.collections set name=btrim(collection_name),description=admin_save_collection.description,is_active=active,row_version=row_version+1 where id=c.id returning * into c;
  else
    if expected_version is distinct from 0::bigint then raise exception 'Record changed; reload before saving' using errcode='40001';end if;
    insert into public.collections(id,name,slug,description,is_active) values(collection_ref,btrim(collection_name),slug,description,active) returning * into c;
  end if;
  perform private.admin_audit('collection.saved',c.id,request_id,jsonb_build_object('version',c.row_version));result:=jsonb_build_object('id',c.id,'version',c.row_version);
  return private.admin_finish(request_id,'collection.save',input,result);
end; $$;

create function public.admin_register_asset(asset_ref uuid,product_ref uuid,content_hash text,width integer,height integer,byte_size integer,alt_text text,provenance text) returns text
language plpgsql security definer set search_path='' as $$
declare a public.catalog_assets%rowtype;
begin
  perform private.require_admin(array['owner','manager']);
  if not exists(select 1 from public.products where id=product_ref) then raise exception 'Save the product draft before uploading' using errcode='23514';end if;
  perform pg_advisory_xact_lock(hashtextextended(asset_ref::text,20261223));
  select * into a from public.catalog_assets where id=asset_ref;
  if found then
    if a.product_id<>product_ref or a.content_hash<>admin_register_asset.content_hash or a.alt_text<>btrim(alt_text) or a.provenance<>btrim(provenance) then raise exception 'Media reference conflicts with an existing upload' using errcode='40001';end if;
    return a.storage_path;
  end if;
  insert into public.catalog_assets(id,product_id,storage_path,content_hash,width,height,byte_size,alt_text,provenance,created_by)
    values(asset_ref,product_ref,'products/'||product_ref::text||'/'||asset_ref::text||'.webp',content_hash,width,height,byte_size,btrim(alt_text),btrim(provenance),auth.uid()) returning * into a;
  perform private.admin_audit('catalog.media_uploaded',a.id,asset_ref,jsonb_build_object('productId',product_ref));return a.storage_path;
end; $$;
create function public.admin_finish_asset(asset_ref uuid,approve boolean default false) returns void language plpgsql security definer set search_path='' as $$
begin
  perform private.require_admin(array['owner','manager']);
  if not exists(select 1 from public.catalog_assets a join storage.objects o on o.bucket_id='catalog-media' and o.name=a.storage_path where a.id=asset_ref) then raise exception 'Image upload is incomplete' using errcode='23514';end if;
  update public.catalog_assets set ready=true,approved_at=case when approve then coalesce(approved_at,now()) else approved_at end,approved_by=case when approve then coalesce(approved_by,auth.uid()) else approved_by end where id=asset_ref and published_at is null;
  if approve then perform private.admin_audit('catalog.media_approved',asset_ref,gen_random_uuid());end if;
end; $$;

revoke all on function public.admin_save_product(uuid,uuid,bigint,jsonb),public.admin_publish_product(uuid,uuid,bigint,boolean),public.admin_archive_product(uuid,uuid,bigint),public.admin_catalog_detail(uuid),
  public.admin_save_collection(uuid,uuid,bigint,text,text,text,boolean),public.admin_register_asset(uuid,uuid,text,integer,integer,integer,text,text),public.admin_finish_asset(uuid,boolean) from public,anon,authenticated;
grant execute on function public.admin_save_product(uuid,uuid,bigint,jsonb),public.admin_publish_product(uuid,uuid,bigint,boolean),public.admin_archive_product(uuid,uuid,bigint),public.admin_catalog_detail(uuid),
  public.admin_save_collection(uuid,uuid,bigint,text,text,text,boolean),public.admin_register_asset(uuid,uuid,text,integer,integer,integer,text,text),public.admin_finish_asset(uuid,boolean) to authenticated;

create function private.catalog_media_allowed(path text) returns boolean language sql stable security definer set search_path='' as $$
  select path ~ '^/images/[a-zA-Z0-9/_-]+\.(png|webp|jpe?g)$' or exists(select 1 from public.catalog_assets a where path='/media/catalog/'||a.id::text||'.webp' and a.ready and a.published_at is not null and a.approved_at is not null);
$$;
revoke all on function private.catalog_media_allowed(text) from public,anon,authenticated,service_role;
