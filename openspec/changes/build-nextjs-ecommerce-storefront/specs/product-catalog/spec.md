# Spec Delta

## Purpose

Lets shoppers discover the sample store's products and understand the options, price, and availability of each item before purchasing.

## ADDED Requirements

### Requirement: Shoppers can browse product collections
The storefront SHALL present active products in their collections and allow shoppers to choose a collection and sort its products.

#### Scenario: Browse and sort a collection
- **WHEN** a shopper opens a collection and selects a sort order
- **THEN** the storefront shows that collection's active products in the selected order

#### Scenario: Collection has no matching products
- **WHEN** a selected collection or sort/filter combination has no active products
- **THEN** the storefront shows an empty state and keeps collection navigation available

### Requirement: Shoppers can inspect product details
Each product detail page SHALL show the product's name, description, images, price in INR, availability, and purchasable options.

#### Scenario: Open an available product
- **WHEN** a shopper opens an available product
- **THEN** the page shows its current price, images, description, availability, and selectable options

#### Scenario: Product is unavailable
- **WHEN** a shopper opens an inactive or unavailable product
- **THEN** the page communicates that it cannot be purchased and does not offer an enabled add-to-cart action

### Requirement: Shoppers can select product options
The storefront SHALL validate required product variants and optional personalization before making a configured item available to add to a cart.

#### Scenario: Configure a product
- **WHEN** a shopper selects a valid color or other required variant and enters personalization within the product's configured limit
- **THEN** the selected options and any configured surcharge are reflected in the displayed item price

#### Scenario: Invalid personalization
- **WHEN** a shopper enters personalization that exceeds the product's configured limit
- **THEN** the storefront explains the limit and prevents the invalid configuration from being added to the cart

### Requirement: Product availability and prices are current
The storefront SHALL use the current catalog price and purchasable stock state when displaying products and configuring cart items.

#### Scenario: Catalog data changes
- **WHEN** a product's price or availability changes
- **THEN** subsequent catalog and product views display the updated value
