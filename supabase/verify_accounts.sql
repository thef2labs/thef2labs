-- All synthetic identities and records are rolled back. No email is sent.
begin;
create temporary table account_check_ids(a uuid, b uuid) on commit drop;
insert into account_check_ids values (gen_random_uuid(), gen_random_uuid());
grant select on account_check_ids to authenticated;

insert into auth.users(id, email, email_confirmed_at, raw_user_meta_data)
  select a, a::text || '@f2labs.invalid', now(), '{"role":"owner"}'::jsonb from account_check_ids
  union all select b, b::text || '@f2labs.invalid', now(), '{}'::jsonb from account_check_ids;
do $$ begin
  if (select count(*) from public.customer_profiles where user_id in (select a from account_check_ids union all select b from account_check_ids)) <> 2 then
    raise exception 'Profile creation failed';
  end if;
  if exists (select 1 from public.staff_memberships where user_id in (select a from account_check_ids union all select b from account_check_ids)) then
    raise exception 'Signup metadata created staff access';
  end if;
end; $$;

insert into public.saved_delivery_details(user_id, recipient_name, phone, address_line_1, city, region, postal_code)
  select a, 'Synthetic A', '0000000000', 'Synthetic address', 'Test', 'Test', '000000' from account_check_ids
  union all select b, 'Synthetic B', '0000000000', 'Synthetic address', 'Test', 'Test', '000000' from account_check_ids;

insert into public.inquiries(inquiry_type,name,email,message) values('contact','Synthetic private inquiry','check@f2labs.invalid','Must not be visible to a shopper');
select set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal1')::text, true) from account_check_ids;
set local role authenticated;
do $$
declare changed integer;
begin
  if (select count(*) from public.customer_profiles) <> 1 or (select count(*) from public.saved_delivery_details) <> 1 then
    raise exception 'Customer isolation failed';
  end if;
  update public.customer_profiles set full_name = 'Unauthorized' where user_id <> auth.uid();
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Cross-customer update succeeded'; end if;
  begin
    insert into public.saved_delivery_details(user_id, recipient_name, phone, address_line_1, city, region, postal_code)
      select b, 'Denied', '0', 'Denied', 'Test', 'Test', '000000' from account_check_ids;
    raise exception 'Cross-customer insertion succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.staff_memberships(user_id, role) values (auth.uid(), 'owner');
    raise exception 'Self-promotion succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    if exists(select 1 from public.inquiries) then raise exception 'Customer read private inquiries'; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.newsletter_subscriptions;
    raise exception 'Customer read newsletter recipients';
  exception when insufficient_privilege then null;
  end;
end; $$;
reset role;

-- Isolate the guard test from any real Owners without touching their records.
-- Refuse to run after real Owner activation; initial verification happens first.
do $$
declare a_id uuid; b_id uuid;
begin
  select a,b into a_id,b_id from account_check_ids;
  if exists (select 1 from public.staff_memberships where role='owner' and status='active') then
    raise exception 'Run initial guard verification before activating real Owners';
  end if;
  insert into public.staff_memberships(user_id, role) values (a_id, 'owner'), (b_id, 'manager');
  begin
    update public.staff_memberships set status='revoked' where user_id=a_id;
    raise exception 'Final Owner revocation succeeded';
  exception when check_violation then null;
  end;
  begin
    update public.staff_memberships set role='manager' where user_id=a_id;
    raise exception 'Final Owner demotion succeeded';
  exception when check_violation then null;
  end;
  begin
    delete from public.staff_memberships where user_id=a_id;
    raise exception 'Final Owner deletion succeeded';
  exception when check_violation then null;
  end;
  begin
    truncate public.staff_memberships;
    raise exception 'Membership truncation succeeded';
  exception when check_violation then null;
  end;
  begin
    update public.staff_audit_events set role_after='support' where subject_user_id=a_id;
    raise exception 'Audit mutation succeeded';
  exception when check_violation then null;
  end;
end; $$;

set local role authenticated;
do $$ begin
  if private.has_staff_role(array['owner']) or exists(select 1 from public.staff_memberships) then
    raise exception 'Staff records were exposed without MFA';
  end if;
end; $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal2')::text, true) from account_check_ids;
set local role authenticated;
do $$ begin
  if not private.has_staff_role(array['owner']) or (select count(*) from public.staff_memberships) <> 2 then
    raise exception 'Verified Owner access failed';
  end if;
  if not exists (select 1 from public.staff_audit_events where actor_user_id=auth.uid()) then
    raise exception 'Staff changes were not audited';
  end if;
end; $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'aal', 'aal2')::text, true) from account_check_ids;
set local role authenticated;
do $$ begin
  if private.has_staff_role(array['owner']) or not private.has_staff_role(array['manager']) then
    raise exception 'Staff role filtering failed';
  end if;
  if exists (select 1 from public.staff_audit_events) then raise exception 'Manager read Owner audit history'; end if;
end; $$;
reset role;
update public.staff_memberships set status='revoked' where user_id=(select b from account_check_ids);
set local role authenticated;
do $$ begin
  if private.has_staff_role(array['manager']) then raise exception 'Revocation did not apply immediately'; end if;
end; $$;
reset role;

set local role anon;
do $$ begin
  begin
    perform 1 from public.customer_profiles;
    raise exception 'Anonymous profile read succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.staff_memberships;
    raise exception 'Anonymous staff read succeeded';
  exception when insufficient_privilege then null;
  end;
end; $$;
reset role;

-- Constraints must also protect direct service writes.
do $$
declare submission uuid := gen_random_uuid();
begin
  begin
    insert into public.inquiries(inquiry_type,name,email,message,quantity)
      values('contact','Synthetic','check@f2labs.invalid','Test',0);
    raise exception 'Invalid inquiry quantity accepted';
  exception when check_violation then null;
  end;
  insert into public.inquiries(inquiry_type,name,email,message,submission_key)
    values('custom_print','Synthetic','check@f2labs.invalid','Test',submission);
  begin
    insert into public.inquiries(inquiry_type,name,email,message,submission_key)
      values('contact','Synthetic','check@f2labs.invalid','Test',submission);
    raise exception 'Duplicate inquiry key accepted';
  exception when unique_violation then null;
  end;
  begin
    insert into public.newsletter_subscriptions(email,consent,consent_version,source,submission_key)
      values('check@f2labs.invalid',false,'test','verification',gen_random_uuid());
    raise exception 'Missing newsletter consent accepted';
  exception when check_violation then null;
  end;
  insert into public.newsletter_subscriptions(email,consent,consent_version,source,submission_key)
    values('check@f2labs.invalid',true,'test','verification',submission);
  begin
    insert into public.newsletter_subscriptions(email,consent,consent_version,source,submission_key)
      values('other-check@f2labs.invalid',true,'test','verification',submission);
    raise exception 'Duplicate newsletter key accepted';
  exception when unique_violation then null;
  end;
end; $$;
rollback;
select 'passed; all synthetic identities and records rolled back' as account_and_staff_checks;
