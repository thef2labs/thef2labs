import { query, sqlLiteral } from "./supabase-management.mjs";

try {
  const emails = [...new Set((process.env.ADMIN_BOOTSTRAP_EMAILS ?? "").split(",").map(email => email.trim().toLowerCase()).filter(Boolean))];
  if (!emails.length || emails.length > 10 || emails.some(email => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320)) {
    throw new Error("Set ADMIN_BOOTSTRAP_EMAILS to the explicitly approved admin addresses (maximum 10).");
  }
  const values = emails.map(email => `(${sqlLiteral(email)})`).join(",");
  // Operator-only: resolve each approved, verified email to its exact Auth UUID.
  // Invites do not send mail, create Auth identities, or promote public signups.
  await query(`
    begin;
    select pg_advisory_xact_lock(26221223);
    do $bootstrap$
    declare requested record; account_id uuid; invitation public.staff_invitations%rowtype;
    begin
      for requested in select email from (values ${values}) as approved(email) loop
        if (select count(*) from auth.users where lower(email) = requested.email and email_confirmed_at is not null) > 1 then
          raise exception 'Ambiguous verified Auth identity; resolve manually';
        end if;
        insert into public.staff_invitations(email, role) values (requested.email, 'owner')
          on conflict (email) do nothing;
        select * into invitation from public.staff_invitations where email = requested.email for update;
        select id into account_id from auth.users
          where lower(email) = requested.email and email_confirmed_at is not null;
        if account_id is not null and invitation.role = 'owner' and invitation.revoked_at is null
            and invitation.accepted_at is null and invitation.expires_at > now()
            and not exists (select 1 from public.staff_memberships where user_id = account_id) then
          insert into public.staff_memberships(user_id, role) values (account_id, 'owner');
          update public.staff_invitations set accepted_by = account_id, accepted_at = now() where id = invitation.id;
        end if;
      end loop;
    end;
    $bootstrap$;
    commit;
  `, { readOnly: false });
  console.table(await query(`
    select count(*) filter (where accepted_at is null and revoked_at is null and expires_at > now())::int as pending,
      count(*) filter (where accepted_at is not null)::int as accepted
    from public.staff_invitations where email in (${emails.map(sqlLiteral).join(",")})
  `));
  console.log("Approved admin bootstrap processed. Pending users must verify their email before an operator reruns this command. MFA is required for staff data access.");
} catch (error) { console.error(error.message); process.exitCode = 1; }
