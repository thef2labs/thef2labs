create table public.custom_print_models (
  id uuid primary key default gen_random_uuid(),
  submission_key uuid not null unique,
  inquiry_id uuid unique references public.inquiries(id) on delete restrict,
  storage_path text not null unique,
  file_name text not null check(length(file_name) between 1 and 180),
  format text not null check(format in ('stl','obj')),
  byte_size integer not null check(byte_size between 1 and 20971520),
  content_hash text not null check(content_hash ~ '^[a-f0-9]{64}$'),
  email_hash text not null check(email_hash ~ '^[a-f0-9]{64}$'),
  units text not null check(units in ('mm','cm','in')),
  state text not null default 'pending' check(state in ('pending','ready','attached','rejected','expired')),
  triangles integer check(triangles between 1 and 150000),
  dimensions jsonb check(jsonb_typeof(dimensions)='array' and jsonb_array_length(dimensions)=3),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '24 hours',
  check ((state='attached')=(inquiry_id is not null)),
  check (state not in ('ready','attached') or (triangles is not null and dimensions is not null))
);
create index custom_print_models_expiry_idx on public.custom_print_models(expires_at) where inquiry_id is null;
create table public.custom_print_estimates (
  inquiry_id uuid primary key references public.inquiries(id) on delete restrict,
  amount_paise bigint not null check(amount_paise between 1 and 1000000000),
  lead_time text not null check(length(btrim(lead_time)) between 1 and 200),
  notes text not null default '' check(length(notes)<=2000),
  row_version bigint not null default 1,
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now()
);
alter table public.custom_print_models enable row level security;
alter table public.custom_print_estimates enable row level security;
revoke all on public.custom_print_models,public.custom_print_estimates from public,anon,authenticated,service_role;
grant select on public.custom_print_models,public.custom_print_estimates to authenticated;
grant select,insert,update,delete on public.custom_print_models to service_role;
grant select on public.custom_print_estimates to service_role;
create policy print_models_staff_read on public.custom_print_models for select to authenticated using ((select private.has_staff_role(array['owner','manager','support'])));
create policy print_estimates_staff_read on public.custom_print_estimates for select to authenticated using ((select private.has_staff_role(array['owner','manager','support'])));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('custom-print-models','custom-print-models',false,20971520,array['application/octet-stream']);

create function public.prepare_print_model(p_submission_id uuid,p_file_name text,p_format text,p_byte_size integer,p_content_hash text,p_units text,p_ip_hash text,p_email_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare existing public.custom_print_models%rowtype; model_id uuid:=gen_random_uuid(); bucket_key text; request_count integer; period timestamptz:=date_trunc('hour',now());
begin
  if p_submission_id is null or p_file_name is null or length(p_file_name) not between 1 and 180
    or p_format is null or p_format not in ('stl','obj') or p_byte_size is null or p_byte_size not between 1 and 20971520
    or p_content_hash is null or p_content_hash !~ '^[a-f0-9]{64}$' or p_email_hash is null or p_email_hash !~ '^[a-f0-9]{64}$'
    or p_ip_hash is null or p_ip_hash !~ '^[a-f0-9]{64}$' or p_units is null or p_units not in ('mm','cm','in') then raise exception 'Invalid model metadata' using errcode='23514'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_submission_id::text,0));
  select * into existing from public.custom_print_models m where m.submission_key=p_submission_id;
  if found then
    if existing.file_name<>p_file_name or existing.format<>p_format or existing.byte_size<>p_byte_size or existing.content_hash<>p_content_hash or existing.units<>p_units or existing.email_hash<>p_email_hash then return jsonb_build_object('status','conflict'); end if;
    if existing.inquiry_id is null and (existing.expires_at<=now() or existing.state in ('expired','rejected')) then return jsonb_build_object('status','expired'); end if;
    return jsonb_build_object('status','accepted','id',existing.id,'uploaded',existing.state in ('ready','attached'));
  end if;
  foreach bucket_key in array array['model-ip:'||p_ip_hash,'model-email:'||p_email_hash] loop
    request_count:=null;
    insert into private.form_rate_limits(bucket,window_start,requests) values(bucket_key,period,1)
      on conflict(bucket,window_start) do update set requests=private.form_rate_limits.requests+1
      where private.form_rate_limits.requests<case when bucket_key like 'model-ip:%' then 20 else 5 end returning requests into request_count;
    if request_count is null then return jsonb_build_object('status','rate_limited'); end if;
  end loop;
  insert into public.custom_print_models(id,submission_key,storage_path,file_name,format,byte_size,content_hash,email_hash,units)
    values(model_id,p_submission_id,model_id::text||'/model.'||p_format,p_file_name,p_format,p_byte_size,p_content_hash,p_email_hash,p_units);
  return jsonb_build_object('status','accepted','id',model_id,'uploaded',false);
end; $$;
revoke all on function public.prepare_print_model(uuid,text,text,integer,text,text,text,text) from public,anon,authenticated;
grant execute on function public.prepare_print_model(uuid,text,text,integer,text,text,text,text) to service_role;

create function public.submit_print_inquiry(p_submission_id uuid,p_body_hash text,p_ip_hash text,p_email_hash text,p_payload jsonb,p_model_id uuid)
returns text language plpgsql security definer set search_path='' as $$
declare model public.custom_print_models%rowtype; outcome text; inquiry_ref uuid;
begin
  if p_payload->>'inquiry_type' is distinct from 'custom_print' then raise exception 'Custom print inquiry required' using errcode='23514'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_submission_id::text,0));
  select * into model from public.custom_print_models m where m.id=p_model_id for update;
  if not found or model.submission_key<>p_submission_id or model.email_hash<>p_email_hash or model.state not in ('ready','attached') or (model.inquiry_id is null and model.expires_at<=now()) then return 'model_missing'; end if;
  outcome:=public.submit_storefront_form(p_submission_id,'inquiry',p_body_hash,p_ip_hash,p_email_hash,p_payload);
  if outcome in ('accepted','replay') then
    select i.id into inquiry_ref from public.inquiries i where i.submission_key=p_submission_id;
    if inquiry_ref is null or (model.inquiry_id is not null and model.inquiry_id<>inquiry_ref) then raise exception 'Model attachment conflict' using errcode='23514'; end if;
    update public.custom_print_models set state='attached',inquiry_id=inquiry_ref where id=p_model_id;
  end if;
  return outcome;
end; $$;
revoke all on function public.submit_print_inquiry(uuid,text,text,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.submit_print_inquiry(uuid,text,text,text,jsonb,uuid) to service_role;

create function public.save_print_estimate(p_inquiry_id uuid,p_expected_version bigint,p_amount_paise bigint,p_lead_time text,p_notes text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare previous public.custom_print_estimates%rowtype; saved public.custom_print_estimates%rowtype;
begin
  if not private.has_staff_role(array['owner','manager']) then raise exception 'Estimate management permission required' using errcode='42501'; end if;
  if p_expected_version is null or p_expected_version<0 or p_amount_paise is null or p_amount_paise not between 1 and 1000000000 or p_lead_time is null or length(btrim(p_lead_time)) not between 1 and 200 or p_notes is null or length(p_notes)>2000 then raise exception 'Invalid estimate' using errcode='23514'; end if;
  perform 1 from public.inquiries i where i.id=p_inquiry_id and i.inquiry_type='custom_print' for update;
  if not found then raise exception 'Inquiry not found' using errcode='P0002'; end if;
  select * into previous from public.custom_print_estimates e where e.inquiry_id=p_inquiry_id;
  if coalesce(previous.row_version,0)<>p_expected_version then raise exception 'Estimate changed; reload before saving' using errcode='40001'; end if;
  insert into public.custom_print_estimates(inquiry_id,amount_paise,lead_time,notes,updated_by)
    values(p_inquiry_id,p_amount_paise,btrim(p_lead_time),btrim(p_notes),auth.uid())
    on conflict(inquiry_id) do update set amount_paise=excluded.amount_paise,lead_time=excluded.lead_time,notes=excluded.notes,row_version=public.custom_print_estimates.row_version+1,updated_by=auth.uid(),updated_at=now()
    returning * into saved;
  insert into public.staff_audit_events(actor_user_id,action,target_id) values(auth.uid(),'inquiry.estimate_saved',p_inquiry_id);
  return to_jsonb(saved);
end; $$;
revoke all on function public.save_print_estimate(uuid,bigint,bigint,text,text) from public,anon,authenticated;
grant execute on function public.save_print_estimate(uuid,bigint,bigint,text,text) to authenticated;

create function public.expire_print_models() returns table(id uuid,storage_path text)
language sql security definer set search_path='' as $$
  with targets as (select m.id from public.custom_print_models m where m.inquiry_id is null and m.expires_at<now() order by m.expires_at limit 20 for update skip locked)
  update public.custom_print_models m set state='expired' from targets t where m.id=t.id returning m.id,m.storage_path;
$$;
revoke all on function public.expire_print_models() from public,anon,authenticated;
grant execute on function public.expire_print_models() to service_role;
