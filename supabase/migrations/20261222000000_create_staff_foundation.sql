-- Staff membership is independent of shopper profile fields and JWT metadata.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table private.staff_membership_guard (
  singleton boolean primary key default true check (singleton),
  revision bigint not null default 0
);
insert into private.staff_membership_guard (singleton) values (true);
revoke all on private.staff_membership_guard from public, anon, authenticated, service_role;

create table public.staff_memberships (
  user_id uuid primary key references auth.users(id) on delete restrict,
  role text not null check (role in ('owner', 'manager', 'support')),
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.staff_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email)) and length(email) between 3 and 320 and position('@' in email) > 1),
  role text not null check (role in ('owner', 'manager', 'support')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete restrict,
  revoked_at timestamptz,
  constraint staff_invitation_acceptance check ((accepted_at is null) = (accepted_by is null)),
  constraint staff_invitation_expiry check (expires_at > created_at)
);

create table public.staff_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  subject_user_id uuid,
  action text not null check (length(action) between 1 and 100),
  target_id uuid not null,
  role_before text,
  role_after text,
  status_before text,
  status_after text,
  correlation_id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create index staff_audit_events_created_idx on public.staff_audit_events(created_at desc, id);
create index staff_memberships_active_role_idx on public.staff_memberships(role) where status = 'active';

alter table public.staff_memberships enable row level security;
alter table public.staff_invitations enable row level security;
alter table public.staff_audit_events enable row level security;
revoke all on public.staff_memberships, public.staff_invitations, public.staff_audit_events from public, anon, authenticated, service_role;
grant select on public.staff_memberships, public.staff_invitations, public.staff_audit_events to authenticated;
grant select, insert, update, delete on public.staff_memberships, public.staff_invitations to service_role;
grant select, insert on public.staff_audit_events to service_role;

create function private.has_staff_role(allowed_roles text[])
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.jwt()->>'aal') = 'aal2', false)
    and exists (select 1 from public.staff_memberships
      where user_id = (select auth.uid()) and status = 'active' and role = any(allowed_roles));
$$;
revoke all on function private.has_staff_role(text[]) from public, anon, authenticated;
grant execute on function private.has_staff_role(text[]) to authenticated;

create policy staff_memberships_read on public.staff_memberships for select to authenticated
  using (((select auth.jwt()->>'aal') = 'aal2' and user_id = (select auth.uid()))
    or (select private.has_staff_role(array['owner'])));
create policy staff_invitations_owner_read on public.staff_invitations for select to authenticated
  using ((select private.has_staff_role(array['owner'])));
create policy staff_audit_owner_read on public.staff_audit_events for select to authenticated
  using ((select private.has_staff_role(array['owner'])));

create function private.guard_staff_membership()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'TRUNCATE' then
    raise exception 'Staff membership cannot be truncated' using errcode = '23514';
  end if;
  -- Updating this singleton serializes changes, including at stricter isolation.
  update private.staff_membership_guard set revision = revision + 1 where singleton;
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then
    raise exception 'Staff identity cannot be reassigned' using errcode = '23514';
  end if;
  if tg_op in ('UPDATE', 'DELETE') and old.role = 'owner' and old.status = 'active' then
    if tg_op = 'DELETE' or new.role <> 'owner' or new.status <> 'active' then
      if not exists (select 1 from public.staff_memberships
          where role = 'owner' and status = 'active' and user_id <> old.user_id) then
        raise exception 'The final active Owner cannot be removed' using errcode = '23514';
      end if;
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function private.guard_staff_membership() from public, anon, authenticated, service_role;
create trigger staff_memberships_guard before insert or update or delete on public.staff_memberships
  for each row execute function private.guard_staff_membership();
create trigger staff_memberships_no_truncate before truncate on public.staff_memberships
  for each statement execute function private.guard_staff_membership();
create trigger staff_memberships_touch_updated_at before update on public.staff_memberships
  for each row execute function public.touch_updated_at();

create function private.audit_staff_membership()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.staff_audit_events (
    actor_user_id, subject_user_id, action, target_id,
    role_before, role_after, status_before, status_after
  ) values (
    auth.uid(), case when tg_op = 'DELETE' then old.user_id else new.user_id end,
    'staff.' || lower(tg_op), case when tg_op = 'DELETE' then old.user_id else new.user_id end,
    case when tg_op <> 'INSERT' then old.role end,
    case when tg_op <> 'DELETE' then new.role end,
    case when tg_op <> 'INSERT' then old.status end,
    case when tg_op <> 'DELETE' then new.status end
  );
  return null;
end;
$$;
revoke all on function private.audit_staff_membership() from public, anon, authenticated, service_role;
create trigger staff_memberships_audit after insert or update or delete on public.staff_memberships
  for each row execute function private.audit_staff_membership();

create function private.reject_audit_mutation()
returns trigger language plpgsql set search_path = ''
as $$ begin raise exception 'Audit events are append-only' using errcode = '23514'; end; $$;
revoke all on function private.reject_audit_mutation() from public, anon, authenticated, service_role;
create trigger staff_audit_events_immutable before update or delete or truncate on public.staff_audit_events
  for each statement execute function private.reject_audit_mutation();

create function private.create_customer_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.customer_profiles(user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function private.create_customer_profile() from public, anon, authenticated, service_role;
create trigger auth_user_create_customer_profile after insert on auth.users
  for each row execute function private.create_customer_profile();
insert into public.customer_profiles(user_id) select id from auth.users on conflict (user_id) do nothing;

-- Customer ownership policies are defined by the earlier account migration.
revoke all on public.customer_profiles, public.saved_delivery_details from public, anon;
revoke truncate, references, trigger on public.customer_profiles, public.saved_delivery_details from authenticated;
