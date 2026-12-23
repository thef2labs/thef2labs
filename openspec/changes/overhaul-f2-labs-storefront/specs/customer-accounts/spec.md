# Spec Delta

## Purpose

Provide a F2 Labs account experience for email-code authentication, saved customer details, and private order history.

## ADDED Requirements

### Requirement: Account entry follows the branded split composition
The sign-in page SHALL show a white email form panel beside a dark promotional image panel on desktop and stack them on phones. It SHALL explain email-code access, provide a catalog link, and identify terms and privacy destinations using the shared F2 Labs shell.

#### Scenario: Open Account while signed out
- **WHEN** a visitor selects Account
- **THEN** the sign-in page shows a labeled email field and Continue action with F2 Labs identity and no password field

### Requirement: Customers can authenticate with an email code
Connected mode SHALL request a six-digit email code for a valid address, verify it before opening a session, and create a customer account on first successful verification. Code entry SHALL support paste, address correction, resend with a visible cooldown, and safe expired or invalid-code errors.

#### Scenario: Complete first sign-in
- **WHEN** a customer enters their email and verifies a valid code
- **THEN** a customer session opens and the storefront returns to the intended internal destination or account home

#### Scenario: Code is invalid, expired, or requests are limited
- **WHEN** a code cannot be accepted or request limits are reached
- **THEN** no session opens and the form provides a safe correction or retry path without disclosing whether the email was already registered

#### Scenario: Redirect is untrusted
- **WHEN** a sign-in URL contains an external or invalid return destination
- **THEN** successful sign-in returns to the internal account home

### Requirement: Customers manage only their own profile and addresses
Authenticated customers SHALL be able to view and update their profile and saved delivery addresses. The system SHALL validate inputs and enforce customer ownership for both reads and writes.

#### Scenario: Update saved delivery details
- **WHEN** a customer saves a valid address
- **THEN** that address becomes available for their checkout without altering another customer's records

#### Scenario: Attempt to edit another customer's address
- **WHEN** a customer requests another customer's saved address directly
- **THEN** access is denied without exposing or changing its private details

### Requirement: Order history and tracking are private
Account pages SHALL list the authenticated customer's orders with reference, date, amount, payment state, and fulfillment state and link to immutable purchase details. Track Order links SHALL lead to this authenticated experience rather than exposing orders by public identifier alone.

#### Scenario: A customer has no orders
- **WHEN** an authenticated customer opens empty order history
- **THEN** an empty state and collection browsing action appear

#### Scenario: View another customer's order
- **WHEN** a customer supplies an order identifier owned by another account
- **THEN** the storefront returns an access-denied or not-found result without that order's details

### Requirement: Session changes preserve the local shopping journey
Customers SHALL be able to sign out. Expired sessions SHALL require authentication before private actions; the local cart SHALL remain available across sign-in and sign-out without exposing private account data after sign-out.

#### Scenario: Session expires during checkout
- **WHEN** an expired customer session attempts to submit checkout
- **THEN** authentication is requested and the configured cart is retained for the return journey

### Requirement: Fixture accounts are visibly simulated
Fixture mode SHALL provide a clearly labeled sample account preview without sending email or creating an authenticated connected session.

#### Scenario: Open account preview without credentials
- **WHEN** a reviewer enters the fixture account experience
- **THEN** sample profile and orders are identified as demonstrations and no real email-code delivery is claimed
