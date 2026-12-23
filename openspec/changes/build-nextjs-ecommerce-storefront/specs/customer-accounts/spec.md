# Spec Delta

## Purpose

Gives shoppers secure customer accounts so they can sign in, maintain their profile, and review their own purchases.

## ADDED Requirements

### Requirement: Customers can authenticate
The storefront SHALL let customers register, sign in, sign out, and recover access to their account.

#### Scenario: Register and sign in
- **WHEN** a customer submits valid registration details and later valid sign-in credentials
- **THEN** the storefront creates the account and opens an authenticated session

#### Scenario: Invalid credentials
- **WHEN** registration or sign-in details are invalid
- **THEN** the storefront shows a useful error without exposing whether another customer's account exists

#### Scenario: Recover account access
- **WHEN** a customer requests account recovery for their email address
- **THEN** the storefront provides a safe recovery flow without disclosing whether the address is registered

### Requirement: Customers can manage their profile
An authenticated customer SHALL be able to view and update their own profile and saved delivery details.

#### Scenario: Update profile details
- **WHEN** a customer submits valid profile or delivery-detail changes
- **THEN** the storefront saves the changes to that customer's account

### Requirement: Customers can review their own orders
An authenticated customer SHALL be able to view their order history and the current status of each order.

#### Scenario: Open order history
- **WHEN** a customer opens their order history
- **THEN** the storefront shows only orders associated with that customer, including their items, totals, and status

#### Scenario: Attempt to view another customer's order
- **WHEN** a customer requests an order that belongs to another account
- **THEN** the system denies access without returning that order's private details
