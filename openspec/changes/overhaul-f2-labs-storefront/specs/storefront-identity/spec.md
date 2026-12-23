# Spec Delta

## Purpose

Give F2 Labs a consistent storefront identity, visual language, navigation, and accessible experience across all public pages.

## ADDED Requirements

### Requirement: The storefront presents the F2 Labs identity
The storefront SHALL display F2 Labs in its wordmark, page titles, descriptive metadata, copyright, account screens, and customer-facing transactional messages. Shipped assets SHALL use original or authorized content.

#### Scenario: View the rebranded storefront
- **WHEN** a visitor opens any public route
- **THEN** its visible identity and browser title identify F2 Labs without Layerline or Morpiq branding
- **AND** product images do not contain another store's logo or watermark

#### Scenario: Business details are not configured
- **WHEN** F2 Labs contact, location, social, or operational claims have not been supplied
- **THEN** the storefront omits those details or clearly labels development placeholders without linking to another business

### Requirement: Pages use the reference visual hierarchy
Public pages SHALL use white backgrounds, near-black sans serif typography, orange accents, image-led sections, thin neutral borders, and a dark teal illustrated footer. Large display headings, restrained rounded controls, and generous spacing SHALL follow the desktop reference composition described in design.md.

#### Scenario: Compare the desktop homepage
- **WHEN** the homepage is viewed at a 1920px desktop width
- **THEN** it has a white horizontal header, a dark full-width hero, orange service band, broad product grid, photographic feature sections, newsletter band, and dark illustrated footer in that order

### Requirement: Shared navigation has complete destinations
The storefront SHALL provide a home wordmark, Collections, Bulk Order, About, Blog, and Contact Us navigation plus named Search, Account, and Cart controls. The header SHALL remain available while scrolling, and the cart count SHALL reflect total item quantity.

#### Scenario: Use a primary destination
- **WHEN** a visitor selects a primary navigation or footer link
- **THEN** it opens the relevant F2 Labs route or section without a dead hash, unrelated destination, or missing page

#### Scenario: Open the mobile navigation
- **WHEN** the header cannot fit the desktop navigation
- **THEN** a labeled menu control exposes every primary destination while keeping search and cart reachable
- **AND** the current route is indicated and selecting a destination closes the menu

### Requirement: Interactive overlays are keyboard accessible
Modal search, cart, media, and menu overlays SHALL have accessible names, move focus inside when opened, contain keyboard focus, close using Escape and a visible close control, and restore focus to the opener. Only one modal overlay SHALL be active at a time.

#### Scenario: Close a cart drawer with the keyboard
- **WHEN** a keyboard user opens the cart, tabs through its controls, and presses Escape
- **THEN** background controls stay outside the tab sequence while open and focus returns to Cart on close

### Requirement: Layouts adapt without losing content
All public pages SHALL remain usable from 320px phone width through 1920px desktop width and at 200% zoom. Content SHALL reflow without horizontal page overflow; controls SHALL have visible focus, meaningful labels, and targets of at least 44 by 44 CSS pixels.

#### Scenario: View a phone product page
- **WHEN** a visitor opens a product on a 390px-wide screen
- **THEN** gallery, title, options, quantity, and purchase controls form a readable single-column flow without clipped content

### Requirement: Motion and media preserve usability
The storefront SHALL honor reduced-motion preferences, provide manual controls for carousels and playing media, maintain readable contrast, reserve media dimensions, and retain useful content when decorative media or third-party content fails.

#### Scenario: Reduced motion or failed hero video
- **WHEN** reduced motion is enabled or hero video cannot load
- **THEN** a static poster or dark fallback preserves the hero headline and navigation without an empty loading region

### Requirement: Demonstration mode is explicit
Fixture mode SHALL support browsing, configuration, cart, and demonstration forms without service credentials. Account, order, payment, and submission simulations SHALL be labeled as demonstrations and SHALL never claim that a real message, account, payment, or order was created.

#### Scenario: Review without service credentials
- **WHEN** a reviewer starts the app in documented fixture mode
- **THEN** all public routes render with consistent sample data and service-dependent actions explain their demonstration state
