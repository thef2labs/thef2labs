# Spec Delta

## Purpose

Present an image-led F2 Labs homepage and supporting editorial, studio, newsletter, and help content with clear paths into shopping and inquiries.

## ADDED Requirements

### Requirement: The homepage follows the reference section sequence
The homepage SHALL present a dark media hero, four service benefits, tabbed products, category ticker, two photographic promotional panels, a split studio feature, four service capabilities, social gallery, newsletter band, and illustrated footer in that order.

#### Scenario: Browse the homepage from top to bottom
- **WHEN** a visitor scrolls from the hero to the footer
- **THEN** every section appears in the specified order with F2 Labs copy and media matching the reference's relative hierarchy
- **AND** product photography is the primary imagery rather than abstract CSS shapes

### Requirement: The homepage product showcase changes collections
The homepage SHALL offer Gaming, Home, and Lifestyle tabs with a visible active state, product cards from the selected category, and a Shop All link. Workspace SHALL be supported when configured in the catalog and category navigation.

#### Scenario: Switch a featured collection
- **WHEN** a visitor selects Home from the featured collection tabs
- **THEN** Home products replace the previous category, the selected tab is announced, and product links lead to the corresponding detail pages

#### Scenario: Featured category is empty
- **WHEN** the selected featured category has no published products
- **THEN** a useful empty state and Shop All path appear without invented products or broken cards

### Requirement: Promotional sections lead to relevant journeys
Promotional panels SHALL link to bulk orders or product browsing. The studio feature SHALL link to a custom-print inquiry and a process explanation. Statistics, delivery promises, service availability, and discount offers SHALL appear only when configured for F2 Labs.

#### Scenario: Start a custom print
- **WHEN** a visitor activates the studio feature's custom-print action
- **THEN** the contact form opens with a custom-print topic selected

#### Scenario: View the studio process without video
- **WHEN** no approved process video exists and a visitor selects the process action
- **THEN** the action opens the about page's process section rather than an empty media player

### Requirement: The category ticker is accessible
The ticker SHALL display category and service names with decorative separators and provide a static readable version when motion is reduced. Duplicate visual tracks SHALL not create duplicate screen-reader content.

#### Scenario: Read the ticker with assistive technology
- **WHEN** a visitor reads the category strip with a screen reader
- **THEN** each category or service is announced once despite visual repetition

### Requirement: The about page explains the studio
The about page SHALL contain a headline and studio image, brand story, configured studio facts, four process steps, material summaries, studio/finishing/packing imagery, an optional location, and a closing shopping and bulk-order action panel.

#### Scenario: Read how products are made
- **WHEN** a visitor opens the about page's process section
- **THEN** design, printing, finishing, and dispatch are explained with original F2 Labs copy and approved facts

### Requirement: Blog content has complete reading routes
The storefront SHALL provide a blog index with article images, titles, summaries, and publication details and individual readable article pages with navigation back to the index. Existing article URLs SHALL remain valid when content is rebranded.

#### Scenario: Open an existing article URL
- **WHEN** a visitor follows an existing published article slug
- **THEN** a F2 Labs article renders with the shared shell, title, date, body, and a return-to-blog link

#### Scenario: Open a nonexistent article
- **WHEN** a visitor requests an unknown article slug
- **THEN** a branded not-found page provides a path to the blog or storefront

### Requirement: Visitors can subscribe with consent
The newsletter SHALL provide a labeled email field, an initially unchecked consent control, and submission feedback. Connected mode SHALL store a normalized email and consent time before showing success, handle duplicates without duplicate subscriptions, and preserve input on service failure.

#### Scenario: Submit a valid subscription
- **WHEN** a visitor provides a valid email and explicitly checks consent
- **THEN** the connected storefront records the subscription and announces confirmation

#### Scenario: Consent is absent or service fails
- **WHEN** consent is missing, email is invalid, or subscription storage fails
- **THEN** the form explains the problem and does not claim a successful subscription

### Requirement: The social gallery has an independent fallback
The social section SHALL present approved F2 Labs media in a horizontally browsable gallery. Social profile links SHALL appear only when configured; the section SHALL render without an external social API.

#### Scenario: No Instagram integration exists
- **WHEN** a visitor reaches the social section without a configured integration
- **THEN** approved local gallery images remain visible without another brand's handle or failed embed

### Requirement: Footer and help links resolve correctly
The footer SHALL provide grouped resources and help destinations for shopping, studio information, custom prints, bulk orders, contact, FAQs, shipping, privacy, terms, security information, and account-based order tracking. One newsletter and one footer SHALL appear per page.

#### Scenario: Open a help or policy destination
- **WHEN** a visitor selects a footer help or policy link
- **THEN** a corresponding F2 Labs page or relevant account route opens with substantive content or a clearly labeled draft in fixture mode
- **AND** policies are presented as approved business content only after supplied or reviewed
