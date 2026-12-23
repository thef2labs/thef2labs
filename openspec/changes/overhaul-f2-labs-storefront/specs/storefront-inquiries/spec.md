# Spec Delta

## Purpose

Help visitors contact F2 Labs about products, custom printing, or bulk work through contextual forms with reliable submission feedback.

## ADDED Requirements

### Requirement: Contact combines product imagery and a usable form
The contact page SHALL present a stacked product-image carousel beside the contact form on desktop, with a simpler stacked layout on phones. The carousel SHALL expose previous/next controls and a position indicator without requiring dragging.

#### Scenario: Use contact on a phone
- **WHEN** a visitor opens Contact Us on a 390px-wide screen
- **THEN** the form remains readily reachable and readable without the decorative image stack obscuring fields or causing horizontal overflow

### Requirement: Contact and custom-print topics carry context
The contact form SHALL require name, valid email, subject, and message. A custom-print link SHALL preselect its topic and prompt for dimensions, material preferences, intended use, quantity, and timing as optional brief guidance. Unknown URL topics SHALL fall back to general contact.

#### Scenario: Follow a custom-print action
- **WHEN** a visitor arrives from the homepage studio action
- **THEN** the form identifies a custom-print inquiry while allowing the visitor to edit its subject and brief

### Requirement: Bulk-order content leads into a detailed inquiry
The bulk-order page SHALL include a photographic hero, gifting/setup/reseller/event use cases, alternating image and text sections, a four-stage inquiry-to-delivery process, quality and branding information, and an anchored inquiry form. Each use-case action SHALL move to that form with the relevant use case selected.

#### Scenario: Start a reseller inquiry
- **WHEN** a visitor selects the reseller section's inquiry action
- **THEN** focus moves to the bulk form with Reselling selected and the visitor can revise that choice

### Requirement: Bulk inquiries collect a useful brief
The bulk form SHALL require name, company or organization, valid email, use case, positive integer quantity, and brief, with optional phone and requested delivery date. A provided date SHALL be valid and not in the past; no date or quantity SHALL be presented as an accepted production commitment.

#### Scenario: Submit a complete bulk brief
- **WHEN** a visitor submits valid required fields and an optional future requested date
- **THEN** connected mode saves the inquiry with those structured details and confirms receipt without claiming a quote or guaranteed delivery

#### Scenario: Quantity or date is invalid
- **WHEN** quantity is zero, fractional, or missing, or the requested date is in the past
- **THEN** field errors explain the correction and no successful submission is reported

### Requirement: Inquiry submission reports real outcomes
Connected forms SHALL validate on the server, persist the inquiry before success, prevent duplicate records from a repeated submission, and preserve entered content on failure. Submission controls SHALL show a pending state and prevent accidental repeat activation.

#### Scenario: Storage fails
- **WHEN** valid inquiry storage fails
- **THEN** the form retains the brief, announces failure, and permits retry without claiming delivery

#### Scenario: A request is repeated
- **WHEN** the same submission request is retried after a delayed response
- **THEN** one inquiry record and a consistent confirmation result are produced

### Requirement: Inquiries remain private and protected from automated abuse
Inquiry forms SHALL reject filled honeypots and enforce server-side request limits. Public visitors SHALL not be able to read stored inquiries, and private briefs SHALL not appear in public catalog or search responses.

#### Scenario: An automated client bypasses browser checks
- **WHEN** a direct request includes a filled honeypot, invalid fields, or exceeds request limits
- **THEN** it does not create an inquiry and returns a safe response

### Requirement: Contact shortcuts use configured F2 Labs details
The contact page SHALL include shortcuts for bulk work, product/order questions, and response expectations. Email, phone, address, and response-time claims SHALL appear only when configured for F2 Labs.

#### Scenario: Details are not yet supplied
- **WHEN** the business phone or response-time commitment is absent
- **THEN** the page retains its inquiry form without inventing a phone number or service promise

### Requirement: Fixture submissions are identifiable
Fixture forms SHALL demonstrate pending, validation, success, and error states without sending or storing a connected inquiry, and SHALL explicitly identify simulated confirmation.

#### Scenario: Submit a demonstration contact form
- **WHEN** a reviewer submits valid fields in fixture mode
- **THEN** confirmation states that it is a demonstration and no message was sent to F2 Labs
