# Tasks

Implement the connected prerequisites under their original `overhaul-f2-labs-storefront` requirements and checklists; reuse already-accepted evidence if they are completed before this change starts. All tasks here begin unchecked. Live transactions, paid provisioning, production promotion, and purchase activation require the explicit approvals described by their gates.

## 1. Release Foundation and Environment Boundaries

- [ ] 1.1 Establish a local version-control baseline, reproducible lockfile build, and CI configuration for lint, types, tests, security checks and build; verify a clean checkout/build works and document the approved-remote/promotion procedure without publishing code to an unapproved destination.
- [x] 1.2 Replace the current test-only environment guard with explicit application identity, data mode, payment mode and purchase-availability validation; test every valid combination and reject fixture-in-production, live-in-staging, mismatched project identity and missing settings.
- [ ] 1.3 Prepare isolated staging/production host and Supabase configuration, canonical origins, secrets and reviewer/webhook access rules; verify nonproduction cannot reach production data or live credentials and document required account/plan inputs before provisioning.
- [x] 1.4 Create the business launch-input record for real catalog/media, identity/support details, fee/tax/serviceability rules, policies, retention, sending domain and operational owners; verify missing approvals block readiness rather than defaulting to fictional values.

## 2. Complete the Existing Connected Shopper Foundation

- [x] 2.1 Close the earlier overhaul's catalog schema/client/media-policy tasks 7.1–7.2 using forward migrations, generated types and allowlisted public projections; verify fresh development initialization and active-only catalog/media reads without privileged client credentials.
- [x] 2.2 Close its inquiry/newsletter schema and validation tasks 7.3–7.4; verify field limits, honeypots, request limits, idempotent retries and denied public reads through direct service requests.
- [ ] 2.3 Close its connected form task 7.6 and setup/tests task 7.7; verify durable records for real development submissions, preserved input on failure and explicit consent, and record the migration/seed procedure.
- [x] 2.4 Close its profile/address policy task 8.1 and add server-verified session handling; verify customer A cannot read or mutate customer B's data, including through direct database and server-action paths.
- [ ] 2.5 Close its email-code/account tasks 8.2–8.4 with approved Auth SMTP and safe return paths; verify external test-recipient sign-in, invalid/expired codes, session expiry and sign-out behavior, and document template/redirect/limit configuration.
- [x] 2.6 Close its order schema/snapshot task 9.1; verify immutable purchase/address/fee values, provider uniqueness and owner-only order reads.
- [x] 2.7 Close its reservation task 9.2 with atomic expiry, consumption and late-payment reacquisition; verify concurrent last-unit requests, expired reservations and paid-stock protection.
- [x] 2.8 Close its server checkout task 9.3 with serviceable delivery, reviewed fee/tax calculation and idempotent test-order creation; verify stale prices/stock/settings require shopper correction before payment.
- [x] 2.9 Close its payment verification task 9.4 and customer-history task 9.5; verify invalid, duplicate, reordered, cancelled, authorized-only, captured and late-captured evidence produces consistent states and private history.
- [ ] 2.10 Complete its documented Razorpay test setup/journey tasks 9.6 and 10.5; verify one captured test order and one stock consumption with matching history, and record real staging results separately from fixture results before closing G1.

## 3. Staff Identity, Admin Shell and Dashboard

- [x] 3.1 Add protected staff membership/role tables and a targeted first-Owner bootstrap/recovery procedure; verify public registration cannot create staff and the last active Owner cannot be removed.
- [ ] 3.2 Enforce validated MFA assurance, recent step-up for elevated actions, active membership and permission checks across admin pages, APIs, exports and server actions; verify the Owner/Manager/Support denial matrix and next-request revocation.
- [ ] 3.3 Build staff invitation/activation/revocation controls and append-only audit storage; verify role changes record safe actor/target/result evidence and staff cannot edit/delete audit events.
- [x] 3.4 Build the responsive admin sidebar, environment badge, breadcrumbs, paginated-list primitives and usable loading/empty/error states; verify keyboard navigation and list-to-detail return context on desktop and phone.
- [x] 3.5 Implement permission-filtered dashboard metrics, operational queues, date filters, freshness and drill-downs; verify known capture/refund fixtures match the documented Asia/Kolkata boundaries, negative net collections and failure-versus-zero behavior.
- [x] 3.6 Add admin overview/staff/audit pages and focused permission/browser tests; verify a low-privilege account cannot obtain financial aggregates or elevated controls, and document staff onboarding/MFA/recovery and metric definitions.

## 4. Catalog, Media and Inventory Administration

- [x] 4.1 Add catalog revisions, required specification/media approval fields, unique slug/SKU validation and row-version conflicts; verify incomplete publication and stale concurrent saves are rejected without overwriting valid revisions.
- [x] 4.2 Build collection/product/variant/price/personalization editors and draft preview/publication/archive actions; verify published data changes in shopper catalog/search while existing purchase snapshots remain unchanged.
- [x] 4.3 Add validated image upload/re-encoding, private draft storage and versioned approved publication; test disallowed/misidentified/oversized files, approval/alt-text requirements and unauthorized private-file access.
- [x] 4.4 Build the SKU stock ledger and reasoned adjustment UI with protected reservation handling and low-stock views; verify concurrent adjustment/checkout and duplicate linked-restock cases cannot corrupt availability.
- [ ] 4.5 Add catalog/media/inventory tests and operator documentation; demonstrate publishing one complete real staging product, observing cache invalidation and tracing each stock change through its audit/ledger records.

## 5. Order, Fulfillment, Cancellation and Refund Operations

- [x] 5.1 Add separate fulfillment, shipment, cancellation, refund-intent and return/disposition models with allowed transitions and row versions; verify invalid transitions and stale actions are rejected independently of payment evidence.
- [x] 5.2 Build paginated order search/filter/detail timelines with safe customer projections and internal notes; verify immutable item totals and that staff-only notes never appear in shopper responses or transactional templates.
- [x] 5.3 Implement Manager/Owner fulfillment and manual carrier/tracking capture; verify unpaid, held or cancelled orders cannot ship and a valid shipment records exactly one notification intent.
- [ ] 5.4 Add customer cancellation/return requests and staff approval/rejection/receipt/disposition actions; verify ownership, approved-policy eligibility and that cancellation/refund does not automatically restock personalized or uninspected items.
- [x] 5.5 Implement Owner-only, recently verified full/partial refund requests with confirmation, reasons and locked refundable balance; test repeated intents and simultaneous partial refunds cannot exceed the captured amount.
- [x] 5.6 Integrate provider refund/reconciliation adapters with endpoint-appropriate idempotency and explicit uncertain outcomes; simulate lost responses, retries and provider completion, verifying no blind replacement refund and no premature completed status.
- [ ] 5.7 Add reconciliation exception views, late-capture handling and order-resolution browser/service tests; demonstrate the operational scenarios in staging and document refunds, restocking, payment-review and dispute escalation procedures before closing G3.

## 6. Inquiries, Content and Business Settings

- [ ] 6.1 Build inquiry filtering, assignment, status history and internal notes for contact/custom/bulk work; verify authorized follow-up persists without creating a paid order or promising an unconfirmed delivery date.
- [ ] 6.2 Build versioned homepage/article/FAQ/policy editing, approval, preview, publication and restore; verify stable URLs, required page structure, revision history and public cache invalidation.
- [ ] 6.3 Build Owner-only versioned identity, serviceability, fee/tax/policy and purchase settings; verify invalid settings are rejected and settings changes force new checkout confirmation without changing existing purchases.
- [ ] 6.4 Add content/inquiry/settings role and concurrency tests plus operator documentation; demonstrate draft-to-approved-to-public publication and a safely rejected stale edit before closing the remaining G2 workflows.

## 7. Durable Customer Communication

- [ ] 7.1 Add transactional outbox/job tables, dedupe identities, atomic claims/leases, bounded retries and a protected one-minute worker schedule; verify crashes and concurrent workers preserve intent history without duplicating business effects.
- [ ] 7.2 Configure the approved transactional sending domain and email adapter alongside Auth SMTP; verify external test-recipient delivery, environment-specific links and isolated staging recipients, and document domain/DNS/template setup.
- [ ] 7.3 Add captured-order, shipment, accepted-cancellation, completed-refund and inquiry-receipt templates generated from approved event snapshots; verify email outage does not roll back a successful business transaction or expose staff notes.
- [ ] 7.4 Verify provider delivery callbacks and display queued/submitted/delivered/bounced/complained/failed/uncertain states with audited resends; test forged/repeated events and ambiguous sends without claiming delivery from API acceptance.
- [ ] 7.5 Implement consent history, suppression and opaque unsubscribe flows; verify buying/signing in never opts a customer into marketing, scanner GETs do not mutate preferences, and unsubscribe suppresses queued marketing without disabling order updates; document retry/failure handling.

## 8. Customer Data Protection

- [ ] 8.1 Complete ownership/role field projections, private no-store/noindex responses, session-state cleanup, safe redirect/URL validation, request limits and anti-forgery controls; test cross-customer access, forged requests and shared-cache/session transitions.
- [ ] 8.2 Add recently reauthenticated customer export requests, Owner-assisted export authorization and private authenticated download proxy with expiry; verify another account, expired authorization, public object URL and CSV formula inputs cannot expose or execute exported data.
- [ ] 8.3 Add account-deletion review, approved retention/hold rules and a durable minimal erasure journal outside the restore set; verify eligible removal, unresolved-order holds, session/marketing revocation and post-restore tombstone replay without deleting required purchase evidence.
- [ ] 8.4 Add redacted logging/analytics policies, export purge/retention jobs and privacy workflow tests/documentation; verify a sample error/log/export audit contains correlation references but no OTPs, secrets, full addresses or private briefs.

## 9. Storefront Improvement and Quality Acceptance

- [ ] 9.1 Replace inaccurate sample media/specifications with approved product/variant content and distinct campaign/studio imagery; verify the publication manifest, pictured-finish labeling and removal of fictional claims/draft policies before public commerce.
- [ ] 9.2 Refine homepage pacing/action hierarchy, image crops/type/spacing and mobile contact form priority; review final route screenshots at 320/390/768/1280/1920px and verify the first contact field appears in the initial 390×844 viewport.
- [ ] 9.3 Complete connected loading/empty/error/retry/unavailable states and delivery/return/fee presentation; verify media/service failures, PIN/address changes and payment-review states preserve useful shopper context and never serve demo success.
- [ ] 9.4 Add canonical metadata, accurate product structured data, social previews, sitemap, redirects and indexing rules; verify published URLs and price/availability against rendered catalog data and exclude private/nonproduction/query-duplicate pages.
- [ ] 9.5 Run manual keyboard/screen-reader/200%-zoom/reflow review plus repeatable mobile performance/accessibility and transfer-budget checks; fix findings, record field-metric instrumentation without personal URLs, and close the earlier overhaul's 10.1–10.2 only when their real evidence exists.

## 10. Monitoring, Recovery and Release Engineering

- [ ] 10.1 Add versioned health/readiness probes, schema/configuration compatibility checks and safe maintenance states; verify missing services/settings fail release readiness rather than reporting a healthy connected store.
- [ ] 10.2 Wire redacted error, synthetic, queue, webhook, payment/refund mismatch, email and backup monitoring to an independently reachable operator channel; simulate failures and verify alert ownership, references and runbook delivery.
- [ ] 10.3 Implement and rehearse the purchase-disable control with a 60-second bound; verify new payment intents stop while signed events, reconciliation, refunds and existing customer orders remain available.
- [ ] 10.4 Provision approved database/media/configuration recovery and perform an isolated restore; verify measured database RPO ≤15 minutes/RTO ≤4 hours, media recovery, row policies, erasure replay and reconciliation of provider events after the restore cutoff.
- [ ] 10.5 Add reviewed migrations, artifact/revision records, dependency/secret checks and promotion controls to CI; rehearse application rollback with newer orders present and verify no destructive schema reset or duplicated external effect.
- [ ] 10.6 Document release, incident, credential rotation, backup restore, failed-job and payment reconciliation procedures; perform a staff tabletop/drill against the documented steps and record G4 evidence.

## 11. Controlled Production Launch

- [ ] 11.1 Prepare the signed-off gate record linking connected tests, admin demonstrations, final content/fees/policies, quality/security findings and recovery evidence; verify every G0–G4 requirement has an owner and a passing result or explicitly permitted noncritical exception.
- [ ] 11.2 With authorized accounts/configuration, deploy the reviewed connected production release with purchases disabled; verify HTTPS/domain/redirects, production project identity, sender, schema, protected admin and readiness without introducing sample data or making a charge.
- [ ] 11.3 After explicit per-transaction approval, perform and reconcile a limited live smoke purchase and refund, verify transactional notifications and purchase-disable, and record the results; leave this task unchecked if that approval or provider activation is absent.
- [ ] 11.4 After recorded Owner launch approval, enable public purchasing and verify monitoring, first-order processing, customer support ownership and rollback readiness through the initial operating review; document the launch decision and G7 result.

## Workflow follow-up

- Before syncing/archiving, consolidate the older unimplemented admin delta and other legacy overlaps so each capability is published once; preserve the current shopper change's capability ownership and evidence.
- Archive only changes whose implementation and required acceptance evidence are complete. A written plan, passing fixture suite, staged test, or available live key is not proof of public-launch readiness.
