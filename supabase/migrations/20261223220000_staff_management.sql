-- Small Owner-only staff directory and mutations. Existing RLS, MFA and the
-- serialized last-Owner trigger remain the authority for operational access.
alter table public.staff_memberships add column row_version bigint not null default 1;
alter table public.staff_invitations add column row_version bigint not null default 1;
create function private.bump_staff_version() returns trigger language plpgsql set search_path='' as $$
begin new.row_version:=old.row_version+1; return new; end; $$;
revoke all on function private.bump_staff_version() from public,anon,authenticated,service_role;
create trigger staff_member_version before update on public.staff_memberships for each row execute function private.bump_staff_version();
create trigger staff_invitation_version before update on public.staff_invitations for each row execute function private.bump_staff_version();

create function public.admin_staff_directory() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_members jsonb; v_invites jsonb;
begin
  perform private.require_admin(array['owner']);
  select coalesce(jsonb_agg(jsonb_build_object('id',m.user_id,'email',u.email,
    'name',coalesce(p.full_name,''),'role',m.role,'version',m.row_version) order by lower(u.email)),'[]'::jsonb)
    into v_members from public.staff_memberships m join auth.users u on u.id=m.user_id
    left join public.customer_profiles p on p.user_id=m.user_id where m.status='active';
  select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'email',i.email,'role',i.role,
    'version',i.row_version,'expiresAt',i.expires_at,'expired',i.expires_at<=now()) order by i.created_at desc),'[]'::jsonb)
    into v_invites from public.staff_invitations i where i.accepted_at is null and i.revoked_at is null;
  return jsonb_build_object('members',v_members,'invitations',v_invites);
end; $$;

create function public.admin_manage_staff(p_request_id uuid,p_action text,p_target_id uuid default null,
  p_email text default null,p_role text default null,p_expected_version bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_input jsonb; v_result jsonb; v_previous jsonb; v_email text; v_user uuid;
  v_member public.staff_memberships%rowtype; v_invite public.staff_invitations%rowtype;
begin
  -- Acquire the same guard before reading authorization or locking any target.
  -- Concurrent removal of the acting Owner therefore fails closed here.
  perform 1 from private.staff_membership_guard g where g.singleton for update;
  perform private.require_admin(array['owner']);
  v_email:=lower(btrim(p_email));
  v_input:=jsonb_build_object('action',p_action,'target',p_target_id,'email',v_email,'role',p_role,'version',p_expected_version);
  v_previous:=private.admin_replay(p_request_id,'staff.manage',v_input);
  if v_previous is not null then return v_previous; end if;
  if p_action='invite' then
    if v_email is null or length(v_email)>254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
       or p_role is null or p_role not in ('owner','manager','support') then
      raise exception 'Enter a valid email and staff role' using errcode='23514';
    end if;
    if (select count(*) from auth.users u where lower(u.email)=v_email and u.email_confirmed_at is not null)>1 then
      raise exception 'Email matches more than one account' using errcode='23514';
    end if;
    select u.id into v_user from auth.users u where lower(u.email)=v_email and u.email_confirmed_at is not null;
    if v_user is not null and exists(select 1 from public.staff_memberships m where m.user_id=v_user and m.status='active') then
      raise exception 'This person already has staff access' using errcode='23514';
    end if;
    insert into public.staff_invitations(email,role) values(v_email,p_role)
      on conflict(email) do update set role=excluded.role,expires_at=now()+interval '7 days',
        accepted_at=null,accepted_by=null,revoked_at=null returning * into v_invite;
    if v_user is not null then
      insert into public.staff_memberships(user_id,role,status) values(v_user,p_role,'active')
        on conflict(user_id) do update set role=excluded.role,status='active';
      update public.staff_invitations set accepted_at=now(),accepted_by=v_user where id=v_invite.id;
    end if;
    v_result:=jsonb_build_object('status',case when v_user is null then 'pending' else 'active' end);
    perform private.admin_audit('staff.invited',v_invite.id,p_request_id,jsonb_build_object('role',p_role,'status',v_result->>'status'));
  elsif p_action in ('role','revoke') then
    if p_target_id=auth.uid() then raise exception 'You cannot change your own staff access' using errcode='23514'; end if;
    select * into v_member from public.staff_memberships m where m.user_id=p_target_id for update;
    if not found or v_member.status<>'active' or v_member.row_version is distinct from p_expected_version then
      raise exception 'Staff record changed' using errcode='40001';
    end if;
    if p_action='role' then
      if p_role is null or p_role not in ('owner','manager','support') then raise exception 'Enter a valid email and staff role' using errcode='23514'; end if;
      update public.staff_memberships set role=p_role where user_id=p_target_id;
    else
      update public.staff_memberships set status='revoked' where user_id=p_target_id;
      update public.staff_invitations set revoked_at=now() where revoked_at is null and
        (accepted_by=p_target_id or email=(select lower(u.email) from auth.users u where u.id=p_target_id));
    end if;
    v_result:=jsonb_build_object('status','saved');
  elsif p_action='cancel_invite' then
    select * into v_invite from public.staff_invitations i where i.id=p_target_id for update;
    if not found or v_invite.accepted_at is not null or v_invite.revoked_at is not null or v_invite.row_version is distinct from p_expected_version then
      raise exception 'Staff record changed' using errcode='40001';
    end if;
    update public.staff_invitations set revoked_at=now() where id=p_target_id;
    perform private.admin_audit('staff.invitation_cancelled',p_target_id,p_request_id);
    v_result:=jsonb_build_object('status','cancelled');
  else raise exception 'Unknown staff action' using errcode='23514';
  end if;
  return private.admin_finish(p_request_id,'staff.manage',v_input,v_result);
end; $$;

-- Only an exact, currently verified Auth email can claim an Owner-approved,
-- unexpired invitation. This grants membership, never aal2 or an MFA bypass.
create function public.accept_staff_invitation() returns boolean language plpgsql security definer set search_path='' as $$
declare v_email text; v_invite public.staff_invitations%rowtype;
begin
  if auth.uid() is null then return false; end if;
  select lower(u.email) into v_email from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null;
  if v_email is null or not exists(select 1 from public.staff_invitations i where i.email=v_email and i.accepted_at is null and i.revoked_at is null and i.expires_at>now()) then return false; end if;
  perform 1 from private.staff_membership_guard g where g.singleton for update;
  select * into v_invite from public.staff_invitations i where i.email=v_email
    and i.accepted_at is null and i.revoked_at is null and i.expires_at>now() for update;
  if not found then return false; end if;
  insert into public.staff_memberships(user_id,role,status) values(auth.uid(),v_invite.role,'active')
    on conflict(user_id) do update set role=excluded.role,status='active' where staff_memberships.status='revoked';
  if not found then return false; end if;
  update public.staff_invitations set accepted_at=now(),accepted_by=auth.uid() where id=v_invite.id;
  perform private.admin_audit('staff.invitation_accepted',v_invite.id,gen_random_uuid());
  return true;
end; $$;
revoke all on function public.admin_staff_directory(),public.admin_manage_staff(uuid,text,uuid,text,text,bigint),public.accept_staff_invitation() from public,anon,authenticated,service_role;
grant execute on function public.admin_staff_directory(),public.admin_manage_staff(uuid,text,uuid,text,text,bigint),public.accept_staff_invitation() to authenticated;
