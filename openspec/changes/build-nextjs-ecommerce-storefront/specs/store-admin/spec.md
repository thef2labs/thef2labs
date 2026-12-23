# Spec Delta

## Purpose

Allows authorized store operators to maintain the catalog and fulfill orders while keeping administrative data and actions inaccessible to shoppers.

## ADDED Requirements

### Requirement: Administrative access is restricted
The system SHALL allow administrative pages and actions only to authenticated users with an explicitly assigned administrator role.

#### Scenario: Authorized administrator opens the dashboard
- **WHEN** an authenticated administrator requests an administrative page or action
- **THEN** the system grants access appropriate to that action

#### Scenario: Shopper requests an administrative action
- **WHEN** a signed-in shopper without the administrator role requests an administrative page or action
- **THEN** the system denies access and makes no administrative changes

#### Scenario: New customer registers
- **WHEN** a customer creates a new account
- **THEN** the account does not receive administrative privileges

### Requirement: Administrators can maintain products
An administrator SHALL be able to create, edit, publish, unpublish, and update the stock of catalog products and their purchasable options.

#### Scenario: Publish a product
- **WHEN** an administrator saves a valid product and marks it active
- **THEN** the product and its available options become visible in the storefront

#### Scenario: Update product availability
- **WHEN** an administrator changes a product's stock or active state
- **THEN** shoppers see the updated availability and cannot purchase unavailable stock

### Requirement: Administrators can fulfill orders
An administrator SHALL be able to find orders and update their fulfillment status without changing verified payment records or purchase snapshots.

#### Scenario: Update fulfillment status
- **WHEN** an administrator advances an order through a permitted fulfillment status
- **THEN** the new status is saved and visible to the customer

#### Scenario: Attempt to alter payment evidence
- **WHEN** an administrator edits an order's fulfillment details
- **THEN** the system preserves its verified payment state, charged amount, and purchased item snapshot
