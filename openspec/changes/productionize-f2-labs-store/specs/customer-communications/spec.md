# Spec Delta

## Purpose

Keep customers informed about their account, inquiries, purchases, and preferences through reliable, private, and accurately reported email delivery.

## ADDED Requirements

### Requirement: Account email uses an approved sending identity
Production sign-in and recovery messages SHALL use a verified F2 Labs sending domain, approved templates, correct production links, and monitored delivery configuration. Preview/staging messages SHALL use isolated credentials and permitted test recipients.

#### Scenario: Production email configuration is missing
- **WHEN** a release cannot send and verify an account code to an approved external test address
- **THEN** account-dependent commerce cannot pass launch acceptance

### Requirement: Business events create durable notifications
Captured-order confirmation, shipment, accepted cancellation, completed refund, and inquiry receipt SHALL create durable notification intents after their corresponding business transaction commits. Notification content SHALL use the relevant immutable order/event snapshot and current permitted destination.

#### Scenario: Database commit succeeds while email delivery is unavailable
- **WHEN** an order becomes captured but the provider cannot send mail
- **THEN** the order remains confirmed and a retryable notification intent is retained without creating another order

### Requirement: Delivery attempts are deduplicated and recoverable
Each notification SHALL have an event/channel/recipient identity, bounded retry policy, attempt history, and provider reference when available. Worker retries and duplicate business events SHALL not generate duplicate notification intents, and exhausted or ambiguous delivery SHALL be visible to permitted staff.

#### Scenario: The worker crashes during a send
- **WHEN** processing resumes
- **THEN** the system reuses the same delivery identity/provider idempotency support or reconciles an ambiguous attempt instead of silently creating a new message

### Requirement: Provider acceptance and customer delivery are distinct
Email status SHALL distinguish queued, submitted, delivered, bounced, complained, failed, and uncertain outcomes where the provider supplies evidence. An accepted API request SHALL not be reported as proof that the customer received the email.

#### Scenario: A submitted notification bounces
- **WHEN** a verified provider delivery event reports a bounce
- **THEN** its status and operational history update and the corresponding order/payment state remains unchanged

### Requirement: Marketing consent is separate from service messages
Newsletter consent SHALL begin unchecked, store its source and time, and support subscription-status changes independently of account and transactional notifications. Placing an order, signing in, or submitting an inquiry SHALL not automatically subscribe the person to marketing.

#### Scenario: A shopper buys without marketing consent
- **WHEN** their payment is confirmed
- **THEN** the order confirmation can be sent while the customer remains excluded from marketing audiences

### Requirement: Customers can unsubscribe without account access
Marketing email SHALL provide an opaque, purpose-limited unsubscribe mechanism that requires no account sign-in. Verified unsubscribe requests SHALL update suppression before subsequent marketing sends, and repeated or expired requests SHALL have a safe idempotent result.

#### Scenario: An unsubscribed recipient has queued marketing
- **WHEN** that queued send is processed
- **THEN** the current suppression state prevents marketing delivery without blocking necessary order-status messages

### Requirement: Message content preserves privacy and useful context
Notifications SHALL expose only necessary recipient/order context, use validated internal or carrier destinations, and omit secrets, authentication tokens outside their intended account flow, staff notes, and unrelated customer data. Staff-triggered resends SHALL be permission checked and audited.

#### Scenario: Resend an order notification
- **WHEN** permitted staff request a resend
- **THEN** it targets the authorized destination, records a distinct audited resend intent, and contains no staff-only notes
