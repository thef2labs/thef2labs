# Spec Delta

## Purpose

Lets signed-in shoppers purchase configured catalog products through a cart and a verified Razorpay payment, with an order record they can review later.

## ADDED Requirements

### Requirement: Shoppers can manage a cart
The storefront SHALL let a shopper add valid product configurations to a cart, change quantities, and remove items while showing an accurate subtotal.

#### Scenario: Add and update a cart item
- **WHEN** a shopper adds a valid product configuration and changes its quantity
- **THEN** the cart shows the selected options, quantity, current item price, and updated subtotal

#### Scenario: Remove the final cart item
- **WHEN** a shopper removes the final item
- **THEN** the cart becomes empty and the storefront offers a path back to product browsing

### Requirement: Checkout validates customer and order details
Checkout SHALL require an authenticated customer, valid delivery details, available stock, and current server-calculated prices before payment can begin.

#### Scenario: Submit valid checkout details
- **WHEN** an authenticated shopper submits valid delivery details for available cart items
- **THEN** the system recalculates the total from current catalog data and prepares a pending order for payment

#### Scenario: Product changes before checkout
- **WHEN** a cart contains an item whose price or stock changed before checkout
- **THEN** the system prevents payment with stale details and explains what the shopper must update

### Requirement: Payments are securely verified
The system SHALL create Razorpay payment orders using server-side credentials and mark a store order paid only after verifying trusted payment evidence.

#### Scenario: Payment is confirmed
- **WHEN** Razorpay reports a successful payment and the server verifies its signature and order amount
- **THEN** the corresponding store order is marked paid and the shopper receives an order confirmation

#### Scenario: Payment is cancelled or fails verification
- **WHEN** payment is cancelled, fails, or has invalid verification data
- **THEN** the store order remains unpaid and the shopper sees a recoverable payment result

#### Scenario: Duplicate payment notification
- **WHEN** the same valid payment notification is received more than once
- **THEN** the order is not duplicated and its paid state remains consistent

### Requirement: Confirmed orders retain their purchase details
The system SHALL associate each order with its customer and retain the purchased item options, quantities, charged prices, delivery details, and payment state.

#### Scenario: Complete a purchase
- **WHEN** payment verification succeeds
- **THEN** the confirmed order retains an immutable snapshot of the purchased items and the amount charged
