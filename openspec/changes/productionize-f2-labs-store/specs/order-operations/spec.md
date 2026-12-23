# Spec Delta

## Purpose

Let F2 Labs fulfill and resolve real purchases with controlled order transitions, traceable refunds, and reconciliation between store and payment-provider records.

## ADDED Requirements

### Requirement: Payment and operational states remain independent
Order operations SHALL preserve immutable purchase/payment evidence and maintain payment, fulfillment, refund, and return states separately. No staff control SHALL manually mark an unverified payment captured or rewrite the amount originally charged.

#### Scenario: Staff update an order's fulfillment state
- **WHEN** permitted staff move an eligible paid order from unfulfilled to processing
- **THEN** the fulfillment timeline changes without altering verified payment evidence or item/address snapshots

### Requirement: Fulfillment follows validated transitions
Permitted Owners and Managers SHALL progress captured orders through unfulfilled, processing, packed, shipped, and delivered states. Unpaid, cancelled, payment-review, or otherwise held orders SHALL not be shipped; invalid or stale transitions SHALL be rejected.

#### Scenario: Ship an unpaid or cancelled order
- **WHEN** staff attempt a shipped transition for an ineligible order
- **THEN** the server rejects it and explains the blocking state without committing a fulfillment event

### Requirement: Shipment tracking is useful and safe
A shipped order SHALL retain carrier name, tracking reference, dispatch time, and a validated optional HTTPS tracking URL. Customers SHALL see tracking only through their own order view and authorized transactional communication.

#### Scenario: Add manual courier tracking
- **WHEN** staff save complete valid tracking details for a packed eligible order
- **THEN** the order becomes shipped, the information appears in its timeline, and one shipment-notification event is recorded

### Requirement: Cancellation is a controlled workflow
Customers SHALL be able to request cancellation of their own eligible unshipped orders, and permitted staff SHALL approve or reject it with a reason. Accepted cancellation SHALL prevent shipment; cancelling a captured purchase SHALL create a refund-required state rather than pretending a refund already occurred.

#### Scenario: Cancel a captured unshipped order
- **WHEN** permitted staff accept its cancellation
- **THEN** fulfillment is stopped and the customer sees cancellation and refund progress as separate facts

### Requirement: Refunds are owner authorized and bounded
Only an Owner with recent MFA assurance SHALL initiate full or partial refunds against verified captured payments. Each request SHALL require a reason, amount, unique intent reference, and confirmation; cumulative processed and pending refund amounts SHALL not exceed the captured refundable balance.

#### Scenario: Request an excessive or repeated refund
- **WHEN** the same intent is retried or the requested amount exceeds the remaining refundable balance
- **THEN** the existing intent is returned or the request is rejected without initiating an additional refund

### Requirement: Unknown refund outcomes cannot trigger blind retries
A refund request with a lost or ambiguous provider response SHALL enter reconciliation/review, retain its intent reference, and block a replacement request for the uncertain amount. Refund completion SHALL depend on trusted provider evidence rather than the initiating button response alone.

#### Scenario: Provider accepts a refund but its response is lost
- **WHEN** the operation times out before a result is recorded
- **THEN** staff see pending review, the system reconciles the existing intent, and no automatic second monetary operation is sent

### Requirement: Returns and restocking are explicit decisions
Eligible customers SHALL request returns with reasons under the approved policy. Staff SHALL record approval, receipt/inspection, and disposition separately from refund processing; stock SHALL be restored only through a permitted, uniquely linked restock action after condition and personalization are considered.

#### Scenario: Process a returned personalized item
- **WHEN** staff receive and refund it
- **THEN** no automatic stock increment occurs, and any permitted restock requires a separate recorded disposition

### Requirement: Payment reconciliation detects missing or conflicting records
The system SHALL periodically compare unresolved store payment/refund intents with provider evidence, tolerate duplicate and out-of-order events, and raise actionable exceptions for mismatches, late captures, failed webhooks, or captured payments without usable orders.

#### Scenario: Capture arrives after stock reservation expiry
- **WHEN** a verified late capture cannot reacquire stock
- **THEN** the order remains held for payment review, the customer is not promised fulfillment, and the Owner receives an operational alert

#### Scenario: Events are duplicated or reordered
- **WHEN** a processed provider event arrives again or an older state arrives after a newer verified state
- **THEN** processing does not duplicate stock/refund/fulfillment effects or regress a settled state

### Requirement: Every order action has conflict and failure feedback
Operational mutations SHALL validate the current order version, record the actor/result, and show pending/success/failure feedback. External side effects SHALL retain a durable operation reference so a refresh, retry, or worker crash cannot conceal the result.

#### Scenario: Two operators act on the same order
- **WHEN** one cancels the order while another submits a stale shipment action
- **THEN** only a permitted current-state action commits and the other operator must refresh before continuing

### Requirement: Customer-visible status follows verified milestones
Customer history and notifications SHALL distinguish payment pending, captured, cancellation requested/accepted, refund pending/completed, shipped, delivered, and held-for-review milestones without disclosing staff-only notes or fraud/security details.

#### Scenario: A refund has been requested but not completed
- **WHEN** the customer opens their order
- **THEN** the interface identifies the pending refund amount/status and does not claim that funds have been returned
