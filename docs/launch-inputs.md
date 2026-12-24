# Business launch-input record

Status: **partially reviewed; launch record incomplete**. The Owner has supplied real product prices/opening inventory and shipping of INR 99 below INR 499, free at/above INR 499. Those decisions are recorded in owner-catalog-prices.md and shipping-and-offers.md. Remaining specifications, tax/serviceability, policies and operational evidence still need completion in the executable launch record.

The executable record is `src/lib/launch-inputs.ts`. Each entry begins as `null`. An approval must contain the reviewed value or internal document reference, a named approver, ISO approval timestamp and evidence reference. A blank value, approver, timestamp or evidence blocks readiness. Do not store credentials or customer data in this record. Record sensitive supporting evidence in an access-controlled business system and retain only its reference here.

| Record | Required business decisions | Status |
| --- | --- | --- |
| catalog | Actual SKUs, prices, dimensions/units, compatibility, package contents, material/care, variant-specific accurate media, provenance and approval | Pending |
| identity | Owned public domain, merchant identity, approved business/support email and contact details | Pending |
| pricing | Shipping approved: INR 99 below INR 499; free at/above INR 499. Delivery serviceability/PIN rules, dispatch wording and tax treatment still need review | Partial |
| policies | Shipping, cancellation, return/refund, personalization, privacy, security and terms revisions | Pending |
| retention | Profile, purchase/tax, inquiry, consent/suppression, log, export and backup retention; holds; erasure-journal ownership | Pending |
| sender | Owned sending domain, verified DNS, external test recipients, Auth and transactional templates and support reply destination | Pending |
| operations | Named Owner, fulfillment/support coverage, incident contact outside this app, alert/reconciliation owner, backup/restore owner and launch approver | Pending |

Names such as “Owner” in the dashboard identify the role responsible for obtaining approval, not an already assigned person. Production is still blocked when any entry is missing, even if service configuration validates.

Approving these seven inputs is necessary but insufficient for launch. The connected shopper/admin tests, staff MFA, schema compatibility, jobs/webhooks, actual email delivery, security/quality review and restore drill still need recorded evidence. Live smoke transactions and enabling purchases retain their explicit approval gates.

## Environment configuration contract

| Variable | Purpose |
| --- | --- |
| APP_ENV | Explicit local, preview, staging or production identity; required on a hosted deployment |
| APP_ORIGIN | Canonical absolute origin; HTTPS outside local development; no path, credentials or query |
| STOREFRONT_MODE | fixture or connected; fixtures allowed only local/preview |
| PAYMENT_MODE | disabled, test or live; live allowed only production; staging uses test |
| PURCHASES_ENABLED | Separate true/false availability flag, never inferred from a key |
| SUPABASE_PROJECT_REF | Approved project reference, matched to the configured Supabase URL |
| PRODUCTION_SUPABASE_PROJECT_REF | Production identity allowlist; nonproduction cannot use this project |
| COMMERCE_LAUNCH_APPROVAL | Recorded approval reference required for production purchase availability; not an approval by itself |

Connected mode validates required server/public service settings without printing their values. Hosted connected environments require an explicit production reference so project separation can be checked. Custom Supabase domains/local Supabase URL support has not been added; the current contract accepts the approved `https://<ref>.supabase.co` origin only.

`assessReadiness` additionally validates evidence of a protected database environment marker, compatible schema, Auth, mail, webhook and worker setup. There is no connected probe adapter yet, so the running application always reports commerce `not_ready`. No environment boolean supplies fake service evidence. `/api/health` is process liveness only; `/api/ready` responds 503 with a versioned public status. Detailed fixture diagnostics are available through the Owner preview's launch-readiness view, not the public probe.
