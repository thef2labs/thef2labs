alter table public.inquiries add column row_version bigint not null default 1;
grant select on public.inquiries to authenticated;
create policy inquiries_staff_read on public.inquiries for select to authenticated
  using ((select private.has_staff_role(array['owner','manager','support'])));

create function public.set_inquiry_status(inquiry_id uuid, new_status text, expected_version bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare before_row public.inquiries%rowtype;
begin
  if not private.has_staff_role(array['owner','manager','support']) then
    raise exception 'Staff permission required' using errcode='42501';
  end if;
  if new_status not in ('new','in_progress','responded','closed') or new_status is null then
    raise exception 'Invalid status' using errcode='23514';
  end if;
  select * into before_row from public.inquiries where id=inquiry_id for update;
  if not found or before_row.row_version <> expected_version or expected_version is null then
    raise exception 'Record changed; reload before saving' using errcode='40001';
  end if;
  update public.inquiries set status=new_status, row_version=row_version+1 where id=inquiry_id;
  insert into public.staff_audit_events(actor_user_id,action,target_id,status_before,status_after)
    values(auth.uid(),'inquiry.status_changed',inquiry_id,before_row.status,new_status);
end; $$;
revoke all on function public.set_inquiry_status(uuid,text,bigint) from public, anon, authenticated;
grant execute on function public.set_inquiry_status(uuid,text,bigint) to authenticated;

create function public.create_catalog_draft(draft_id uuid, product_name text, product_slug text, category_slug text, price_paise integer)
returns void language plpgsql security definer set search_path = '' as $$
declare category_id uuid;
begin
  if not private.has_staff_role(array['owner','manager']) then
    raise exception 'Catalog permission required' using errcode='42501';
  end if;
  if product_name is null or length(btrim(product_name)) not between 1 and 120
      or product_slug is null or product_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(product_slug)>80
      or category_slug is null or category_slug not in ('gaming','home','lifestyle','workspace')
      or price_paise is null or price_paise not between 1 and 100000000 or draft_id is null then
    raise exception 'Invalid draft values' using errcode='23514';
  end if;
  insert into public.collections(slug,name) values(category_slug,initcap(category_slug)) on conflict(slug) do nothing;
  select id into category_id from public.collections where slug=category_slug;
  insert into public.products(id,collection_id,slug,name,base_price_paise,is_active)
    values(draft_id,category_id,product_slug,btrim(product_name),price_paise,false);
  insert into public.staff_audit_events(actor_user_id,action,target_id)
    values(auth.uid(),'catalog.draft_created',draft_id);
end; $$;
revoke all on function public.create_catalog_draft(uuid,text,text,text,integer) from public, anon, authenticated;
grant execute on function public.create_catalog_draft(uuid,text,text,text,integer) to authenticated;
