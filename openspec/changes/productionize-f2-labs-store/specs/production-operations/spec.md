# Spec Delta

## Purpose

Operate F2 Labs through isolated environments, controlled releases, monitored services, recoverable data, and an explicit transition to live commerce.

## ADDED Requirements

### Requirement: Environment boundaries prevent test and live mixing
Local/preview, staging, and production SHALL have explicit application identity and separated data, credentials, provider modes, sending configuration, and public origins. Production SHALL reject fixture mode, and preview/staging SHALL reject live payment credentials or production customer data.

#### Scenario: Deploy a preview with live credentials
- **WHEN** validation detects live keys or a production data-service identity in a nonproduction deployment
- **THEN** that deployment cannot enable commerce or execute provider monetary operations

### Requirement: Readiness reports operational capability
Readiness SHALL verify actual required configuration, approved commerce settings, data-service compatibility, and critical job/webhook setup rather than treating a build or listening socket as proof of readiness. Public responses SHALL reveal no secrets or internal topology.

#### Scenario: A service starts with missing configuration
- **WHEN** a release is probed before customer traffic is enabled
- **THEN** the readiness gate fails with actionable protected diagnostics and no sample order or successful connected submission is served

### Requirement: Deployments are repeatable and reviewable
Each release SHALL identify its version-control revision, dependency lockfile, migrations, build, automated checks, and approver. Release checks SHALL include authentication/authorization, commerce failure cases, relevant security findings, and the storefront-quality acceptance evidence.

#### Scenario: A release has a failed permission or payment test
- **WHEN** promotion is requested
- **THEN** promotion is blocked until the failure is resolved; a successful frontend build alone cannot override it

### Requirement: Production secrets and origins are controlled
Secrets SHALL be environment scoped, server restricted, excluded from source/client artifacts, rotatable, and accessible only to approved operators. HTTPS origins, authentication redirects, payment return paths, and webhook configuration SHALL match the environment's approved domains.

#### Scenario: A built client artifact contains a privileged credential
- **WHEN** release scanning finds it
- **THEN** the release is blocked and the affected credential is rotated before reuse

### Requirement: Live payment activation requires explicit launch evidence
Live checkout SHALL require completed provider activation, verified staged test flows, approved catalog/fees/policies, healthy reconciliation, designated support ownership, and a recorded Owner launch approval. Payment mode and purchase availability SHALL be separately controlled.

#### Scenario: Live keys exist but launch approval does not
- **WHEN** a customer attempts to start checkout
- **THEN** no live provider order is created and the storefront communicates purchase unavailability

### Requirement: Purchases can be disabled without abandoning existing orders
An Owner or authorized incident operator SHALL be able to disable creation of new purchase/payment intents promptly. Valid provider events, reconciliation, refund processing, staff access, and customer access to existing orders SHALL continue where services permit.

#### Scenario: Disable purchases during a payment incident
- **WHEN** the purchase-disable control is activated
- **THEN** new checkout creation stops within 60 seconds while an already-captured payment can still be reconciled and shown accurately

### Requirement: Critical failures alert an accountable operator
Monitoring SHALL cover availability, elevated errors, failed checkout creation, unresolved captured payments, webhook/job lag, email failures, and backup failures. Each critical alert SHALL identify an owner, safe correlation reference, and recovery runbook.

#### Scenario: An important worker stops processing
- **WHEN** its oldest pending critical job exceeds the configured five-minute alert threshold
- **THEN** an operational alert is generated even if storefront pages still return HTTP 200

### Requirement: Background work is durable and bounded
Reservation expiry, payment/refund reconciliation, notifications, privacy exports, and retention SHALL use durable work records with deduplication, bounded retries, leases, and failed/review states. Multiple workers or process restarts SHALL not lose work or duplicate monetary/inventory effects.

#### Scenario: A worker crashes after claiming a job
- **WHEN** its processing lease expires
- **THEN** another worker can resume or reconcile the same work identity with its attempt history intact

### Requirement: Data recovery is demonstrated before launch
Production SHALL have protected database recovery meeting a target RPO of at most 15 minutes and RTO of at most four hours, plus separate media/configuration recovery. A restore drill SHALL verify representative catalog, customer, order, reservation, audit, and media records in an isolated environment.

#### Scenario: Restore after a data-loss incident
- **WHEN** the recovery procedure is exercised
- **THEN** measured results meet the approved recovery targets, access policies remain effective, and payment reconciliation handles provider events newer than the restored database

### Requirement: Rollback preserves financial and customer history
Releases SHALL support application rollback and compatible forward database recovery without deleting transaction records or re-running irreversible external effects. A failed schema/application combination SHALL keep purchases disabled until compatibility and reconciliation are restored.

#### Scenario: Roll back after new orders were accepted
- **WHEN** the previous application version is restored
- **THEN** newer orders and payment evidence remain intact and workers do not duplicate fulfillment, inventory, messages, or refunds

### Requirement: Launch acceptance includes real operational practice
Before public purchasing is enabled, staff SHALL demonstrate catalog publication, a test purchase, fulfillment/tracking, cancellation/refund, inquiry handling, data access boundaries, incident purchase-disable, and restoration. A limited live smoke purchase/refund SHALL require explicit per-transaction authorization and be recorded separately from staging results.

#### Scenario: Staging passes but a live smoke transaction is not authorized
- **WHEN** the launch review is performed
- **THEN** no live transaction is executed automatically and that launch gate remains pending rather than being reported complete
