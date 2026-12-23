# Spec Delta

## Purpose

Protect customer and inquiry data throughout browsing, staff operations, exports, support, retention, and account lifecycle changes.

## ADDED Requirements

### Requirement: Private data access is enforced on every path
Customer profiles, addresses, orders, inquiries, communication records, and staff data SHALL be protected by ownership and staff permissions at both service and data-access boundaries. Public catalog responses SHALL contain only allowlisted catalog fields.

#### Scenario: Access another customer's records directly
- **WHEN** a customer or anonymous client supplies another person's record identifier to an API, server action, storage URL, or database client
- **THEN** the request returns no private data and makes no unauthorized change

### Requirement: Private responses cannot leak through shared caches
Account, checkout, admin, and private-download responses SHALL prevent shared public caching and indexing. Session transitions SHALL clear private client state while preserving only the permitted local shopping cart.

#### Scenario: Two customers visit the same order route pattern
- **WHEN** one customer signs out and another signs in or requests it through a shared cache
- **THEN** the second customer cannot see the first customer's details or cached private content

### Requirement: Logs and analytics minimize personal data
Operational logs and analytics SHALL use redacted identifiers and correlation references rather than full addresses, briefs, codes, tokens, credentials, or payment payloads. Nonessential tracking SHALL respect the configured consent policy and remain outside payment/account correctness.

#### Scenario: A checkout error is reported
- **WHEN** an error reaches monitoring
- **THEN** staff can correlate the failing operation without receiving customer address fields, OTPs, or provider secrets in the report

### Requirement: Customer data export is authenticated and temporary
A customer SHALL be able to request their own data export after recent reauthentication. Staff-assisted exports SHALL require an approved permission and recorded purpose; generated files SHALL be private, auditable, expire promptly, and never be available through public object URLs.

#### Scenario: An export link is shared or expires
- **WHEN** another account opens it or its authorization window has elapsed
- **THEN** download is denied without revealing the export's contents

### Requirement: Account deletion distinguishes removable and retained records
Customers SHALL be able to request account deletion after recent reauthentication. The workflow SHALL remove or anonymize eligible profile/address data, end sessions and marketing eligibility, and explain approved retention of necessary transaction records without changing payment evidence or silently discarding unresolved orders.

#### Scenario: Deletion involves an unresolved purchase
- **WHEN** a verified customer requests deletion while an order or refund remains unresolved
- **THEN** the system records the request, limits nonessential data use, and communicates which retained records or review steps prevent immediate completion

### Requirement: Retention has approved rules and accountable execution
Production SHALL have an Owner-approved retention matrix for profiles, transactions, inquiries, consent, logs, exports, and backups before launch. Retention jobs SHALL respect holds, record their results, and avoid deleting financial/audit evidence outside the approved rules.

#### Scenario: A scheduled retention job encounters a held record
- **WHEN** the record reaches its ordinary expiry
- **THEN** the hold prevents deletion and the recorded result identifies the applicable hold without exposing unnecessary personal content

### Requirement: Public writes resist abuse without denying normal recovery
Sign-in, contact/bulk inquiries, newsletter, checkout creation, and privacy requests SHALL enforce bounded payloads, server validation, request limits, safe redirect/URL handling, and appropriate anti-forgery protections. Public failures SHALL not disclose account existence, secrets, or internal stack details.

#### Scenario: A client bypasses the browser form
- **WHEN** it submits oversized data, forged fields, disallowed redirects, or excessive requests directly
- **THEN** the server rejects or throttles the operation consistently and legitimate users receive a useful retry path

### Requirement: Data exports are safe for their intended format
Operational and customer exports SHALL include only permitted columns and neutralize spreadsheet formula injection when producing CSV. Export generation, download, and expiry SHALL be auditable without recording the exported personal data in the audit log.

#### Scenario: An inquiry name begins with a spreadsheet formula character
- **WHEN** an authorized export includes that value in CSV
- **THEN** spreadsheet software treats the cell as data rather than executing the supplied formula
