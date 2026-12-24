create table private.form_rate_limits (
  bucket text not null, window_start timestamptz not null, requests integer not null check(requests>0),
  primary key(bucket,window_start)
);
create table private.form_submissions (
  id uuid primary key, kind text not null, body_hash text not null, created_at timestamptz not null default now()
);
revoke all on private.form_rate_limits, private.form_submissions from public,anon,authenticated,service_role;
create table public.newsletter_consent_events (
  id uuid primary key default gen_random_uuid(), subscription_id uuid not null references public.newsletter_subscriptions(id),
  submission_key uuid not null unique, consent boolean not null, consent_version text not null,
  source text not null, created_at timestamptz not null default now()
);
alter table public.newsletter_consent_events enable row level security;
revoke all on public.newsletter_consent_events from public,anon,authenticated,service_role;
grant select on public.newsletter_consent_events to service_role;
create trigger newsletter_consent_immutable before update or delete or truncate on public.newsletter_consent_events
  for each statement execute function private.reject_audit_mutation();

create function public.submit_storefront_form(submission_id uuid, form_kind text, body_hash text, ip_hash text, email_hash text, payload jsonb)
returns text language plpgsql security definer set search_path='' as $$
declare existing private.form_submissions%rowtype; request_count integer; key_value text;
  period timestamptz := date_trunc('hour',now()); recipient uuid;
begin
  if submission_id is null or form_kind not in ('newsletter','inquiry') or form_kind is null
      or body_hash is null or body_hash !~ '^[0-9a-f]{64}$'
      or ip_hash is null or ip_hash !~ '^[0-9a-f]{64}$' or email_hash is null or email_hash !~ '^[0-9a-f]{64}$'
      or payload is null or jsonb_typeof(payload)<>'object' then
    raise exception 'Invalid submission' using errcode='23514';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(submission_id::text,0));
  select * into existing from private.form_submissions s where s.id=submission_id;
  if found then
    if existing.kind=form_kind and existing.body_hash=submit_storefront_form.body_hash then return 'replay'; end if;
    return 'conflict';
  end if;
  foreach key_value in array array['ip:'||form_kind||':'||ip_hash,'email:'||form_kind||':'||email_hash] loop
    request_count := null;
    insert into private.form_rate_limits(bucket,window_start,requests) values(key_value,period,1)
      on conflict(bucket,window_start) do update set requests=private.form_rate_limits.requests+1
      where private.form_rate_limits.requests < case when key_value like 'ip:%' then 20 else 5 end
      returning requests into request_count;
    if request_count is null then return 'rate_limited'; end if;
  end loop;
  if form_kind='newsletter' then
    if payload->'consent' is distinct from 'true'::jsonb then raise exception 'Consent required' using errcode='23514'; end if;
    insert into public.newsletter_subscriptions(email,consent,consent_version,source,submission_key)
      values(payload->>'email',true,'newsletter-v1','storefront',submission_id)
      on conflict(email) do update set consent=true,consent_version='newsletter-v1',source='storefront',consented_at=now(),status='subscribed'
      returning id into recipient;
    insert into public.newsletter_consent_events(subscription_id,submission_key,consent,consent_version,source)
      values(recipient,submission_id,true,'newsletter-v1','storefront');
  else
    insert into public.inquiries(inquiry_type,name,email,subject,message,organization,phone,quantity,use_case,requested_date,submission_key)
      values(payload->>'inquiry_type',payload->>'name',payload->>'email',payload->>'subject',payload->>'message',payload->>'organization',payload->>'phone',
        (payload->>'quantity')::integer,payload->>'use_case',(payload->>'requested_date')::date,submission_id);
  end if;
  insert into private.form_submissions(id,kind,body_hash) values(submission_id,form_kind,submit_storefront_form.body_hash);
  return 'accepted';
end; $$;
revoke all on function public.submit_storefront_form(uuid,text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.submit_storefront_form(uuid,text,text,text,text,jsonb) to service_role;
