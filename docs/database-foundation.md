# Development database foundation

Historical initial setup record. For the subsequent eight-migration connected implementation, sample seed, current Owner invitations and SMTP interruption, see [connected development](connected-development.md).

Applied and verified on 22 December 2026 against the authorized development project `supbleonuddkfrzqjcdh`. PostgreSQL socket connections reset before authentication in this execution environment, so setup used the project-scoped HTTPS Management API token in the ignored `.env.local`. Credentials and tokens are never printed or committed.

## Created schema

| Purpose | Tables |
| --- | --- |
| Catalog | `collections`, `products`, `product_variants`, `product_media`, `product_variant_media`, `storefront_banners` |
| Customers | `customer_profiles`, `saved_delivery_details` |
| Inquiries and consent | `inquiries`, `newsletter_subscriptions` |
| Staff | `staff_memberships`, `staff_invitations`, `staff_audit_events` |

Supabase owns the existing `auth.users` identity table. An Auth insert creates an empty customer profile; editable user metadata never grants staff access. Profiles and addresses have ownership policies. All 13 public application tables have RLS enabled. Private inquiry and newsletter tables have no shopper read or write grants; future public forms must use validated server operations. Catalog policies and connected adapters remain unfinished, so no public catalog access is enabled by these migrations.

The non-exposed `private` schema contains a migration ledger and a singleton used to serialize staff membership changes. Authenticated users can execute only the specific staff-role helper they need; they cannot read the private tables. Public/schema privileges never allow changing staff membership, accepting invitations, or editing audit history.

## Migration commands

```powershell
npm run db:migrate
npm run db:migrate -- --validate
npm run db:migrate -- --apply
npm run db:check
```

The first command lists migration files without writing. Validation executes missing migrations and rolls them back. Apply uses one transaction and advisory lock, records SHA-256 checksums in `private.app_migrations`, and rejects changed files that have already been applied. Repeating apply leaves completed migrations untouched. These scripts maintain their own ledger; do not mix them with Supabase CLI migration application without first reconciling migration history. Never edit an applied migration; add a forward migration.

The scripts require a local/preview environment, a matching URL/project reference and a project different from the configured production reference. No migration is retried automatically after an uncertain response. Inspect the ledger and schema first. These development commands are not a production deployment procedure.

## Initial Owners and recovery

The two user-approved admin addresses are configured only in local `ADMIN_BOOTSTRAP_EMAILS`. Setup created two pending Owner invitation records; no invitation emails were sent and no Auth identities were manufactured or marked verified.

1. Complete the connected sign-in implementation, then sign in using an approved address and verify the email through Supabase Auth.
2. An authorized database operator runs `npm run db:bootstrap-admins`. It resolves each approved email to its exact, verified Auth user ID before granting Owner membership and accepting the invitation. It rejects ambiguous verified identities and never reactivates a revoked membership. Invitations expire after seven days and expired/revoked invitations require explicit operator review.
3. Enroll and verify MFA. Database staff reads and permission helpers require `aal2` plus an active membership; a plain email sign-in is insufficient. Staff pages/APIs and recent elevated verification still need implementation.

For a locked-out or revoked Owner, use protected operator access, independently verify the intended user's Auth UUID and confirmed email, and recover only that specific membership. Never use editable metadata, a shared account, the first signup, or an unreviewed email list as a recovery rule. In a transaction, select the specific `auth.users.id` and `email_confirmed_at` for review, then insert that UUID's Owner membership or update only that UUID's revoked membership to active Owner. Membership triggers record the change. Restore MFA enrollment through the separately reviewed Auth recovery procedure; do not weaken database assurance policies. This privileged operator procedure is not available to shoppers or ordinary staff sessions.

Membership updates serialize through a database guard. Revoking, deleting or demoting the final active Owner fails; bulk truncation also fails. Staff user IDs cannot be reassigned. A revoked member loses permission on the next policy evaluation. Membership changes append audit rows with safe identifiers and role/status changes; audit updates, deletes and truncation fail. No customer briefs, emails, passwords or tokens are stored in these events.

## Verification and limits

`npm run db:verify` performs the initial foundation checks in a rolled-back transaction. It deliberately requires no activated real Owners so it can test the final-Owner guard without touching their memberships. Run it before Owner activation; use separately scoped regression checks after staff go live.

The actual development run passed: automatic profile creation, metadata self-promotion denial, customer-to-customer read/write isolation, anonymous denial, private inquiry/newsletter denial, `aal1` staff denial, `aal2` Owner/Manager filtering, immediate revocation, final-Owner revocation/demotion/deletion/truncation denial, immutable audit records, positive inquiry quantities, inquiry submission uniqueness and explicit newsletter consent. All synthetic identities, addresses, memberships, inquiries and audit events were rolled back. A second apply confirmed migration idempotency.

These checks use database roles and synthetic JWT claim settings through trusted operator SQL. They verify database policies, not actual email delivery or a browser MFA journey. Both real admin invitations remain pending. The website and admin still run their fixture previews. Connected sessions, operational admin mutations, catalog adapters, form persistence, payment/order/reservation tables, storage workflows and end-to-end acceptance remain separate tracked work. The seed was not executed; no sample catalog was published to the database.
