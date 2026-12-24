begin;
create temporary table connected_check(a uuid,b uuid,collection_id uuid,product_id uuid,inquiry_id uuid,submission_id uuid) on commit drop;
insert into connected_check values(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid());
grant select on connected_check to anon,authenticated,service_role;
insert into auth.users(id,email,email_confirmed_at)
  select a,a::text||'@f2labs.invalid',now() from connected_check union all select b,b::text||'@f2labs.invalid',now() from connected_check;
insert into public.staff_memberships(user_id,role) select a,'owner' from connected_check union all select b,'support' from connected_check;
insert into public.collections(id,slug,name) select collection_id,'check-'||collection_id::text,'Verification' from connected_check;
insert into public.products(id,collection_id,slug,name,summary,base_price_paise,is_active,structured_details)
  select product_id,collection_id,'check-'||product_id::text,'Verification','Verification',10000,true,'{"material":"PLA","internal_secret":"must-not-leak"}'::jsonb from connected_check;
insert into public.product_variants(product_id,sku,option_values,stock_quantity)
  select product_id,'CHECK-'||product_id::text,'{"name":"Test","color":"#123456"}'::jsonb,2 from connected_check;
insert into public.inquiries(id,inquiry_type,name,email,message,subject)
  select inquiry_id,'contact','Verification','check@f2labs.invalid','Synthetic record','Synthetic verification' from connected_check;

set local role anon;
do $$ begin
  if (select count(*) from public.storefront_catalog where product->>'id'=(select product_id::text from connected_check))<>1 then raise exception 'Active public catalog read failed'; end if;
  if exists(select 1 from public.storefront_catalog where product->>'id'=(select product_id::text from connected_check) and product::text like '%must-not-leak%') then raise exception 'Private catalog field leaked'; end if;
  begin perform 1 from public.products; raise exception 'Anonymous base-table access succeeded'; exception when insufficient_privilege then null; end;
  begin perform public.create_catalog_draft(gen_random_uuid(),'Denied','denied','gaming',100); raise exception 'Anonymous staff mutation succeeded'; exception when insufficient_privilege then null; end;
  begin perform public.submit_storefront_form(gen_random_uuid(),'newsletter',repeat('a',64),repeat('b',64),repeat('c',64),'{}'); raise exception 'Anonymous server RPC succeeded'; exception when insufficient_privilege then null; end;
end; $$;
reset role;
update public.products set is_active=false where id=(select product_id from connected_check);
set local role anon;
do $$ begin if exists(select 1 from public.storefront_catalog where product->>'id'=(select product_id::text from connected_check)) then raise exception 'Unpublished product exposed'; end if; end; $$;
reset role;
update public.products set is_active=true where id=(select product_id from connected_check);
update public.collections set is_active=false where id=(select collection_id from connected_check);
set local role anon;
do $$ begin if exists(select 1 from public.storefront_catalog where product->>'id'=(select product_id::text from connected_check)) then raise exception 'Inactive parent collection exposed'; end if; end; $$;
reset role;
update public.collections set is_active=true where id=(select collection_id from connected_check);
update public.product_variants set is_active=false where product_id=(select product_id from connected_check);
set local role anon;
do $$ begin if exists(select 1 from public.storefront_catalog where product->>'id'=(select product_id::text from connected_check)) then raise exception 'Inactive-only variants exposed'; end if; end; $$;
reset role;

select set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated','aal','aal1')::text,true) from connected_check;
set local role authenticated;
do $$ begin
  begin perform public.create_catalog_draft(gen_random_uuid(),'Denied','denied','gaming',100); raise exception 'Staff mutation without MFA succeeded'; exception when insufficient_privilege then null; end;
  if exists(select 1 from public.inquiries) then raise exception 'Inquiries read without MFA'; end if;
end; $$;
reset role;
select set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated','aal','aal2')::text,true) from connected_check;
set local role authenticated;
select public.create_catalog_draft(gen_random_uuid(),'Verification draft','draft-'||a::text,'gaming',12345) from connected_check;
do $$ begin if not exists(select 1 from public.products where slug='draft-'||(select a::text from connected_check) and not is_active and base_price_paise=12345) then raise exception 'Staff draft creation failed'; end if; end; $$;
reset role;
select set_config('request.jwt.claims',json_build_object('sub',b,'role','authenticated','aal','aal2')::text,true) from connected_check;
set local role authenticated;
do $$ begin
  begin perform public.create_catalog_draft(gen_random_uuid(),'Denied','denied','gaming',100); raise exception 'Support created a product'; exception when insufficient_privilege then null; end;
  perform public.set_inquiry_status((select inquiry_id from connected_check),'in_progress',1);
  begin perform public.set_inquiry_status((select inquiry_id from connected_check),'closed',1); raise exception 'Stale inquiry update succeeded'; exception when serialization_failure then null; end;
  if not exists(select 1 from public.inquiries where id=(select inquiry_id from connected_check) and status='in_progress' and row_version=2) then raise exception 'Valid follow-up failed'; end if;
end; $$;
reset role;
update public.staff_memberships set status='revoked' where user_id=(select b from connected_check);
set local role authenticated;
do $$ begin
  begin perform public.set_inquiry_status((select inquiry_id from connected_check),'closed',2); raise exception 'Revoked staff mutated an inquiry'; exception when insufficient_privilege then null; end;
end; $$;
reset role;

set local role service_role;
do $$
declare payload jsonb; request_id uuid; ip text; mail text; result text; i integer;
begin
  select submission_id,repeat(replace(a::text,'-',''),2),repeat(replace(b::text,'-',''),2) into request_id,ip,mail from connected_check;
  payload:=jsonb_build_object('email',request_id::text||'@f2labs.invalid','consent',true);
  result:=public.submit_storefront_form(request_id,'newsletter',repeat('a',64),ip,mail,payload);
  if result<>'accepted' then raise exception 'Newsletter persistence failed'; end if;
  if public.submit_storefront_form(request_id,'newsletter',repeat('a',64),ip,mail,payload)<>'replay' then raise exception 'Retry was not idempotent'; end if;
  if public.submit_storefront_form(request_id,'newsletter',repeat('b',64),ip,mail,payload)<>'conflict' then raise exception 'Changed-payload retry accepted'; end if;
  payload:=jsonb_build_object('email',request_id::text||'@f2labs.invalid','inquiry_type','contact','name','Synthetic','subject','Synthetic','message','Synthetic');
  for i in 1..6 loop
    result:=public.submit_storefront_form(gen_random_uuid(),'inquiry',repeat('c',64),ip,mail,payload);
    if i<=5 and result<>'accepted' then raise exception 'Inquiry persistence failed'; end if;
    if i=6 and result<>'rate_limited' then raise exception 'Durable request limit failed'; end if;
  end loop;
end; $$;
reset role;
do $$ begin
  if (select count(*) from public.newsletter_consent_events where submission_key=(select submission_id from connected_check))<>1 then raise exception 'Consent receipt duplicated'; end if;
end; $$;
rollback;
select 'passed; synthetic catalog, users, staff changes, inquiries and consent rolled back' as connected_foundation_checks;
