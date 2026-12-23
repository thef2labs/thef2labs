# Spec Delta

## Purpose

Let shoppers maintain a configured F2 Labs cart, review delivery details, and complete a verified test payment with recoverable order states.

## ADDED Requirements

### Requirement: Cart configurations persist consistently
The cart SHALL retain product and variant identifiers, trimmed personalization, and positive integer quantities across internal navigation and reloads in the same browser. Matching configurations SHALL merge; different personalization or variants SHALL remain separate. Displayed prices SHALL be refreshed from catalog data.

#### Scenario: Add matching and different configurations
- **WHEN** a shopper adds the same variant and personalization twice and a different personalization once
- **THEN** the first two additions share one quantity-adjusted line, the other has its own line, and the header count reflects total units

#### Scenario: Restore an outdated cart
- **WHEN** a stored cart contains missing, unpublished, out-of-stock, or changed-price items
- **THEN** the cart explains affected lines, refreshes amounts, and requires correction before checkout

### Requirement: Drawer and cart page share one state
A successful add-to-cart SHALL open a right-side cart drawer on desktop and a full-width drawer on phones. Drawer and cart page SHALL show item thumbnails, links, selected options, personalization, unit and line prices, quantities, removal, subtotal, and a checkout action.

#### Scenario: Edit the drawer then open the cart page
- **WHEN** a shopper changes a quantity or removes a line in the drawer and opens the cart page
- **THEN** both views and the header count reflect the same cart state and totals

#### Scenario: Remove the last item
- **WHEN** a shopper removes the final line
- **THEN** the drawer and cart page show an empty state and Continue Shopping, with checkout unavailable

### Requirement: Checkout validates the customer and delivery details
Connected checkout SHALL require a signed-in customer, recipient name, contact phone, street address, city, state, and valid Indian PIN code. It SHALL display item totals, applicable delivery and tax components, and the final INR total before payment without presenting an unconfigured fee as known.

#### Scenario: Proceed from a signed-out cart
- **WHEN** a signed-out shopper starts checkout
- **THEN** the storefront requests sign-in and returns to checkout with the configured cart intact

#### Scenario: Delivery details are invalid
- **WHEN** a shopper submits incomplete or invalid delivery details
- **THEN** field errors identify corrections and payment does not start

### Requirement: Server order creation prevents stale or excessive purchases
Before initiating payment, the system SHALL recalculate prices and surcharges, validate variants and stock, and reserve stock atomically for a pending order. Repeated submissions SHALL not create duplicate active payment attempts for the same checkout request.

#### Scenario: Concurrent shoppers request the last unit
- **WHEN** two shoppers attempt to reserve the last available unit
- **THEN** at most one reservation succeeds and the other receives a stock correction without payment initiation

#### Scenario: A reservation expires
- **WHEN** an unpaid order passes its reservation expiry
- **THEN** stock becomes available again and payment retry requires a fresh availability check

### Requirement: Test payments require trusted verification
The system SHALL create Razorpay test orders server-side and mark an order paid only after verified payment evidence matches the expected provider order, currency, amount, and captured payment status. Duplicate callbacks and webhooks SHALL produce one consistent paid order.

#### Scenario: A captured test payment is verified
- **WHEN** trusted evidence confirms a matching captured payment
- **THEN** the order becomes paid, reservation is consumed once, and the shopper sees confirmation

#### Scenario: Payment is cancelled or invalid
- **WHEN** payment is cancelled, fails verification, or has mismatched amounts
- **THEN** the order remains unpaid, no paid confirmation appears, and the shopper can correct or retry without losing the cart

#### Scenario: A late payment arrives after reservation expiry
- **WHEN** verified captured payment arrives for an expired reservation
- **THEN** the system attempts atomic stock reacquisition and otherwise records a payment-received review state without claiming fulfillment or losing payment evidence

### Requirement: Orders preserve purchase history
An order SHALL retain an immutable snapshot of purchased configurations, quantities, charged amounts, delivery details, and payment evidence, with payment state separate from fulfillment state. Confirmation and history SHALL expose only the authenticated owner's order.

#### Scenario: Catalog details change after purchase
- **WHEN** a shopper opens a paid order after its catalog product changes
- **THEN** the original purchased names, options, personalization, quantities, and amounts remain visible

### Requirement: Fixture checkout never implies a real transaction
Fixture mode SHALL label cart checkout and confirmation as a demonstration, use a simulated payment result without provider calls, and store only sample order state separate from connected orders.

#### Scenario: Complete a fixture purchase
- **WHEN** a reviewer selects the demonstration checkout action
- **THEN** the storefront demonstrates confirmation while clearly stating that no real payment or order was submitted
