# Spec Delta

## Purpose

Let visitors find published F2 Labs products from any page using a global search overlay and a shareable results page.

## ADDED Requirements

### Requirement: Search is available throughout the storefront
The Search header control SHALL open a named overlay with a labeled query field, clear action, close action, product previews, and View All Results action. The empty query SHALL show a small curated product set, separate from query matches.

#### Scenario: Open and clear search
- **WHEN** a visitor opens Search, enters a query, and activates Clear
- **THEN** focus stays in the input, the query resets, and curated suggestions replace query results

### Requirement: Product suggestions follow the current query
Search SHALL match published product names and summaries without case sensitivity, show at most six preview matches with image, title, INR price, and availability, and distinguish pending, no-match, and failure states. Older responses SHALL not replace results for a newer query.

#### Scenario: Type quickly across different queries
- **WHEN** a visitor changes the query before a prior request completes
- **THEN** only matches for the current query appear, and selecting a match opens that product and closes search

#### Scenario: No match or service error
- **WHEN** no published products match or the search service fails
- **THEN** the overlay displays the appropriate no-results or retry state without showing a failure as zero matches

### Requirement: Full results are directly addressable
Submitting a query or selecting View All Results SHALL open a results route containing the query in the URL, matching product count, and the shared product cards. Reload and browser history SHALL restore the query.

#### Scenario: Open a saved search URL
- **WHEN** a visitor opens a results URL with a nonempty query
- **THEN** the page shows that query and its published matches even if the overlay was never opened

#### Scenario: Submit an empty query
- **WHEN** a visitor submits only whitespace
- **THEN** the storefront prompts for a search term or provides browsing suggestions without an invalid request

### Requirement: Search is operable with a keyboard
Search SHALL support keyboard access to the input, suggestions, full results, and close action, with a visible focus state and announced result updates. Navigation SHALL never depend solely on hover or pointer input.

#### Scenario: Choose a suggestion without a pointer
- **WHEN** a keyboard user enters a matching query and focuses then activates a suggestion
- **THEN** its detail page opens with the same result as a pointer activation
