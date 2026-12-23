# Spec Delta

## Purpose

Let shoppers discover F2 Labs products through collections and image-rich cards, then configure a valid purchasable item from its detail page.

## ADDED Requirements

### Requirement: Collections have a banner and shareable browsing state
Collections SHALL show an image banner and title, category navigation, matching product count, sort control, and product grid. All Products, Gaming, Home, and Lifestyle SHALL be available; Workspace SHALL appear when configured. Category and sort state SHALL survive reload and browser history navigation.

#### Scenario: Browse and sort a collection
- **WHEN** a shopper opens Gaming and chooses price from low to high
- **THEN** published Gaming products appear in ascending current-price order with a matching count and a URL that restores that state

#### Scenario: Choose another supported sort
- **WHEN** a shopper chooses newest, price high to low, or name A to Z
- **THEN** the collection uses that ordering with a deterministic tie-break and shows the selected choice

#### Scenario: A category has no products
- **WHEN** a shopper opens an empty active category
- **THEN** its banner, zero count, category navigation, and return-to-all-products action remain available

### Requirement: Product cards support browsing without accidental navigation
Product cards SHALL show product imagery, name, INR price, available color swatches, optional compare-at price, and sold-out status. Cards with multiple images SHALL provide previous/next and position controls; image or option controls SHALL not trigger the product link.

#### Scenario: Preview another card image or color
- **WHEN** a shopper selects a card gallery control or named color swatch
- **THEN** the preview and selected state update without opening another page or adding a cart item

#### Scenario: Open a product from its card
- **WHEN** a shopper activates the product title or main product link
- **THEN** the corresponding detail page opens and any represented selected variant is preserved

### Requirement: Product detail pages explain the purchasable configuration
Each published product page SHALL provide a large gallery with thumbnails, F2 Labs vendor label, title, INR price, availability, named options, quantity control, purchase action, and description. Compatibility, dimensions, material, care, and package contents SHALL appear when provided.

#### Scenario: Inspect a gallery image
- **WHEN** a shopper selects a thumbnail or gallery next control
- **THEN** the main image and its accessible description update while the selected configuration remains intact

#### Scenario: Product does not exist or is unpublished
- **WHEN** a visitor requests an unknown or unpublished product
- **THEN** a branded not-found page appears without exposing unpublished catalog data

### Requirement: Variant selection controls price and availability
The storefront SHALL require a valid active variant before purchase and show its named options, current price, matching media where available, and purchasable stock state. Color choices SHALL have text labels and a selected indication beyond color alone.

#### Scenario: Select another variant
- **WHEN** a shopper selects an available color
- **THEN** displayed configuration, price, stock state, and matching image reflect that variant

#### Scenario: Select a sold-out variant
- **WHEN** a shopper selects a variant with no purchasable stock
- **THEN** it is labeled sold out and cannot be added, while other available variants remain selectable

### Requirement: Personalization rules are product specific
Products supporting personalization SHALL display the optional text field, configured maximum length, and surcharge before purchase. Nonempty trimmed personalization SHALL apply the surcharge once per unit; empty personalization SHALL not incur it.

#### Scenario: Configure personalized text
- **WHEN** a shopper enters text within the configured limit
- **THEN** the unit price includes the disclosed surcharge and the configured text is retained for the cart

#### Scenario: Personalization exceeds the limit
- **WHEN** entered text exceeds the configured limit
- **THEN** a field error identifies the limit and blocks add-to-cart until corrected

### Requirement: Quantities and displayed money are consistent
Quantity SHALL be a positive integer within purchasable stock. All prices SHALL use INR consistently across cards, detail pages, search, and cart; genuine compare-at prices SHALL be higher than the selling price.

#### Scenario: Review a sample personalized configuration
- **WHEN** a fixture product priced at 99900 paise has a 30000-paise personalization surcharge and quantity two
- **THEN** the displayed unit price is INR 1,299 and the line total is INR 2,598 without floating-point rounding errors

#### Scenario: Stock or data cannot be loaded
- **WHEN** catalog loading fails or a quantity exceeds current stock
- **THEN** the shopper sees a retry or correction message and cannot purchase an unverified configuration
