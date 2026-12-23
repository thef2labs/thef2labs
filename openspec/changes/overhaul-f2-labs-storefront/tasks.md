# Tasks

Use this checklist for the F2 Labs overhaul. The older change's completed shell/content tasks do not satisfy the new visual requirements. Connected service tasks remain incomplete until verified with development services; fixture success alone is insufficient.

## 1. F2 Labs Foundation and Assets

- [x] 1.1 Add centralized F2 Labs identity/business configuration, explicit fixture/connected mode, and server environment validation; verify fixture startup works without secrets and connected mode reports missing configuration without simulated success.
- [x] 1.2 Replace the old global visual tokens with the design.md colors, sans serif typography, spacing, responsive type scales, and shared control styles; verify representative text and controls meet contrast targets at desktop and phone widths.
- [x] 1.3 Add an original F2 Labs wordmark/favicon and asset manifest with dimensions, alt text, provenance, and replacement status for every image slot; verify no shipped asset contains Layerline or Morpiq marks and label any fixture placeholders.
- [x] 1.4 Define shared typed catalog/configuration contracts and at least six sample products covering all three initial categories, multiple images/colors, sale, sold-out, and paid personalization; verify sample IDs, money values, and active-state edge cases are consistent.
- [x] 1.5 Document fixture startup, connected setup boundaries, asset replacement, and business-detail configuration in README; verify a clean local fixture start follows those instructions.

## 2. Shared Shell and Accessible Primitives

- [x] 2.1 Replace the header/footer and root metadata with the F2 Labs wordmark, five primary navigation links, utility controls, illustrated footer, and legal strip; verify header stickiness, current-route indication, and exactly one footer per route.
- [x] 2.2 Build a shared modal/drawer foundation with one-active-overlay state, focus containment/restoration, visible close control, Escape handling, and scroll locking; verify keyboard focus cannot reach the background and restores on close.
- [x] 2.3 Add mobile navigation, skip link, named icon controls, button/field/error primitives, and responsive layout helpers; update existing header/branding checks and verify keyboard navigation at 320px and 390px without overflow.
- [x] 2.4 Add FAQ, shipping, privacy, terms, security, and branded not-found destinations with clear fixture draft labels where content is pending; verify all shell links resolve to the route map and none use dead hashes.

## 3. Product Browsing and Configuration

- [x] 3.1 Build the shared product card with square media, title/price, sale/sold-out status, color swatches, previous/next image controls, and image position; verify controls work independently of the product link with keyboard and pointer.
- [x] 3.2 Implement all-products and collection pages with image banners, category navigation, counts, deterministic sort, query restoration, and empty/error states; verify price/name/newest sorting, reload/back behavior, invalid-sort fallback, and unknown-slug not-found behavior.
- [x] 3.3 Build product detail galleries and the desktop split/mobile stacked purchase layout; verify thumbnails and variant changes retain the selected configuration and use matching images with meaningful alt text.
- [x] 3.4 Implement variant, quantity, stock, personalization-limit, and surcharge validation using shared integer-paise calculations; add focused tests for empty/trimmed text, invalid variants, sold-out choices, limits, and two-unit personalized totals.
- [x] 3.5 Document fixture catalog fields and media conventions; verify a new sample product can appear consistently in home, collection, detail, search, and cart without duplicating data.

## 4. Homepage and Editorial Overhaul

- [x] 4.1 Build the dark hero/poster and four-benefit orange band with responsive display type; verify failed/disabled video keeps readable copy and benefits do not invent unconfigured delivery promises.
- [x] 4.2 Add tabbed featured products, Shop All, and accessible category ticker using the shared catalog/cards; verify category switching, selected states, empty categories, and reduced-motion behavior.
- [x] 4.3 Build both photographic promotional panels, split printing-studio feature, optional fact tiles, and four service capabilities; verify section order and action destinations against the screenshot index in design.md.
- [x] 4.4 Add the local social gallery and newsletter band shell with usable controls and configured social links; verify missing social/video integrations do not leave failed embeds or empty reserved sections.
- [x] 4.5 Replace about, blog index, and article layouts with F2 Labs typography and media; rebrand sample copy while retaining existing article slugs, and verify old content URLs, process anchors, and unknown-article handling.
- [x] 4.6 Add focused browser coverage for homepage section sequence, category switching, process/bulk actions, and editorial navigation; verify those checks pass with fixture data and document the visual reference mapping.

## 5. Global Search

- [x] 5.1 Implement the search overlay with curated initial suggestions, clear action, six-result previews, query debounce/cancellation, and loading/empty/error states; verify rapid query changes cannot show stale responses.
- [x] 5.2 Add the full `/search?q=` results page using the shared card/catalog contracts; verify direct URLs, whitespace queries, case-insensitive name/summary matches, result counts, and unpublished-product exclusion.
- [x] 5.3 Add search keyboard and navigation tests plus fixture search usage notes; verify selecting a suggestion closes the overlay and full-result history restores the query.

## 6. Cart and Demonstration Checkout

- [x] 6.1 Add a shared versioned cart store with configuration-based line merging, safe storage hydration, current-price refresh, and an in-memory fallback; test merge/separate behavior, stale entries, bad storage, and quantity limits.
- [x] 6.2 Implement the desktop right drawer, phone drawer, and `/cart` page with synchronized editing, count, totals, empty state, and continue-shopping actions; verify add-to-cart opens the drawer and edits persist across navigation/reload.
- [x] 6.3 Build checkout delivery/summary screens and an explicitly labeled fixture account/payment/confirmation journey; verify no provider calls occur and simulated success never claims a real order or payment.
- [x] 6.4 Add a browser journey from category to personalized product to drawer to restored cart to fixture confirmation; verify original options/text and integer totals survive each step and document fixture limitations.

## 7. Supabase Catalog and Public Forms

- [x] 7.1 Add compatible Supabase clients and forward catalog migrations for banners, structured details, compare-at price, surcharge, and variant media; verify existing migration plus new migrations seed a fresh development database without rewriting prior files.
- [x] 7.2 Add safe public catalog/media policies and server catalog/search adapters; verify active-only reads, private-field exclusion, and equivalent fixture/connected sorting and search behavior.
- [x] 7.3 Extend inquiry schema with subject/topic, custom-print type, use case, quantity, requested date, and submission-key uniqueness; add newsletter consent storage and verify constraints reject invalid quantities and duplicate keys.
- [x] 7.4 Add validated inquiry/newsletter server mutations with honeypot checks, request limits, idempotency, normalized emails, and private-table policies; verify direct malformed requests, duplicate retries, and unauthorized table reads are rejected appropriately.
- [x] 7.5 Build contact image stack/form, custom-print topic handling, support shortcuts, and bulk-order hero/use-case/process/form sections; verify bulk section actions focus and preselect the intended form choice and the old bulk topic URL reaches the bulk inquiry.
- [ ] 7.6 Connect forms and newsletter with pending, field-error, retry, and durable-success feedback; verify real development rows exist after success, failure preserves input, consent starts unchecked, and invalid date/quantity creates no inquiry.
- [x] 7.7 Add focused connected form/policy tests and document migrations, mode selection, rate-limit settings, input limits, and receipt semantics; verify documented seed and submission steps in the development project.

## 8. Customer Accounts

- [x] 8.1 Add owner-protected profiles and saved addresses plus secure server session handling; verify one customer cannot read or mutate another customer's records through direct requests.
- [x] 8.2 Configure Supabase six-digit email OTP and implement the split sign-in page, verification, paste, resend cooldown, invalid/expired-code errors, and internal-only return URLs; verify a development sign-in works and untrusted return URLs cannot redirect externally.
- [ ] 8.3 Implement account home, address editing, and sign-out while preserving the cart; verify session expiry returns checkout users through sign-in and sign-out removes private cached content.
- [x] 8.4 Add account-flow and ownership tests and document email template, redirect, throttling, and fixture preview setup; verify no actual email send or connected session is claimed in fixture mode.

## 9. Verified Test Checkout and Order History

- [x] 9.1 Add order/item snapshots, provider identifiers, event deduplication, separate payment/fulfillment states, and owner RLS; verify schema constraints and cross-customer access denial.
- [x] 9.2 Implement atomic stock reservations, 15-minute expiry/release, consumption, and late-payment stock reacquisition; verify concurrent last-unit requests cannot oversell and expiry does not release paid stock.
- [x] 9.3 Add authenticated checkout validation and configured shipping/tax calculation before server-side Razorpay test order creation; verify changed prices, invalid addresses, missing fee configuration, and repeated submissions cannot start an invalid or duplicate payment attempt.
- [x] 9.4 Verify Razorpay signatures, provider capture status, currency/amount/order matching, and duplicate callbacks/webhooks; test cancelled, invalid, authorized-only, captured, repeated, and late-captured events with deterministic provider fixtures.
- [x] 9.5 Build paid, unpaid/retry, pending-verification, and payment-received-review UI, immutable order detail, and account order history; verify catalog changes cannot alter old purchases and unauthenticated tracking requests reveal no order details.
- [x] 9.6 Document test keys, webhooks, expiry scheduling, fee settings, review-state handling, and development recovery; complete a Razorpay test-mode purchase and verify exactly one paid order, one stock consumption, and a matching customer-history entry.

## 10. Integrated Acceptance

- [ ] 10.1 Review home, collection, product, about, bulk, contact, blog, sign-in, cart, and checkout at 320/390/768/1280/1920px plus 200% zoom; verify no horizontal page overflow and compare composition to the indexed desktop screenshots excluding browser chrome.
- [ ] 10.2 Complete keyboard-only browsing/search/configuration/cart/form journeys with reduced motion and simulated media failures; verify focus, contrast, labels, announcements, and 44px targets remain usable.
- [x] 10.3 Check assets and user-facing copy/metadata for stale Layerline/Morpiq marks, another business's contacts, unapproved claims, and unlabeled fixtures; verify manifest status distinguishes final media from unresolved replacements.
- [x] 10.4 Run lint, typecheck, meaningful unit/browser tests, and production build; verify connected and fixture results are reported separately and record blocked service or final-media acceptance items accurately.
- [ ] 10.5 Verify the complete connected journey from email-code sign-in through product configuration, stock reservation, test payment, confirmation, and private history alongside contact/bulk/newsletter submission; confirm customer separation and no real charges.

## Workflow follow-up

- Reconcile the older active change's overlapping ADDED capability deltas before syncing or archiving this change; retain its separate admin scope for later work.
- Review the completed implementation and unresolved final-media/business configuration items before requesting production publication or live-payment activation.
