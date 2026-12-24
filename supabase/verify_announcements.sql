-- Run in a transaction which MUST roll back. No provider calls or retained campaigns.
do $check$
declare owner_id uuid:=gen_random_uuid(); manager_id uuid:=gen_random_uuid(); support_id uuid:=gen_random_uuid(); customer_id uuid:=gen_random_uuid();
  actor uuid; v bigint; req uuid:=gen_random_uuid(); r jsonb; image uuid:=gen_random_uuid();
  settings jsonb:='{"message":"Synthetic festive announcement","link_label":"Shop","link_path":"/collections","placement":"bar","enabled":true,"starts_at":null,"ends_at":null,"image_id":null,"image_alt":""}';
begin
  insert into auth.users(id,email,email_confirmed_at) select a,a::text||'@f2labs.invalid',now() from unnest(array[owner_id,manager_id,support_id,customer_id]) a;
  insert into public.staff_memberships(user_id,role) values(owner_id,'owner'),(manager_id,'manager'),(support_id,'support');
  select row_version into v from public.storefront_announcement_settings;
  foreach actor in array array[customer_id,support_id] loop
    perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal2')::text,true);
    begin perform public.admin_save_announcement(gen_random_uuid(),v,settings); raise exception 'Non-catalog staff saved announcement'; exception when insufficient_privilege then null; end;
  end loop;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal1')::text,true);
  begin perform public.admin_save_announcement(gen_random_uuid(),v,settings); raise exception 'MFA bypass'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',manager_id,'role','authenticated','aal','aal2')::text,true);
  r:=public.admin_save_announcement(req,v,settings);
  if public.admin_save_announcement(req,v,settings)<>r then raise exception 'Replay changed result'; end if;
  if (select row_version from public.storefront_announcement_settings)<>v+1 then raise exception 'Replay changed version'; end if;
  begin perform public.admin_save_announcement(gen_random_uuid(),v,settings); raise exception 'Stale overwrite'; exception when serialization_failure then null; end;
  v:=v+1;
  begin perform public.admin_save_announcement(gen_random_uuid(),v,jsonb_set(settings,'{link_path}','"https://evil.invalid"')); raise exception 'Unsafe link accepted'; exception when check_violation then null; end;
  begin perform public.admin_save_announcement(gen_random_uuid(),v,settings||jsonb_build_object('starts_at',now(),'ends_at',now()-interval '1 second')); raise exception 'Invalid window accepted'; exception when check_violation then null; end;
  begin perform public.admin_save_announcement(gen_random_uuid(),v,settings||jsonb_build_object('image_id',image,'image_alt','Unavailable')); raise exception 'Unready image accepted'; exception when check_violation then null; end;
  if (select count(*) from public.storefront_announcement)<>1 then raise exception 'Active campaign hidden'; end if;
  update public.storefront_announcement_settings set starts_at=now()+interval '1 day';
  if exists(select 1 from public.storefront_announcement) then raise exception 'Future campaign leaked'; end if;
  update public.storefront_announcement_settings set starts_at=null,ends_at=now();
  if exists(select 1 from public.storefront_announcement) then raise exception 'Ended campaign leaked'; end if;
  update public.storefront_announcement_settings set ends_at=null,enabled=false;
  if exists(select 1 from public.storefront_announcement) then raise exception 'Disabled campaign leaked'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
  perform public.admin_save_announcement(gen_random_uuid(),v,settings||'{"placement":"popup"}');
  update public.staff_memberships set status='revoked' where user_id=manager_id;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',manager_id,'role','authenticated','aal','aal2')::text,true);
  begin perform public.admin_save_announcement(gen_random_uuid(),v+1,settings); raise exception 'Revoked manager saved'; exception when insufficient_privilege then null; end;
  if has_table_privilege('anon','public.storefront_announcement_settings','SELECT') or has_table_privilege('authenticated','public.storefront_announcement_settings','UPDATE')
    or has_table_privilege('anon','public.announcement_images','SELECT') or has_table_privilege('authenticated','public.announcement_images','INSERT') then raise exception 'Excessive direct privileges'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',customer_id,'role','authenticated','aal','aal2')::text,true);
  set local role authenticated;
  if exists(select 1 from public.storefront_announcement_settings) or exists(select 1 from public.announcement_images) then raise exception 'Private campaign RLS bypass'; end if;
  reset role;
  set local role anon;
  if (select count(*) from public.storefront_announcement)<>1 then raise exception 'Public projection not readable'; end if;
  reset role;
end; $check$;
