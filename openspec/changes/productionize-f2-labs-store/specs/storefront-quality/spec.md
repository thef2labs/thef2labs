# Spec Delta

## Purpose

Give shoppers a polished, accurate, accessible storefront whose content, product decisions, and performance are suitable for real purchasing.

## ADDED Requirements

### Requirement: Published product content accurately represents the item
Purchasable products SHALL have approved names, descriptions, dimensions with units, materials, compatibility, package contents, care instructions, and product-specific images. Another product or generic studio scene SHALL not be presented as an alternate view of the item.

#### Scenario: Prepare a product for sale
- **WHEN** a staff member attempts to publish a product with missing required specifications, placeholder claims, or unapproved media
- **THEN** publication is blocked with the missing fields identified

#### Scenario: A variant lacks its own photograph
- **WHEN** a shopper selects a finish without an approved matching image
- **THEN** the UI identifies the pictured finish and does not claim that the displayed image represents the selected finish

### Requirement: Storefront composition has deliberate visual hierarchy
Home and supporting pages SHALL follow a reviewed F2 Labs design with consistent typography, spacing, image crops, and action priority. The same campaign image SHALL not serve as the hero and both adjacent promotional sections; a shorter section SHALL be used when suitable content is absent.

#### Scenario: Review the production homepage
- **WHEN** the homepage is reviewed on desktop and phone
- **THEN** hero, product discovery, studio story, and primary actions are distinct and repeated imagery or excessive blank sections do not obscure the shopping path

### Requirement: Product decisions expose their costs and conditions
Before payment, shoppers SHALL see current variant and personalization prices, availability, delivery serviceability, delivery charges, tax treatment, and the applicable returns/personalization conditions. Claims of discounts, dispatch windows, free delivery, or compatibility SHALL require approved supporting configuration.

#### Scenario: Delivery address changes the payable amount
- **WHEN** a shopper provides or changes a delivery PIN code
- **THEN** the server returns serviceability and a refreshed breakdown, and any changed total requires confirmation before payment

### Requirement: Phone layouts prioritize the requested action
Phone layouts SHALL keep shopping controls and inquiry forms readily reachable, keep the header compact, and wrap long content without page overflow. Decorative contact imagery SHALL follow the form or be sufficiently compact that the heading and first form field appear within the initial 844px viewport at 390px width.

#### Scenario: Open the contact page on a phone
- **WHEN** a visitor opens contact at 390 by 844 CSS pixels
- **THEN** the inquiry purpose and first editable field appear without scrolling through a full image carousel

### Requirement: Loading and failures preserve a usable journey
Streamed content, catalog reads, forms, cart restoration, and payment results SHALL show named loading, empty, unavailable, and retry states. Errors SHALL preserve valid input and cart configuration, and decorative image failures SHALL not remove navigation, headings, or purchase-state explanations.

#### Scenario: Catalog or submission service fails
- **WHEN** a catalog request or valid form submission fails
- **THEN** the UI explains the failure and offers a safe retry without reporting success or replacing the connected result with sample data

### Requirement: Accessibility is accepted beyond automated smoke checks
Public and admin flows SHALL meet the agreed WCAG 2.2 AA acceptance target, including keyboard use, focus visibility, labeled errors, modal focus, meaningful alternatives, reduced motion, readable contrast, and usable zoom/reflow. Product controls SHALL have at least 44px targets or equivalent clickable labeled areas.

#### Scenario: Complete a purchase without a pointer
- **WHEN** a keyboard user searches, configures a product, edits the cart, signs in, and completes a test payment
- **THEN** focus order and feedback allow completion without trapped, invisible, or inaccessible controls

#### Scenario: Use zoom and assistive technology
- **WHEN** representative pages are reviewed at 200% browser zoom, 320px reflow, and with a screen reader
- **THEN** content and controls remain readable and operable, and the review records no unresolved critical or serious accessibility defects

### Requirement: Search engines receive accurate public metadata
Published public pages SHALL expose unique titles/descriptions, canonical URLs, social previews, a sitemap, and accurate product structured data. Account, admin, checkout, search-query variations, and nonproduction deployments SHALL be excluded from indexing as specified in design.md.

#### Scenario: Crawl a published product
- **WHEN** a crawler opens its canonical route
- **THEN** price, currency, availability, and media metadata agree with the rendered public catalog without invented ratings or duplicate variant pages

### Requirement: Performance has measured release budgets
Representative home, collection, and product pages SHALL meet the documented mobile lab budgets before release. Once sufficient production data exists, field performance SHALL be tracked against p75 LCP at most 2.5 seconds, INP at most 200ms, and CLS at most 0.1.

#### Scenario: A performance regression enters a release
- **WHEN** repeatable lab measurements exceed the approved budget
- **THEN** the release is blocked or an Owner-recorded, time-bounded exception identifies the affected routes and remediation

### Requirement: Production exposes only operational customer journeys
Production SHALL use connected catalog, accounts, forms, cart validation, checkout, and order history. Demo routes and browser-only identity/order simulations SHALL not be reachable as production substitutes, and production purchase controls SHALL remain disabled until real fees, policies, and service settings are approved.

#### Scenario: Production is missing a commerce dependency
- **WHEN** a production deployment lacks a required service or approved commerce setting
- **THEN** customers receive a clear temporary-unavailability state and cannot begin an unverified purchase or receive simulated confirmation
