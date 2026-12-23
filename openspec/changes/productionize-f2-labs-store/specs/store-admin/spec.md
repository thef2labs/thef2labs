# Spec Delta

## Purpose

Let authorized F2 Labs staff operate the store through a secure dashboard, accurate business views, and accountable catalog, stock, content, and support workflows.

## ADDED Requirements

### Requirement: Administrative access uses explicit staff permissions
Administrative routes, reads, exports, uploads, and mutations SHALL require an authenticated staff membership with the relevant Owner, Manager, or Support permission. Shopper registration SHALL grant no staff role, and hiding navigation SHALL not be considered authorization.

#### Scenario: A shopper requests an administrative endpoint
- **WHEN** a shopper or anonymous client directly requests an admin page, data query, or mutation
- **THEN** access is denied and no administrative data or change is returned

#### Scenario: Support attempts a catalog or refund mutation
- **WHEN** a Support member requests an action outside their permissions
- **THEN** the server rejects it even if the request bypasses the interface

### Requirement: Staff sessions require additional assurance
Staff access SHALL require completed MFA enrollment and verification. Role changes, refunds, sensitive exports, and production commerce settings SHALL require recent elevated assurance, and revoked or disabled membership SHALL fail the next privileged request.

#### Scenario: A staff member has not verified MFA
- **WHEN** that member opens the admin workspace or invokes its API
- **THEN** access is limited to completing the required verification and no operational records are exposed

### Requirement: Staff membership is owner managed
Only an Owner SHALL invite, activate, revoke, or change staff memberships. Role changes SHALL be audited, self-service profile fields SHALL not control permissions, and the system SHALL prevent removal of the final active Owner.

#### Scenario: Remove the last Owner
- **WHEN** an Owner attempts to revoke the sole remaining active Owner
- **THEN** the change is rejected with a clear recovery-safe explanation

### Requirement: Dashboard metrics reflect real operational records
The dashboard SHALL show date-filtered paid-order count, captured collections, processed refunds, net collections, low-stock products, unfulfilled orders, new inquiries, and payment/job exceptions. Metric definitions, timezone, period, and freshness SHALL be visible; unavailable data SHALL not be displayed as zero.

#### Scenario: Filter the overview by a date range
- **WHEN** authorized staff select a range
- **THEN** cards and drill-down lists use the same documented date boundaries and definitions, and sample/test records are excluded from live business totals

### Requirement: Operational lists are usable at growing volumes
Product, order, inquiry, and audit lists SHALL support server-side pagination, relevant search/filters, deterministic sorting, empty/error states, and shareable non-sensitive filter state. Returning from a detail page SHALL preserve the staff member's list context.

#### Scenario: Review a filtered order list
- **WHEN** a staff member opens an order from page two of an unfulfilled-order filter and returns
- **THEN** the filter, sort, and page are retained without embedding customer secrets in the URL

### Requirement: Catalog publication validates complete records
Owners and Managers SHALL create and revise draft collections, products, variants, prices, personalization rules, media, and publication state. Publication SHALL enforce unique slugs/SKUs, valid nonnegative money/stock values, required product content, and approved media before making the revision public.

#### Scenario: Publish a complete product
- **WHEN** a staff member publishes a valid approved draft
- **THEN** the public catalog reflects that revision and its purchasable variants, and the action is audited

#### Scenario: Concurrent edits conflict
- **WHEN** another staff member saved a newer product revision
- **THEN** a stale save is rejected with a comparison/reload path instead of silently overwriting the newer content

### Requirement: Media uploads are validated and accountable
Catalog media uploads SHALL be permission checked, limited to approved image formats and sizes, sanitized, and stored with dimensions, alt text, provenance, and approval state. Executable uploads and direct public access to unapproved/private files SHALL be rejected.

#### Scenario: Upload an invalid or unapproved asset
- **WHEN** an upload has a disallowed type, deceptive file signature, excessive size, or missing approval metadata
- **THEN** it cannot become a published catalog asset

### Requirement: Stock changes have a durable ledger
Owners and Managers SHALL adjust sellable stock by SKU with a reason, actor, quantity delta, and resulting balance. Adjustments SHALL be atomic, preserve active reservations, reject invalid negative availability, and distinguish customer returns from routine corrections.

#### Scenario: Staff adjust stock during checkout
- **WHEN** a stock adjustment races an active reservation
- **THEN** one consistent balance is committed, protected reservations are not overwritten, and any conflicting adjustment is reported

### Requirement: Order detail presents one operational timeline
Permitted staff SHALL see an order's immutable purchased configuration, payment evidence/status, fulfillment events, refund/return status, customer contact fields needed for work, and staff-only notes. Actions SHALL follow the order-operations permission and state rules.

#### Scenario: A support member adds a note
- **WHEN** the member records a permitted customer-service note
- **THEN** it appears in the internal timeline with its author/time and never appears in the shopper's public order content or email by default

### Requirement: Inquiry queues support follow-up without fabricating orders
Permitted staff SHALL filter and assign contact, custom-print, and bulk inquiries, change their open/in-progress/responded/closed state, and record internal notes. A quote or requested date SHALL not create a paid order, inventory commitment, or delivery guarantee automatically.

#### Scenario: Assign a new bulk inquiry
- **WHEN** staff assign an inquiry and add a follow-up note
- **THEN** the owner, status, and note persist and the operation is visible in its private history

### Requirement: Marketing and help content uses reviewed publication
Owners and Managers SHALL preview and publish versioned homepage sections, promotional assets, FAQs, articles, and approved policy content. Revisions SHALL keep stable public URLs, maintain required page structure, and expose who approved and published the content.

#### Scenario: Publish or restore a content revision
- **WHEN** permitted staff publish a reviewed revision or restore an earlier one
- **THEN** the storefront displays that version after cache invalidation and the publication history remains available

### Requirement: Commerce settings are versioned and owner controlled
Only an Owner SHALL change fee/tax configuration, serviceable regions, dispatch messaging, return terms, or the purchase-enabled setting. Changes SHALL be validated, audited, and applied to new quotes/checkouts while preserving already-confirmed purchase snapshots.

#### Scenario: Change delivery fees while a shopper checks out
- **WHEN** an Owner publishes a new fee revision before that shopper creates a payment order
- **THEN** the shopper receives a recalculated total for confirmation, and older paid orders retain their charged fees

### Requirement: Sensitive operations have immutable audit events
Staff membership changes, catalog publication, stock adjustments, content/settings changes, exports, order transitions, and refund requests SHALL produce append-only audit events with actor, target, action, time, result, and correlation reference. Audit data SHALL exclude secrets and unnecessary customer content.

#### Scenario: Attempt to erase a refund audit entry
- **WHEN** a staff member invokes an edit or delete operation against the audit history
- **THEN** the operation is denied while authorized history viewing remains available
