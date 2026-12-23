# Design

## Context

See proposal.md for intent. This is an incremental production phase for the existing app, not a second storefront implementation.

### What exists and what still needs work

Read-only inspection of the source, migration, tests, and `docs/verification.md` found:

| Area | Current evidence | Required before launch |
| --- | --- | --- |
| Storefront | Responsive fixture pages and shopping interactions; earlier recorded 13 unit and 13 browser checks | Final content/media, deeper accessibility/zoom review, performance and discovery checks |
| Product data | Six static products in `src/lib/catalog.ts`; generic dimensions and illustrative compatibility; studio scenes reused as product alternates | Connected catalog, approved SKU-specific specifications, valid variant imagery and delivery information |
| Customer/checkout | Browser preview account, no verified session; demonstration orders in session storage | Real Auth, owner-protected profiles/orders, server totals, stock reservation and verified test payment |
| Forms | `/api/demo` validates but explicitly does not persist/send | Durable inquiries/subscriptions, abuse controls, reliable receipt communication |
| Admin | No `/admin` routes or operational services | Staff permissions/MFA and the workspaces below |
| Database | One prepared catalog/inquiries migration with RLS enabled but no public policies | Forward migrations, tested policies, connected schema and operational tables |
| Production | `src/instrumentation.ts` deliberately rejects connected mode; environment validation accepts only test payment keys | Explicit application/payment modes, verified readiness, live activation gate, deploy/recovery operation |
| Source/release | No Git metadata was present during inspection | Version history, reviewed CI, staged releases and rollback |

These are source findings and prior recorded test results, not a new security audit or new performance measurement. Planning runs no application tests, provisions no services, and changes no implementation.

### Relationship to existing changes

- `overhaul-f2-labs-storefront` owns the seven existing shopper capabilities and their incomplete connected-service work. Its tasks 7.1–7.4, 7.6–7.7, sections 8–9, and remaining acceptance tasks are dependencies, not completed work.
- This change owns the six production capabilities in proposal.md. Its task list first closes the connected prerequisites under their original checklist, then adds administration and operations. Mark the original tasks only after their specified evidence exists; never count fixture tests as connected acceptance.
- This change is authoritative for `store-admin`, superseding the older unimplemented three-requirement admin delta in `build-nextjs-ecommerce-storefront`. Reconcile the legacy change before archive so its overlapping ADDED deltas are not published again. Keep both existing artifacts intact during this planning invocation.
- The earlier test-only/payment-deployment non-goals apply to that earlier implementation phase. This new phase explicitly plans controlled live commerce and deployment. No prior task automatically authorizes a live transaction.

## Goals / Non-Goals

**Goals:** operate an India/INR, single-merchant, prepaid, stock-backed F2 Labs store with trustworthy administration, bounded financial workflows, recoverable data, and clear launch evidence. Preserve useful storefront work and route identity.

**Non-Goals:** international/COD checkout, marketplace payouts, an ERP, automated purchasing of carrier labels, automated custom-print quoting, marketing campaign broadcasting, customer reviews, loyalty points, or forecasting. Manual carrier tracking, internal inquiry follow-up, and provider-dashboard dispute handling are sufficient for the initial release. Policy and tax settings require business review; the software does not invent them.

## Decisions

### 1. Keep a modular application with server-owned domain services

Retain Next.js App Router and TypeScript. Separate catalog, inventory, order, refund, inquiry, content, notification, and staff services from route/UI code. Both shopper actions and admin actions invoke these services; neither bypasses their invariants. Keep browser components small and pass allowlisted data rather than importing a fixture catalog into connected client bundles.

Use Supabase PostgreSQL/Auth/Storage as planned. Use Vercel as the proposed managed Next.js host, Resend as the proposed email adapter (SMTP for Auth and API for transactional messages), and Sentry or equivalent configured error monitoring. Provider boundaries remain typed so a provider replacement does not alter the business state machine. Provider plans and account setup are launch inputs, not assumed purchases.

```mermaid
flowchart LR
  Customer[Customer storefront] --> App[Next.js server services]
  Staff[Staff admin with MFA] --> App
  App --> Auth[Supabase Auth]
  App --> DB[(Postgres and row policies)]
  App --> Media[Approved media storage]
  App --> Pay[Razorpay orders and refunds]
  Pay --> Inbox[Verified webhook inbox]
  Inbox --> DB
  DB --> Jobs[Durable job workers]
  Jobs --> Pay
  Jobs --> Email[Transactional email]
  App --> Monitor[Redacted monitoring]
  Jobs --> Monitor
```

**Alternative:** a separate custom admin API/microservice stack. Rejected for initial launch because the shared database invariants and existing application are small enough to maintain together. The public and admin interfaces still have independent permission boundaries.

### 2. Make environments and commerce availability explicit

Use separate concerns rather than inferring business behavior from `NODE_ENV` or a key prefix:

| Setting | Local/preview | Staging | Production |
| --- | --- | --- | --- |
| Application identity | `local` / `preview` | `staging` | `production` |
| Store data mode | Fixture or isolated connected development | Connected staging only | Connected production only |
| Payment mode | Disabled/test | Test only | Disabled until approval, then live |
| Database/Auth/Storage | Local or development resources | Dedicated staging project | Dedicated production project |
| Email | Preview sink or approved test recipients | Test recipients/isolated sending configuration | Verified F2 Labs sender and real recipients |
| Discovery | No indexing | No indexing; reviewer access | Public catalog indexing; private routes excluded |

Set application identity, approved resource IDs, canonical origin, provider mode, and secret references through deployment configuration. Validate the actual Supabase project identity against a protected environment marker; do not equate a successful connection with the correct environment. Reject live keys in nonproduction. Production rejects fixture routes, seed products, sample account/order handlers, and demonstration success paths.

A production-shaped deployment initially has purchases disabled. Readiness must verify schema version, settings revision, Auth/sending configuration, and worker/webhook setup. A successful build or listening socket is insufficient. Serve useful maintenance/unavailable states rather than the current generic connected-mode rejection once real adapters are ready.

Use separate staging and production hosting projects to reduce accidental variable reuse. Review the actual hosting deployment target, not only the Git branch: Vercel documents that a new project's first deployment uses its Production environment. Keep production resource credentials and domain promotion unavailable until their gate passes. [Vercel environments](https://vercel.com/docs/deployments/environments)

Staging reviewer access must not block signed webhook tests. Protect reviewer routes at the application boundary while allowing only health probes and the verified webhook ingress to be reached without reviewer login; admin/customer authorization still applies. Never disable all protection to work around webhook delivery.

**Alternative:** one database and a boolean `isTest` field. Rejected because a missed predicate could expose customer data or mix real and simulated money.

### 3. Improve the existing customer experience before adding more decoration

| Current limitation | Planned improvement | Acceptance evidence |
| --- | --- | --- |
| Hero/studio imagery reused in several roles | Distinct, reviewed hero, lifestyle, studio, and SKU media; remove redundant section if suitable material is missing | Desktop/phone page review with final manifest |
| Generic sample dimensions/compatibility and uncertain colors | Required dimensions with units, compatibility, package contents, material/care; variant-image mapping and honest missing-image label | Catalog publish validation plus shopper review |
| Similar large panels and repeated calls to action | One primary shopping CTA, concise secondary studio/bulk actions, reviewed spacing/type and section pacing | Approved route screenshots at five widths |
| Phone contact form follows a large image stack | Put the form first or use a compact image treatment on phones | Heading and first field within 390×844 initial viewport |
| Delivery/returns/fees exist as draft concepts | PIN-code serviceability, approved dispatch/return/personalization conditions, explicit tax/delivery breakdown | Address-change and stale-total scenarios |
| Only fixture data/load behavior has been tested | Connected loading, empty, error, retry, unavailable and payment-review states | Staging fault tests with inputs/cart preserved |
| Metadata and accessibility checks are incomplete | Canonical/structured metadata, full keyboard/screen-reader review, real zoom and performance measurement | Recorded release evidence, not inferred from a passing build |

Final product imagery may be approved photography or accurate approved renders; it must represent the purchasable item. Keep original vector identity assets where approved. Do not remove a concept label while leaving an inaccurate image/specification behind. Do not add fake reviews, statistics, discounts, or dispatch guarantees.

**Alternative:** another wholesale theme rewrite. Rejected because the remaining problems are product accuracy, flow priority, connected-state handling, and measurable quality rather than a missing visual scaffold.

### 4. Build an operations-oriented admin workspace

Admin uses the F2 Labs tokens with a compact sidebar, top context bar, environment badge, breadcrumbs, filters, tables, detail panels, and restrained status colors. It shares accessible primitives but does not inherit storefront hero layouts. Desktop tables paginate on the server; phones use a collapsed menu and stacked summaries, with keyboard-accessible table scrolling only where necessary.

| Route | Main view | Key actions |
| --- | --- | --- |
| `/admin` | Date-filtered KPI cards, unfulfilled/low-stock/inquiry queues, exception list | Drill into filtered operational lists |
| `/admin/products` | Search, collection/status/stock filters, SKU summaries | Create draft, edit, publish, archive |
| `/admin/products/[id]` | Content, variants, prices, personalization, media, readiness checklist, revisions | Validate/preview/publish; reject stale edits |
| `/admin/inventory` | SKU sellable/available/reserved balances and ledger | Reasoned adjustment; low-stock threshold |
| `/admin/orders` | Reference/customer search, payment/fulfillment/exception filters | Open work item; paginated export if permitted |
| `/admin/orders/[id]` | Immutable items/address/totals, payment/fulfillment/refund timeline, staff notes | Fulfill, record tracking, evaluate cancellation/return; Owner refund action |
| `/admin/inquiries` | Type, status, assignee, created date | Assign, update status, record follow-up |
| `/admin/content` | Page/article/policy revisions, approval and preview | Publish/restore reviewed revision |
| `/admin/customers` | Minimal customer/service context and consent state | Limited support view; Owner-authorized privacy request handling |
| `/admin/communications` | Outbox/delivery failures and permitted resends | Inspect safe diagnostics, retry or reconcile |
| `/admin/settings` | Business identity, fee/serviceability/policy revisions, purchase availability | Owner publish/disable controls; safe service health, never secret values |
| `/admin/staff`, `/admin/audit` | Memberships/MFA state and append-only events | Owner access changes; permission-filtered history |

**Permissions are a server contract:**

| Action | Owner | Manager | Support |
| --- | --- | --- | --- |
| Operational overview/orders | Full | Operational view | Support-focused view; no financial KPI aggregation |
| Catalog/media/publication and inventory | Yes | Yes | No |
| Fulfillment/tracking, approve cancellations/returns | Yes | Yes | No; can record/request review |
| Inquiry assignment/status/internal notes | Yes | Yes | Yes |
| Customer service context/order status | Yes | Yes, as needed | Minimal/masked lists; approved detail fields only |
| Content/article publication | Yes | Yes | No |
| Refund initiation | Yes with recent MFA | No | No |
| Sensitive customer exports/deletion processing | Yes with recent MFA | No | No |
| Staff roles, fee/policy settings, purchase controls | Yes with recent MFA | No | No |
| Audit | All permitted history | Operational history | Own/support-relevant history |

Bootstrap the first Owner through a protected operator procedure targeting a specific verified Auth user ID. Never promote the first public signup automatically. Store membership and permission state in protected tables; do not trust editable profile metadata. Check active membership plus validated MFA assurance on every privileged service call and relevant database policy. Require fresh verification (within 10 minutes) for elevated actions. Role revocation applies on the next privileged request, not only after a JWT expires. Prevent final-Owner removal and document recovery.

Dashboard definitions: captured collections include delivery/tax; refunds count verified processed refunds; net collections equal captures minus processed refunds in the selected event period and can be negative. They are not profit or settlement balance. Paid-order count uses first verified capture. Use Asia/Kolkata calendar boundaries converted to half-open UTC intervals. Show refresh time and error states; exclude staging/demo data structurally through environment separation. Support sees work queues, not restricted financial aggregates.

**Alternative:** one all-powerful shared admin login or UI-only role checks. Rejected because access needs accountability, immediate revocation, and different operational permissions.

### 5. Extend the prepared schema with domain invariants

Use versioned forward migrations, constraints, generated types, row policies, indexes, and transactional database functions. Keep initial migration/seed files reproducible. All mutation paths use the same domain service and row-version conflict checks; validate before privileged operations and return safe domain errors.

| Data area | Model additions |
| --- | --- |
| Staff | Membership, role, status, invitation metadata; protected Owner bootstrap and MFA checks |
| Catalog/media | Revisions, publish readiness, specification fields, compare-at/surcharges, variant media, provenance/approval, unique slugs/SKUs |
| Inventory | Existing stock/reservation foundation plus append-only movement ledger, reasons, linked order/return, optimistic revision |
| Order operations | Shipment events, cancellation requests, return/disposition records, immutable item/address/fee snapshots |
| Financial operations | Refund intents, provider references/evidence, request/event uniqueness, reconciliation exceptions; payment/refund/fulfillment states separate |
| Content/settings | Reviewed draft/published versions, actor/approval times, active revision, fee/serviceability policy configuration |
| Inquiries | Assignment, type/status history, structured brief metadata, staff-only notes |
| Communications/jobs | Domain-event outbox, delivery attempts, durable work records, dedupe key, lease, retry/next-run state |
| Privacy | Export/deletion requests, private download references, retention rules/holds, consent/suppression history |
| Audit | Actor ID/role, target/action, timestamp/result, correlation reference, redacted change summary; no staff update/delete policy |

Keep soft archive/publication separate from deletion. A price/spec change must not mutate prior order items. Shared public catalog queries expose only approved active fields. Private account/admin requests opt out of shared caching, and no privileged key is emitted to a client bundle. Invalidate relevant catalog/content caches after successful publication; checkout always revalidates price, stock, and fee revision on the server.

For media uploads accept JPEG/PNG/WebP, up to 10MB and 24 megapixels initially; verify actual content, re-encode, remove metadata, and reject uploaded SVG/HTML/executable content. Trusted repository vector identity assets remain separate. Draft uploads stay private. Publish immutable, versioned approved image objects; do not overwrite an object referenced by an order snapshot. Remove orphan uploads only through a recorded retention job.

**Alternative:** give the admin browser a service-role key or edit tables directly. Rejected because it bypasses validation, staff permissions, inventory/order atomicity, and audit history.

### 6. Treat operations and financial effects as explicit state machines

Reuse the earlier connected checkout's authoritative paise totals, 15-minute stock reservation, captured-payment verification, and immutable order snapshots. Add these independent operational states:

| Dimension | Initial states and constraints |
| --- | --- |
| Payment | Pending, authorized, captured, failed, payment-review; trusted evidence controls changes |
| Fulfillment | Unfulfilled → processing → packed → shipped → delivered; cancellation/holds block invalid transitions |
| Cancellation | Requested → accepted/rejected; acceptance stops unshipped fulfillment, not a statement of refunded funds |
| Refund | Requested → dispatching → pending → processed/failed; uncertain outcome enters review and reserves the uncertain refundable amount |
| Return | Requested → approved/rejected → received → inspected → closed; disposition/restock is a separate decision |

Lock the current order/refund balance when approving sensitive actions. Refundable amount is captured value minus both processed and in-flight refund commitments. One local intent key must identify each monetary request. If the provider supports idempotency for the chosen endpoint, pass the same key on allowed retries; confirm the current endpoint contract during implementation. If a response is ambiguous, query/reconcile provider evidence and require review where no unique match can be established. Never issue a fresh refund merely because a timeout occurred.

Restock is an explicit once-only inventory movement linked to the cancellation/return and condition decision. A refunded or personalized item is not automatically resellable. Shipments require validated carrier/reference and optional HTTPS URL. Do not allow dispatch of unpaid, cancelled, or payment-review orders. Staff notes remain internal. Customer-visible tracking requires account ownership.

Verify webhook raw-body signatures before durable inbox insertion; deduplicate provider event IDs and process asynchronously. Handle out-of-order and late capture/refund evidence, and periodically reconcile unresolved operations even when webhooks are absent. Razorpay documents duplicate/reordered delivery and retries, so a callback alone is insufficient recovery. [Webhook guidance](https://razorpay.com/docs/webhooks/best-practices), [integration sequence](https://razorpay.com/docs/payments/server-integration/nodejs/integration-steps)

**Alternative:** editable order status fields and immediate optimistic refund success. Rejected because operational intent is different from verified money movement.

### 7. Use a durable outbox and bounded background workers

Commit business changes and their notification/job intents in the same database transaction. Claim work with atomic leases, process bounded batches, and retain attempts, provider references, and failure/uncertain states. Use a one-minute scheduler with a protected worker entry point; choose batch duration below the host's execution limit. Never rely on an in-process interval or a background promise after an HTTP response.

Initial retry schedule: 1, 5, 15, 60, and 180 minutes, then review; monetary operations follow their stricter uncertain-outcome policy. Alert on critical-job age over five minutes. Expiry/reconciliation must remain effective without the storefront being visited. Workers are designed for repeated/concurrent invocation.

Use one approved sender domain with a dedicated transactional subdomain; configure Auth SMTP and branded six-digit email-code templates. Supabase's default sender is not appropriate for public production delivery; verify external-recipient delivery and intended limits using the configured provider. [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp.md) The proposed Resend adapter requires a verified owned sending domain. [Domain setup](https://resend.com/docs/dashboard/domains/introduction)

Transactional templates cover order captured, inquiry received, shipment, accepted cancellation, and completed refund. Use snapshot values and safe account links. Keep queued/submitted/delivered/bounced/complained/failed/uncertain states distinct. Verified provider delivery callbacks update attempts without mutating order/payment state. Marketing consent and suppression are separate; no campaign composer is included. Use purpose-limited opaque unsubscribe tokens, a safe confirmation page for GET, and a signed unsubscribe POST path; scanner-prefetched links must not accidentally mutate preferences.

**Alternative:** send email inside the purchase transaction and retry the entire checkout after an email failure. Rejected because it couples communication delivery to monetary/order correctness.

### 8. Build privacy controls as bounded workflows

Use owner-scoped policies plus field-level service projections for staff views. Do not place email/address/brief contents in list URLs, error reports, or analytics. Log domain IDs and redacted reason codes. Initial analytics is limited to redacted technical performance and explicit commerce aggregates; optional marketing tracking stays disabled until its consent configuration is approved.

A verified customer can request an export or deletion from their account. Export data to a private object; require the same authenticated owner and a fresh, purpose-scoped authorization at download, with a 15-minute download authorization and object purge after 24 hours. Proxy the download through an authenticated server route rather than returning a transferable storage bearer URL. If CSV is used, neutralize formula cells. Do not email public data files or permit staff exports through unlogged raw database downloads.

Deletion requests revoke sessions and marketing eligibility, remove eligible profile/address data, and route unresolved purchases/retention holds for review. Preserve necessary payment/purchase/audit evidence under approved retention rules and explain retained categories to the requester. Keep a minimal encrypted erasure journal outside the database restore set and confirm its durable write before acknowledging completed erasure. Apply these tombstones after any restore before reopening customer access, so an older backup does not silently resurrect an erased account for normal use.

Configure retention per data category with hold support. Transaction, tax, inquiry, consent/suppression, log, and backup durations require Owner/business review before live release; no arbitrary legal retention period is asserted by this plan. Temporary export expiry is an engineering default, not a claim about legal deadlines.

**Alternative:** delete the Auth user and cascade-delete all purchases. Rejected because unresolved business obligations, verified evidence, and customer expectations need explicit treatment.

### 9. Use measurable quality and launch gates

Manual review covers keyboard/screen-reader flows, actual browser zoom at 200%, 320px reflow, reduced motion, contrast, errors, and target areas. The acceptance target is [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/); the 44px target preference is an additional product design rule. Automated accessibility results support this review but do not establish conformance on their own.

Lab release checks: three repeatable cold-cache mobile runs on staging, median Lighthouse performance at least 90, accessibility at least 95, and no critical/serious automated accessibility findings on representative home, collection, product, cart, account, and checkout screens. Target first-view transfer at most 1.5MiB and first-party compressed JavaScript at most 250KiB on marketing/catalog routes, excluding the hosted checkout loaded only when needed. Version the measurement settings with the report. Use documented exceptions only for noncritical performance budgets; permission/payment failures cannot be waived.

Track p75 LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 once sufficient field traffic exists; lack of field data is not a reason to fabricate a passing score. These field thresholds follow [Core Web Vitals guidance](https://web.dev/articles/vitals). Use privacy-aware sampling and route templates rather than customer-specific URLs.

Canonical product URLs exclude variant/sort tracking duplicates. Supply real price/availability structured data with no invented ratings. Build sitemap and robots rules for published public content; apply noindex and access controls to admin/private flows and nonproduction. Search-query variations are noindex. Keep durable product/article URLs or supply explicit redirects when changing slugs. Reuse installed Next.js guides for the actual version before coding; the [production checklist](https://nextjs.org/docs/app/guides/production-checklist) is a review reference, not a reason to upgrade automatically.

**Alternative:** call a passing local browser test and successful build production acceptance. Rejected because they currently exercise simulated services and do not demonstrate operational behavior, performance, or final content accuracy.

### 10. Deploy with recovery and purchase-disable controls

Use a reviewed Git repository, lockfile, CI checks, protected production configuration, and forward migrations rehearsed in staging. Do not make production deployment depend on uncommitted files or a developer's local `.env.local`. Build immutable application artifacts and record revision, migration version and configuration revision. Review current dependency/security findings before promotion and pin a supported runtime; framework upgrades are a separate deliberate change.

The purchase-enabled flag is checked on every new payment/order intent with at most a 60-second propagation bound; stale public page caches cannot override it. Keep provider webhook ingress, reconciliation, refunds and existing customer order views available during a purchase pause. Do not roll a financial incident back to fixture checkout.

Monitor synthetic public-page and authenticated service health, errors, order-creation failure rate, payment/refund mismatch, job/webhook age, delivery failures and backups. Proposed initial targets: 99.9% monthly public availability (operational target, not a vendor SLA), two consecutive one-minute failed probes alert, critical queue age >5 minutes alert, and unresolved captured-payment exceptions alert immediately. Alert through an independently configured operator channel so a storefront-email outage does not hide the incident. Keep secrets and personal payloads out of alerts.

Provision database recovery that can meet RPO ≤15 minutes and RTO ≤4 hours; validate the selected service plan and restore procedure instead of assuming a free/default backup provides them. Back up/version media separately, with a proposed 24-hour media recovery point and immutable original asset sources. Supabase database backups cover database contents but not stored object files. [Backup scope](https://supabase.com/docs/guides/platform/backups)

Rehearse restoration to an isolated project, row-policy checks, catalog/media resolution, and reconciliation of provider events after the restored cutoff. Restore secrets separately through the secret manager; do not put them into database exports or the repo. Application rollback must remain compatible with retained/newer schema and orders; use expand/contract migrations and corrective forward changes rather than destructive resets.

**Alternative:** one-click publication followed by fixes when customers encounter them. Rejected because real purchases need an accountable incident and recovery path from their first order.

## Migration Plan

| Gate | Deliverable and exit evidence |
| --- | --- |
| G0 — Ownership/configuration | Repository/CI, named Owner, staging/production project identity, domain, email sender, approved fee/tax/policy/retention inputs, recovery plan and provider account readiness |
| G1 — Connected foundation | Complete the earlier overhaul's connected prerequisites in staging; demonstrate real persisted catalog/forms, email-code sessions, customer isolation, reservation concurrency, captured test payment and immutable history |
| G2 — Admin operation | Bootstrap MFA Owner, verify role-denial matrix, publish a complete product, adjust stock, process an inquiry, and preview/publish content with audit evidence |
| G3 — Order resolution | Test shipment, cancellation, partial/full refund, ambiguous timeout/replay, return disposition, late capture and reconciliation; prove once-only inventory/financial effects |
| G4 — Quality/security/recovery | Final media/specifications/policies, full accessibility/zoom review, measured performance, negative-access/security checks, monitoring alerts, backup restore and application rollback drills |
| G5 — Disabled production | Deploy with connected production identities, real sender/domain/HTTPS, production schema and reviewed real catalog; purchases remain disabled; verify readiness and operator access |
| G6 — Controlled live acceptance | Owner records approval; an explicitly authorized limited live purchase and refund are reconciled, notifications observed, and purchase-disable exercised. No live charge/refund is automatically authorized by approving specs or staging tests |
| G7 — Public launch | Enable public purchasing after all gate evidence is recorded; monitor closely through the first operating period and retain a named incident responder |

Rollback sequence: disable new purchases, preserve and reconcile received events, restore the compatible application artifact, apply a corrective migration if needed, validate existing order visibility and job safety, then record approval before reopening. Database restore is a recovery operation with its own rehearsed procedure, not the default rollback for a UI defect.

## Risks / Trade-offs

- [External services and approved business details are not ready] → Keep implementation/rehearsal separate from live launch and record blocked gates; never convert fixture evidence into connected evidence.
- [Generated images may not match manufactured products] → Require approval and product/variant-specific publication checks; replacing a concept label alone is insufficient.
- [Admin breadth could delay launch] → Implement the permission matrix and listed operational routes first; defer campaigns, ERP, automatic shipping purchase and multi-market functions explicitly.
- [Webhook delivery or worker execution can fail] → Durable inbox/outbox, dedupe, leases, reconciliation, independent alerts, and review queues.
- [Public content caching can expose stale price or private records] → Public-only projections, explicit invalidation, no shared private caching, and server checkout revalidation.
- [Recovery may restore already-processed events] → Replay-safe operations, provider reconciliation and privacy tombstone application before re-enabling purchases.
- [Three active changes overlap historically] → Preserve capability ownership and consolidate the legacy change before archive; avoid duplicate ADDED publication.

## Open Questions

These are deployment/configuration values with defined gates; they do not change the selected launch scope or task structure:

- The production domain, approved business/support details, sender addresses, product assets and legal/tax/retention content must be supplied and reviewed before the corresponding gate.
- Provider plan selections and account activation must support the stated email/load/recovery targets; current prices are to be confirmed when provisioning is authorized.
- Owner and incident-response identities, initial staff memberships, and the independently reachable alert channel must be configured before operation.
