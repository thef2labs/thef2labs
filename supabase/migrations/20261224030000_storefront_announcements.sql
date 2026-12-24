-- One optional campaign at a time. Starts disabled; no offer or discount is invented.
create table public.announcement_images (
  id uuid primary key,
  storage_path text not null unique,
  content_hash text not null check(content_hash ~ '^[a-f0-9]{64}$'),
  byte_size integer not null check(byte_size between 1 and 10485760),
  width integer not null check(width>0), height integer not null check(height>0 and width::bigint*height<=24000000),
  ready boolean not null default false, created_by uuid not null, created_at timestamptz not null default now()
);
alter table public.announcement_images enable row level security;
revoke all on public.announcement_images from public,anon,authenticated,service_role;
grant select on public.announcement_images to authenticated;
grant select,insert,update on public.announcement_images to service_role;
create policy announcement_images_staff_read on public.announcement_images for select to authenticated
  using ((select private.has_staff_role(array['owner','manager'])));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('announcement-media','announcement-media',false,10485760,array['image/webp']) on conflict(id) do nothing;

create table public.storefront_announcement_settings (
  id uuid primary key default '7d81b9b1-ea3b-4fbc-85ec-861334173700'
    check(id='7d81b9b1-ea3b-4fbc-85ec-861334173700'),
  message text not null default '' check(length(message)<=160),
  link_label text not null default '' check(length(link_label)<=40),
  link_path text not null default '' check(length(link_path)<=200),
  placement text not null default 'bar' check(placement in('bar','popup')),
  enabled boolean not null default false,
  starts_at timestamptz, ends_at timestamptz,
  image_id uuid references public.announcement_images(id),
  image_alt text not null default '' check(length(image_alt)<=160),
  row_version bigint not null default 1,
  updated_at timestamptz not null default now(), updated_by uuid,
  check(not enabled or length(btrim(message))>0),
  check((link_label='')=(link_path='')),
  check(link_path='' or link_path ~ '^(/|/(collections(/[a-z0-9]+(-[a-z0-9]+)*)?|products/[a-z0-9]+(-[a-z0-9]+)*|contact|bulk-order|about|blog(/[a-z0-9]+(-[a-z0-9]+)*)?))$'),
  check(starts_at is null or ends_at is null or ends_at>starts_at),
  check(image_id is null or length(btrim(image_alt))>0)
);
insert into public.storefront_announcement_settings default values;
alter table public.storefront_announcement_settings enable row level security;
revoke all on public.storefront_announcement_settings from public,anon,authenticated,service_role;
grant select on public.storefront_announcement_settings to authenticated;
create policy announcement_staff_read on public.storefront_announcement_settings for select to authenticated
  using ((select private.has_staff_role(array['owner','manager'])));

-- Only the currently visible campaign is public. Future/disabled copy stays private.
create view public.storefront_announcement with (security_barrier=true) as
  select a.id,a.message,a.link_label,a.link_path,a.placement,a.ends_at,a.image_alt,a.row_version,
    case when a.image_id is not null then '/media/announcements/'||a.image_id::text||'.webp' else null end as image_url
  from public.storefront_announcement_settings a
  where a.enabled and (a.starts_at is null or a.starts_at<=now()) and (a.ends_at is null or a.ends_at>now())
    and (a.image_id is null or exists(select 1 from public.announcement_images i where i.id=a.image_id and i.ready));
revoke all on public.storefront_announcement from public,anon,authenticated,service_role;
grant select on public.storefront_announcement to anon,authenticated;

create function public.admin_save_announcement(p_request_id uuid,p_expected_version bigint,p_settings jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.storefront_announcement_settings%rowtype; v_input jsonb; v_previous jsonb; v_result jsonb;
begin
  -- Serialize authorization with staff revocations and enforce MFA in the database too.
  perform 1 from private.staff_membership_guard g where g.singleton for update;
  perform private.require_admin(array['owner','manager']);
  v_input:=jsonb_build_object('version',p_expected_version,'settings',p_settings);
  v_previous:=private.admin_replay(p_request_id,'announcement.save',v_input);
  if v_previous is not null then return v_previous; end if;
  if jsonb_typeof(p_settings)<>'object' or jsonb_typeof(p_settings->'enabled') is distinct from 'boolean'
    or not(p_settings ?& array['message','link_label','link_path','placement','starts_at','ends_at','image_id','image_alt'])
    or exists(select 1 from jsonb_each(p_settings) e where e.key in('message','link_label','link_path','placement','image_alt') and jsonb_typeof(e.value)<>'string') then
    raise exception 'Check announcement fields' using errcode='23514';
  end if;
  select * into v from public.storefront_announcement_settings for update;
  if v.row_version is distinct from p_expected_version then raise exception 'Announcement changed' using errcode='40001'; end if;
  if p_settings->>'image_id' is not null and not exists(select 1 from public.announcement_images i where i.id=(p_settings->>'image_id')::uuid and i.ready) then
    raise exception 'Announcement image is not ready' using errcode='23514';
  end if;
  update public.storefront_announcement_settings set
    message=btrim(p_settings->>'message'),link_label=btrim(p_settings->>'link_label'),link_path=btrim(p_settings->>'link_path'),
    placement=p_settings->>'placement',enabled=(p_settings->>'enabled')::boolean,
    starts_at=(p_settings->>'starts_at')::timestamptz,ends_at=(p_settings->>'ends_at')::timestamptz,
    image_id=(p_settings->>'image_id')::uuid,image_alt=btrim(p_settings->>'image_alt'),
    row_version=row_version+1,updated_at=now(),updated_by=auth.uid() returning * into v;
  v_result:=jsonb_build_object('id',v.id,'row_version',v.row_version);
  perform private.admin_audit('announcement.saved',v.id,p_request_id,jsonb_build_object('enabled',v.enabled,'placement',v.placement,'version',v.row_version));
  return private.admin_finish(p_request_id,'announcement.save',v_input,v_result);
end; $$;
revoke all on function public.admin_save_announcement(uuid,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.admin_save_announcement(uuid,bigint,jsonb) to authenticated;
