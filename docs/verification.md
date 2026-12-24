# F2 Labs verification

## Mobile admin navigation and test-history cleanup - 23 December 2026

Replaced the two stacked phone headers with one sticky 64px toolbar containing
the logo/Test badge, menu, account and centered sign-out controls. The menu opens
over content without moving it, scrolls independently on short screens and closes
on link selection, Escape, outside click or desktop resize. Scroll lock restores
on close; Escape returns focus to the toggle. Desktop navigation remains in its
sidebar. Account links and icon controls have 44px targets.

The activity log now keeps one sample of each known test scenario, preserving
role/status changes, stock kinds and fulfillment transitions. Real staff activity
is never compacted. Owners can restore the full log with “Show archived test
repeats”; pagination retains the filter. All immutable source rows remain intact.
Future harness actors are explicitly registered, preventing repeated checks from
flooding the normal log. Historical test IDs were reviewed and restored from a
project-bound ignored manifest; the follow-up migration removes heuristic
historical seeding from portable deployments.

Two redundant synthetic expired checkouts were archived, leaving six distinct
existing checkout/return/refund examples in admin. No order snapshots, payments,
inventory or original audit rows were deleted or adjusted. Archive filtering
automatically stops hiding an order if its payment state later requires review.
The reviewed archive plan and summary are ignored under
`tmp/development-curation`. Run `npm run db:curate-development` for a guarded
dry run; `-- --apply` applies the reversible test-only archive metadata.

Validation passed: **234 unit tests**, TypeScript, zero-warning ESLint and the
optimized connected build. `npm run test:admin-navigation` passed ten widths
(320–1920px, including both sides of 850px), two short viewports, overlay/focus/
backdrop/resize behavior, real navigation, profile and sign-out, compact/full
activity and pagination, real-event preservation and Owner-only access. A
rolled-back test on an archived synthetic checkout proved payment-review
visibility. All nine admin sections passed the five-width layout regression.
No runtime errors were recorded. Disposable staff identities were removed; no
real staff account, email or payment was changed/sent.

Final assertions/screenshots are under `tmp/admin-navigation-review`; final
source/visible/archive counts are in `tmp/development-curation/final-summary.json`.
The optimized connected preview remains on port 3100.

## Simple staff management - 23 December 2026

Replaced the UUID membership table and duplicate accepted-invitation list with
responsive cards showing verified Auth email, optional profile name and role.
Owners can add staff by email, save role changes, confirm removal, cancel pending
invitations and renew expired invitations. The current Owner is marked “You” and
cannot change their own access. Removed staff keep their customer account.
The phone header now uses a smaller logo and a single-row Menu control.

Existing verified accounts activate when an Owner adds them. Other invitations
expire after seven days and are accepted only by the exact verified Auth email
when that person visits `/admin`. Membership does not bypass MFA. Invitation
email is deliberately not sent; the form tells the Owner to share the `/admin`
sign-in destination. Accepted invitations disappear from the pending list.

Applied `20261223220000_staff_management.sql` to the authorized development
project after rollback validation and regenerated database types. Owner-only
directory and mutation RPCs use the acting user's verified session. Mutations
serialize authorization with the existing membership guard, retain last-Owner
protection, reject self changes/stale member versions and use command replay for
idempotent retries. Membership and invitation changes are audited. Existing
staff were not changed. A transient validation gateway error was followed by
read-only state inspection before retrying; no partial migration was retained.

Validation passed: **234 unit tests**, TypeScript, zero-warning ESLint and the
optimized connected build. `npm run test:staff-management` passed actual add,
role/save, cancellation, confirmed/new-account activation, expired/cancelled/
unverified-email rejection, MFA enforcement, retained customer accounts, immediate
revocation, stale-version and retry checks, and competing Owner revocations. It
also checked controls and no page overflow at eight widths from 320 to 1920px.
The complete admin access regression passed, now including GET/POST staff APIs,
and all nine admin routes passed five-width layout and Support restrictions.
Mobile menu Escape/focus behavior was verified. No runtime errors were recorded.

Disposable identities and their invitations were removed; no real staff account,
email, order or payment was changed/sent. Immutable synthetic audit evidence is
retained. Ignored assertions are in `tmp/staff-management-review/result.json` and
`tmp/admin-access-review/result.json`; final staff screenshots are in
`tmp/admin-connected-review/staff-390-current.png` and
`staff-1440-current.png` (these include a disposable inspection Owner before
cleanup). The optimized connected preview remains on port 3100.

## Operational admin workspace - 23 December 2026

Replaced the connected dashboard's promotional card with private order search
and direct shortcuts. Plain section titles replace editorial headings across
Overview, Orders, Products, Collections, Inventory, Inquiries, Staff and Activity.
Removed sidebar/footer slogans and the repeated environment strip; the Test Mode
badge remains. Headings, metric cards, navigation and queue rows use less space.

The overview now has Today/7-day/30-day IST presets, custom dates, a working
server refresh and six direct queues for fulfillment, inquiries, stock,
returns/cancellations, payments and refunds. Queues are labelled as all open
work; date filters apply to financial totals. Presets reset draft field values
to the selected range. Payment definitions remain available in a collapsed
disclosure. Recent orders show payment and fulfillment state and role-permitted
totals. Support has no financial totals, date controls or catalog shortcuts.

Fixed native date-field overflow at 320px. Phone/tablet layouts place order
search before recent orders. Search still uses the protected POST/private cookie
flow so customer queries do not enter URLs. No schema or permission change was
needed.

Validation passed: 231 unit tests, zero-warning ESLint, TypeScript and optimized
connected build; `npm run test:admin-overview` covers eight widths (320–1920px),
queue navigation/filters, presets/drill-down dates, invalid-date recovery,
server refresh, private search and Support projection. All nine connected admin
routes also passed the five-width MFA Owner/Support layout check. No runtime
errors were recorded. Only disposable staff identities were created and removed;
no operational record, email or payment was created. Ignored final screenshots
and assertions are under `tmp/admin-overview-review`. The optimized connected
preview remains on port 3100.

## Dedicated login, signup and admin verification - 23 December 2026

All seven connected authentication/admin scripts passed: password/setup/recovery
and signup confirmation, additional entry/validation/real OTP checks, email-code
UI, initial MFA enrollment and unfinished-setup recovery, browser-restart session
retention, admin page/API/database permission boundaries and nine-route staff
layout/role checks. The 24 targeted auth unit tests and zero-warning lint for the
verification scripts also passed. No application fix or rebuild was needed.

Added `npm run test:auth-entry` and extended the MFA setup regression to confirm
a newly enrolled factor through the website. Disposable users and factors were
removed. All email-capable sends were intercepted; real SMTP delivery was not
retested. See [the authentication report](auth-flow-verification-2026-12-23.md)
for exact coverage, commands and limits.

## Comprehensive controls audit - 23 December 2026

Reviewed storefront, account and staff controls across eight widths from 320 to
1920px. The final connected inventory covered 320 page/state and viewport
combinations and 4,304 repeated control measurements, with no reported overflow,
field sizing, clipped action text or label issues. Fixed oversized full-page
search styling, small model file-picker text and the 40px Remove file target.
The running preview serves the compact search dialog; the chat screenshot shows
the previous markup and an existing tab needs a refresh.

All 42 fixture browser journeys and 231 unit tests passed, as did TypeScript,
zero-warning ESLint and both optimized builds. Connected checks passed for
password/recovery/MFA, seamless account navigation, address CRUD, admin access
and layout, private per-color product media, and actual STL/OBJ private upload,
staff review/download and estimate persistence/permissions. Temporary identities
and this run's synthetic print/address data were removed. No real email or
payment was sent; global expired-file cleanup was not run. The optimized
connected preview remains on port 3100.

See [the detailed audit](control-audit-2026-12-23.md) for coverage, evidence,
reproduction commands and the remaining commercial/policy launch dependencies.

## Compact mobile search panel - 23 December 2026

Replaced the modal's desktop-sized underline field with a bounded 16px input,
short placeholder, fixed search icon and a conditional 44px Clear control. A
single focus treatment surrounds the whole field rather than an oversized
outline around its shrinking text area. The 640px-capped dialog uses viewport
insets, a compact fixed header and a sticky input within its scrolling body.
Result thumbnails show complete images, with smaller names/meta and tighter
row spacing. Shared full-page search styling remains independent.

Clearing restores catalog suggestions and input focus immediately; typing clears
old errors/results, and empty suggestion refreshes no longer insert a loading
line above the list. Query length matches the existing 200-character API/page
limit. Debounce/abort, errors/retry, Enter submission, Escape/focus restoration
and native dialog focus containment remain in place.

The two new browser journeys passed against the final optimized connected
preview, covering 320x568 through 1440x900 and short views at 740x360/390x360,
field/panel bounds, 44px Clear target, contained thumbnails, sticky input and
close reachability, keyboard containment, query clearing/focus, suggestions and
Enter navigation to real lamp results. Five targeted fixture development
journeys also passed, including stale-search cancellation, error recovery and
short-screen overlays. TypeScript, zero-warning ESLint and both optimized builds
passed. Screenshots are ignored under `tmp/search-panel-review`. The temporary
server was stopped and the optimized connected preview remains on port 3100.

## Compact collections and one shared theme - 23 December 2026

Replaced the oversized cropped collection background with a shorter warm header
and complete product preview tiles. All-collections previews represent the
available categories; category pages use up to three of that category's product
images. The images come from the existing public catalog, so published photo
updates carry through. Phones omit the decorative previews and show the product
grid sooner. Heading/grid left edges align at all tested widths, and the first
product photo loads eagerly now that it is above the fold.

The user chose one consistent theme with no light/dark switch. The root CSS and
static Next viewport metadata now declare `only light`, preserving the shared
brand colors and native form styling under either device preference. Intentional
dark hero slides and footer sections remain part of the same design. No theme
toggle, duplicate dark stylesheet or theme preference storage was introduced.

Both new browser journeys passed against the final optimized connected preview:
nine collection viewports from 320 to 1920px, compact header and early product
visibility, complete preview images, two-column phone cards, aligned margins,
category-specific images, plus matching computed page/field colors under light
and dark device settings on home, collections, contact and login. Cached hidden
route trees are excluded when checking the active category. No browser errors
were recorded. The fixture sorting, color/gallery and empty-category journey
also passed alongside the new checks in development mode. TypeScript,
zero-warning ESLint and connected/fixture builds passed. Screenshots are ignored
under `tmp/collection-theme-review`. The optimized connected preview remains on
port 3100; the temporary development server was stopped.

## Full printer image in the studio section - 23 December 2026

The portrait printer image was being used as a wide cover background, cropping
the spool and base and enlarging the remaining frame. The homepage studio now
uses a real figure with a 2:3 contain-fitted photo, a separate caption below it,
and a bounded image width. A centered split layout and smaller, consistently
styled typography replace the oversized peach panel. Phones stack the complete
printer and text; tablet/desktop keep two columns. The source PNG was not edited.
The section has a `#studio` anchor.

The new browser regression passed against the final optimized connected preview
at 320/390/600/767/768/820/1024/1440/1920px, checking the source aspect ratio,
contain fitting, caption separation, column/stack geometry, no horizontal
overflow, link bounds/touch heights and navigation to the custom-print inquiry.
The studio and existing home section/tab journeys also passed in fixture
development mode. TypeScript, zero-warning ESLint and both optimized builds
passed. Screenshots are ignored under `tmp/studio-feature-review`. The temporary
server was stopped and the connected optimized preview remains on port 3100.

## Two lamp designs added - 23 December 2026

Added the newly supplied JPEGs as separate Twist Table Lamp and Fluted Glow Lamp
inquiry listings in Home. The original bytes remain unchanged; descriptive names,
visible form and model-specific price inquiries are used without inventing
dimensions, material, stock, electrical specifications or included lighting
parts. The showcase now has seven models and fifteen images.

Both lamps join the rotating hero, with warm brown and gold palettes. Its five
direct selectors and Play button fit one 44px-target row on phones; previous/next
controls sit in a small panel at the top of the product image. Pause, touch,
keyboard, offscreen and reduced-motion behavior remain intact. Hero destinations
are verified against the actual product slugs in connected mode.

Final validation passed 231 unit tests, zero-warning ESLint, TypeScript and both
optimized builds. The read-only model review passed 36 route/width combinations,
all seven inquiry handoffs/search results, image decoding and byte comparisons
for all fifteen supplied copies, with no browser errors. The hero review passed
26 viewports and all five themes at four additional widths, including stable
heights and 44px targets. Six focused optimized fixture journeys passed, covering
all five slides and wraparound, timer/pause behavior, mobile touch playback,
responsive layout, home navigation and media-failure recovery. Screenshots are
under ignored `tmp/real-model-review` and `tmp/home-hero-review`. The optimized
connected preview remains on port 3100, and temporary servers were stopped.

## Hero mobile and short-view corrections - 23 December 2026

Reorganized the hero into copy, product and shopping grid areas. Phones show the
heading followed by the complete product image/caption, then actions and slide
controls; desktop/tablet retain the split composition. Mobile type, spacing and
media height are smaller, and controls use the available width. Short landscape
screens use compact columns, with secondary text/indicators simplified only at
the tightest sizes. All image fitting remains contain. Caption dimensions stay
stable between the three products.

Changed hover pause from synthetic mouse events to pointer-type handling, so
touch input does not leave the carousel stuck in a desktop hover state. A new
touch-emulated browser regression verifies Pause/Play taps, rotation after Play,
manual next/pause and subsequent Play. Mouse-hover, focus, scroll visibility and
reduced-motion behavior continue to pass.

The final optimized connected review passed 26 portrait/landscape viewports from
320x568 through 2560x1440, including 568x320, 667x375 and 844x390. It checked full
images, geometry, no horizontal overflow, bounds/touch targets, collection and
custom-print links, and stable hero heights across all three themes at four
additional widths. No browser errors were recorded. Six focused optimized
fixture journeys passed, including touch playback and existing hero/media-failure
checks. TypeScript, zero-warning ESLint and connected/fixture builds passed.
Screenshots/results remain under ignored `tmp/home-hero-review`. The temporary
servers were stopped and the optimized connected preview remains on port 3100.

## Coordinated hero rotation - 23 December 2026

The hero now cycles between Ripple Device Stand (cream), Curious Cat Figure
(lavender), and Sculpture Controller Stand (deep green). Product photo, caption,
finish, destination and the background/text/button palette change together. The
initial slide remains server-rendered and preloaded. The small interactive hero
uses the supplied optimized images with fixed media geometry and 450ms fades;
inactive images are hidden from assistive technology.

Rotation runs every six seconds while the hero is in view. Hover pauses it;
keyboard focus and manual slide selection stop rotation until Play is selected.
Offscreen content stops its timer, and hidden tabs do not advance. Reduced-motion
preferences disable automatic rotation and transitions by default, with explicit
Play available. Direct slide, previous/next and play/pause buttons have 44px touch
targets. Paused captions announce manual changes without repeatedly announcing
automatic slides. Connected captions link to the matching products; fixture
captions retain valid collection destinations.

Final optimized verification passed the 13-viewport review (320–2560px including
landscape), all three themes at 320/390/820/1440px, image loads, bounds and tap
targets, plus collection/custom-print navigation with no browser errors. Five
focused optimized fixture journeys passed, including the two new carousel tests
for coordinated links/themes, keyboard controls, wraparound, timed rotation,
hover/focus/manual pause, scroll-out/return behavior, and reduced motion. Tests
wait for viewport intersection delivery before advancing the mocked clock.
TypeScript, zero-warning ESLint and connected/fixture optimized builds passed.
Screenshots/results remain in ignored `tmp/home-hero-review`. The connected
preview stays running on port 3100; the temporary fixture server was stopped.

## Responsive hero redesign - 23 December 2026

Replaced the dark photo-overlay hero with a warm, product-led composition using
the owner's supplied red Ripple Device Stand image with a laptop. Copy and image
use separate columns on tablet/desktop and stack below 768px. The complete image
uses contain fitting, with a linked product caption. Collection/custom-print
actions and caption links have at least 44px tap areas. The existing two-line
headline is retained with revised scale, contrast and spacing. A server-rendered
HomeHero component and CSS module isolate the design from other page banners;
obsolete real-model-hero overrides were removed.

The read-only `node scripts/verify-home-hero.mjs` review passed 13 viewports from
320 to 2560px, including 844x390 landscape, against the optimized connected
preview. It checked image decoding/contain fitting, heading bounds, separate
copy/image geometry, link bounds and touch heights, collection/custom-print
navigation, and no page overflow or browser errors. Screenshots/results are in
ignored `tmp/home-hero-review`. Three focused optimized fixture browser journeys
also passed: home section/tab navigation, mobile hero/header/footer proportions,
and content recovery on image failure. TypeScript, zero-warning ESLint and both
optimized builds passed. The local connected preview remains on port 3100; the
temporary development and fixture servers were stopped.

## Additional owner model images - 23 December 2026

Added the five newly supplied PNGs without altering the source bytes: three
views of the Ripple Device Stand and red/black views of the Curious Cat Figure.
They form two additional inquiry listings in Lifestyle and Home, bringing the
showcase to five models and thirteen images. Prices, measured fit, material and
stock remain unasserted; both use the existing model-specific inquiry handoff.
The two cat images share one gallery rather than becoming invented stock SKUs.

All 231 unit tests, zero-warning ESLint and the optimized connected build passed.
The read-only connected browser check passed 28 route/width combinations at
320/390/820/1440px, all gallery image loads and switches, five inquiry subjects,
search for every model and the cat search dialog. All thirteen public source
copies match the supplied files byte for byte, with no browser errors. The
updated optimized local preview remains running on port 3100. No database or
payment records were changed and no inquiry was submitted during verification.

## Owner model photographs - 23 December 2026

Replaced public sample imagery with the owner's eight original photographs,
grouped into Sculpture Controller Stand (four views), Monkey Banana Hanger (two)
and Patterned Keychain Cases (two). The connected storefront hides only the
known six development seeds and shows these three inquiry listings; other actual
published products remain. No database catalog identity, stock, payment or order
record was changed. Published products using the new slugs automatically take
precedence when commercial specifications are ready. Fixture data remains
separate. See `docs/real-model-photography.md` for provenance and the admin handoff.

Price, stock and material/dimension facts have not been invented. Inquiry
configuration is rejected even for restored carts and deferred stock validation.
Request a price carries a whitelisted model name into the existing inquiry
subject; search also displays request pricing. All eight source copies were
verified byte-identical. Galleries use contain fitting, and photos are not
automatically recolored into unsupported variants.

`npm run test:real-models` performs a read-only connected browser review at
320/390/820/1440px: 20 route/width checks, all eight gallery photos decoded and
switched, two-column phone browsing, three model-specific inquiry handoffs,
API/dialog search, no misleading free-price/cart controls and no browser errors.
Screenshots/results are ignored under `tmp/real-model-review`. The five new unit
regressions cover sample replacement, publication precedence, cart rejection,
actual photo files and mixed price sorting (231 total tests).

Final validation passed: 231 unit tests, 32 optimized fixture browser journeys,
the connected real-model review, TypeScript, zero-warning ESLint and optimized
connected/fixture builds. The final connected preview is running on port 3100;
the temporary fixture server was stopped. The connected review waits for the
partial-prerender replacement tree to settle before counting headings. No form,
email, order or payment was submitted by the model review.

## Explicit color-photo assignment and preview - 23 December 2026

Confirmed that published SKU options already support their own primary image: selecting a color switches its photo and price/availability, and the cart uses that variant image when supplied. The development catalog falls back to the main image because matching finish photos have not been assigned. No image is automatically generated or recolored.

Improved the connected product editor with a thumbnail-backed Photo for [finish] selector, missing-photo guidance/counts, and a Preview color control that shows the matching image and adjusted price. The fallback is explicitly labeled. The publication checklist now covers every referenced gallery/variant image, matching the existing server approval rules. Photo selectors use explicit accessible labels and help text. No database schema, storage policy or public catalog records were changed.

The connected color-photo check uploaded two tiny private technical fixture images, exercised per-color thumbnail/photo/price preview, fallback, unapproved-photo publication blocking, saved mapping/reload and 320/390/820/1440px bounds. It passed using a disposable MFA Owner. The synthetic product was never published and was archived; the disposable identity was deleted. The private fixture, immutable assets/revisions and audit evidence are retained, with IDs under ignored `tmp/color-photo-review/fixture.json`. No order, payment or email was created. All 226 unit tests, 32 optimized fixture browser journeys, TypeScript, zero-warning ESLint and both optimized builds passed. The home geometry browser regression now waits for its streamed header/hero before measuring. Repeat the connected check with `npm run test:color-photos -- --reuse` to reuse its existing private fixture. The local connected optimized preview includes these controls.

## Product page visual redesign - 23 December 2026

Reworked the mobile product detail hierarchy after the user's screenshot showed a top-heavy intro. The gallery now leads, with smaller thumbnail controls and a live photo count. A compact title and single price/availability row follow the image. Redundant mobile brand/category text and the oversized availability pill are removed; the price and stock state fit the initial 320px phone viewport. Color-specific photo notices sit directly beside the color choices. The mobile subtotal uses a quiet divider instead of another large boxed panel.

Long descriptions and specifications are organized into native, keyboard-operable About this piece and Details & care disclosures. All product copy, sample provenance, material/care information and color-photo limitations remain available. Desktop retains its two-column gallery/purchase layout. Product configuration, prices, personalization, stock constraints and cart behavior are unchanged.

Visually inspected the connected sample product and a long-title case at phone widths, along with purchase controls and opened specifications. The responsive browser regression checks the gallery/title order across 320-1440px, visible phone pricing, native disclosure keyboard toggling and personalized add-to-cart. All 32 optimized fixture browser journeys, 226 unit tests, TypeScript, zero-warning ESLint and both optimized builds passed. The connected product route returned 200 after the local preview restart. Screenshots are ignored under `tmp/mobile-design-review/product-final/`. No database, authentication, live payment or deployment changes were made.

## Compact phone cards and menu - 23 December 2026

Removed the below-360px single-column product fallback shown in the user's screenshot. Phone grids now use two columns throughout 320-600px, with tighter card padding, 13px titles, smaller gaps and correctly sized image requests. Color controls retain 44px buttons and local horizontal scrolling when required. The menu now has a 340px maximum width, an 18px heading, 16px medium-weight links, lighter grouping and a clear active item instead of oversized text and repeated dividers.

The phone browsing regression now verifies two columns and no page overflow at 320/340/360/390/430/600px, exercises color/image selection at 320px, and checks the compact menu typography and navigation. All six responsive browser journeys, zero-warning ESLint and both optimized builds passed. The connected optimized preview at `127.0.0.1:3100` was restarted with this revision. No authentication, database or payment behavior changed.

## Mobile visual refinement - 23 December 2026

Retained the desktop direction while giving phone layouts their own proportions: centered logo and compact header, a shorter two-line hero, concise benefit tiles, smaller editorial panels, and a continuous studio image/copy section. Catalogs use two columns from 360-600px, with a single-column fallback below 360px. Color selectors move below the card image and retain 44px controls; a compact next-image button keeps every gallery image reachable. Product titles, summaries and prices appear before the gallery on narrow screens. Image sizes now reflect the smaller cards and footer printer.

The footer retains the real printer as a small image/caption row beneath aligned help/resource columns. Account navigation becomes one horizontally scrollable row on small screens, with the active section scrolled into view without moving the page vertically. The mobile menu's Account link now opens `/account`, retaining an existing signed-in session instead of sending everyone directly to login. The shared account layout, private preloading, server authorization and MFA flow remain in place.

Compared phone screenshots of the home, catalog, product, custom-print, login, navigation and footer views, and compared the desktop homepage against its earlier capture. The 152 public/fixture route-width bounds checks passed; 143 connected customer/admin/MFA layout checks also passed. New browser regressions verify phone card columns, usable color/image controls, centered branding, a two-line hero and compact aligned footer. All 32 optimized-build browser tests, 226 unit tests, TypeScript, zero-warning ESLint and both optimized builds passed. The account navigation regression repeated at the final local URL with 53-141ms section switches, no loading flashes, current saved changes, session isolation and sign-out/Back denial. Disposable users and addresses were removed; no email, inquiry, product, order or payment was created by the connected checks. Screenshots remain ignored in `tmp/mobile-design-review/`.

The local connected review at `127.0.0.1:3100` runs the refreshed optimized build with the existing development services and Test Mode payments. No public deployment or live-payment configuration changed.

## Seamless account navigation - 23 December 2026

The four account sections now share a persistent route-group layout. Their URLs remain `/account`, `/account/addresses`, `/account/orders` and `/account/security`; login and individual order records retain their separate layouts. Section content can preload through Next's explicit per-link prefetching, with a 60-second `use cache: private` lifetime. In optimized builds this keeps rendered account output in the browser router's memory without a shared server cache across requests. SDK session checks remain inside the private render, request-time session deferral remains intact for uncached callers, and private HTTP responses retain `no-store`. Individual order/payment details and all protected mutation APIs continue to verify current server state.

Successful profile/address mutations invalidate the verified user's account tag and refresh the router, so returning to a tab immediately shows saved edits. Profile saves now refresh the router as address saves already did. No authentication, ownership, staff-role or MFA policy was weakened. No account content is put in localStorage or sessionStorage.

The new `npm run test:account-navigation` check observes actual completed background RSC responses, then delays any click-time RSC requests by 1.5 seconds. Six optimized-build section switches took 55-181ms on the temporary preview and 39-162ms on the final `127.0.0.1:3100` preview, retained the same navigation DOM node and produced zero loading-text flashes. Both runs also passed profile/address save-and-return freshness, Back/Forward navigation, separate-session isolation and sign-out/Back denial. The existing connected-account test now observes real browser-generated security RSC requests; the earlier manually constructed prefetch cache key is rejected with 404 in optimized builds. Its security navigation/reload, ownership, sign-out and retained-cart checks passed.

All 226 unit tests, TypeScript, zero-warning ESLint, both optimized builds and all 30 fixture browser journeys passed. The product reflow assertion now waits for streamed product content before measuring its bounds. Test-created customer/address data was removed. The local review at `127.0.0.1:3100` now runs the optimized connected build against the same development services and Test Mode payments. `next dev` intentionally disables route prefetching, including manual prefetch calls; use the optimized preview to assess navigation speed. A first visit, expired data or a cold prefetch still requires network work.

## Responsive layout review - 23 December 2026

Aligned the admin shell and menu at 850px, allowed heading actions to wrap, stacked overview panels before they become cramped, and made sidebar navigation scrollable on short screens. Product pages retain two usable columns from 768px; smaller screens stack the gallery and details. Empty carts use the full content width with a smaller utility heading. Search and navigation dialogs scroll their content while keeping the close control visible, and use dynamic viewport height. Model-preview controls have 44px touch targets, and model-unit, sort and newsletter inputs retain readable mobile text sizes. Authenticator panels now have separate embedded/standalone spacing, bounded headings and compact navigation.

The public/fixture audit covered 19 routes at eight widths (320, 390, 600, 768, 820, 900, 1024 and 1440px), with no document overflow, offscreen controls, clipped headings or uncaught browser errors. The connected development review covered 13 states at 11 widths, including both sides of the product/admin breakpoints: profile, address cards/editing, password settings, private order history, filled cart, checkout address/review, local OBJ preview, admin overview/product creation, and standalone/embedded MFA. These 143 bounds checks passed with real synthetic customer/staff sessions. Screenshots were inspected for phone, tablet and desktop layouts. Tables retain their intentional local horizontal scrolling.

Four new browser regressions cover tablet product purchasing, workspace navigation at 800-850px, short-screen menu/search close controls, and full-width empty carts. All 30 fixture browser journeys and 226 unit tests pass, together with TypeScript, zero-warning ESLint and both optimized builds. The connected reviewer is repeatable with `npm run test:responsive-connected` against the local development server; output and screenshots are ignored under `tmp/responsive-review/`. It uses disposable confirmed customers and MFA staff, removes its accounts/address, and sends no email, enquiry, payment or order. The checkout check stops after calculating a quote. This is browser-emulation evidence; physical-device and production acceptance remain separate checks.

## Account security prefetch timing - 23 December 2026

The security page's Supabase session path could read Date.now() during partial prefetching, including when the account overview prefetched its security link. The shared createSessionClient helper now awaits next/cache io() before reading cookies or constructing the Auth SDK. This keeps session work at request time across private callers. Existing Suspense shells, membership/MFA enforcement and private response headers remain in place.

A new unit regression holds the IO promise unresolved and verifies cookie access/SDK initialization wait for it. All 226 unit tests, TypeScript, zero-warning ESLint and the optimized connected build passed. The actual connected-account browser regression passed a signed-in security RSC prefetch, link navigation and reload with no timing error or development overlay. Address editing, cross-customer ownership denial, shopper-to-admin denial, sign-out, Back denial and retained-cart checks also passed. The disposable users and their profiles/addresses were removed. No real user password, factor or email delivery was changed.

## Optional custom-print models and manual estimates - 23 December 2026

The user selected STL/OBJ uploads and estimates saved in admin for manual customer follow-up. Custom-print enquiries now have an optional model field with a worker-parsed interactive preview, rotation/zoom/reset, dimensions, mm/cm/inches selection and a static fallback. Files up to 20 MB / 150,000 triangles upload directly to a private Supabase bucket, are checked on the server and are associated atomically with their matching enquiry. Anonymous text-only enquiries remain supported. Rate limits, immutable upload paths, size/checksum/geometry checks and expiry bound the staging flow; duplicate final requests reuse the same enquiry and file. No automatic pricing, email or production job is created.

Active MFA-verified staff review or download models from the inquiry queue. Owners/Managers save a versioned INR estimate, lead time and notes; Support reads the model and estimate. API and database guards prevent customer reads or unauthorized pricing. The applied migration adds two RLS-protected tables and the private bucket; generated database types are updated. Existing migrations are unchanged. Expired unattached slots are cleaned opportunistically and through a CRON_SECRET-protected maintenance endpoint/guarded development CLI. Hosted scheduling remains a launch configuration step, as described in docs/custom-print.md.

Both full connected browser workflows passed optional/no-file submission, genuine private STL/OBJ uploads and previews, physical units, lost-final-response retry without duplicates, staff source-byte download, saved estimate/version conflicts, customer and Support boundaries, invalid geometry, wrong attachment keys and expired staging cleanup. The final run also denied direct estimate RPCs for Support/customers and denied customer estimate-table reads. Three widths had no overflow or runtime errors. The no-WebGL static fallback passed and kept the valid file submittable. Synthetic enquiry/file/account data was removed; append-only synthetic estimate audit events remain. All 225 unit tests, TypeScript, zero-warning ESLint and both optimized builds pass. All 26 fixture browser tests passed against the final optimized server in 1.3 minutes. Development cleanup dry-run found zero expired unattached records. Client bundle inspection found no configured server credential values in 74 artifacts. No email or payment was sent.

## Admin entry authorization - 23 December 2026

An ordinary signed-in account could reach the staff authenticator screen because the page checked MFA before staff eligibility. No unauthorized operational-data access was reproduced. Admin entry now checks active membership before offering staff MFA; ordinary or revoked accounts redirect to /account, anonymous users go to sign-in, and only an active member can reach staff verification. A server-only, uncached lookup checks the provider-verified user's exact UUID in staff_memberships. This is necessary because membership RLS intentionally hides rows at aal1. The result grants eligibility only: operational queries still use the user's client, and require matching provider-verified aal2 claims, the appropriate role and existing database policies. No database policy or schema was weakened. The operations endpoint now uses the same central requireStaff guard as order search and image upload/download. Anonymous API calls return 401 and ineligible/unverified calls return 403. The fixture admin API remains unavailable in connected mode.

Read-only membership inspection found active real staff only among the explicitly approved administrator addresses; no real membership was changed. The new npm run test:admin-access passed all nine admin page routes and every connected admin API for ordinary accounts, including genuine MFA and spoofed owner profile metadata. It also passed anonymous denial, password-only Owner gating, verified Owner access, immediate revocation of that same disposable Owner session, private response headers, fixture API isolation and direct database/RPC denial. No operational writes, email or payment were created. Result booleans/statuses are ignored under tmp/admin-access-review. Browser navigation is checked for streamed page redirects; API status codes are asserted directly.

All 217 unit tests, TypeScript, zero-warning ESLint and the optimized connected build passed. Database admin permission/invariant checks passed inside a rolled-back transaction. Client bundle inspection found no configured server credential values in 60 artifacts. Eligible-staff QR rendering and unfinished-enrollment recovery passed. The optional repeat of the remembered-session test passed password sign-in, initial MFA and provider refresh, then stalled during persistent Chrome close/reopen; no new complete browser-restart result is claimed (the earlier 22 December result remains separate). Cookie/session persistence code was unchanged. The stalled test was stopped and only its disposable Chrome processes/profile were removed. Network stalls during fixture cleanup were resolved with a separate bounded cleanup: five completed-check identities and the final stopped-test Owner were removed, with zero matching disposable identities without orders remaining. Test SDK fetches now have bounded timeouts. Genuine customer or staff credentials were never logged or changed.

## Address book usability - 22 December 2026

Saved addresses now opens with a compact empty state or address cards. Add an address opens the editor on demand; edit opens the same prefilled form. Contact and locality fields share desktop rows, street fields span the form, and narrow screens use one column. The form retains native autocomplete and Indian phone/PIN validation, adds examples and mobile-friendly keyboards, and has Save/Cancel actions. Cancelling preserves existing records. Cards omit blank optional address lines and use an inline Keep/Remove confirmation. Failed requests retain the form values or existing card, while pending operations disable controls and a busy guard prevents duplicate in-flight writes. Form/error focus and success announcements support keyboard and screen-reader navigation. Account ownership checks, database policies and API contracts are unchanged.

npm run test:address-book passed real disposable-customer creation, editing, reload persistence and deletion; cancellation for add/edit/removal; native invalid-PIN rejection; intercepted save/removal failures without data loss; duplicate-click protection; and focus handling. Empty, open-form and two-card layouts passed at 1907, 1440, 800, 390 and 320 px without horizontal overflow or runtime errors. The temporary customer was deleted after verification. Screenshots/results are ignored under tmp/address-book-review. TypeScript, zero-warning ESLint and the optimized connected build passed. No email, payment or real customer address was changed.

## Cart drawer balance - 22 December 2026

The cart drawer is capped at 480 px with a compact header and close control. Its empty state has a bag icon, a short heading, a separate description and a spaced compact shopping action, centered in the remaining drawer area. The drawer header stays visible while its content scrolls, including on short screens. Initial focus moves to the cart heading instead of displaying an oversized close-button focus ring on open; the close button retains a keyboard focus indicator. Shift+Tab from the initial heading wraps to the last action, and Escape still restores opener focus. Product, price, stock and checkout behavior are unchanged.

Actual connected-browser checks passed five empty layouts (1440×1000, 740×1030, 390×844, 320×740 and 740×360) and four filled layouts. No horizontal overflow or runtime errors occurred; shopping navigation, removal to empty, keyboard containment, header visibility and Escape/focus restoration passed without any account or purchase creation. Ignored screenshots/results are under tmp/cart-layout-review. TypeScript, zero-warning ESLint and the optimized fixture build passed. Five targeted browser regressions passed against that build: cart focus/removal, invalid-cart explanation, cart persistence/demo checkout, search focus restoration and mobile navigation.

## Account page proportions - 22 December 2026

The connected profile, saved addresses, order history and security pages now share a scoped account shell. The storefront's display typography no longer controls account headings: the account title is 30–38 px, content headings are 21–23 px, the layout is capped at 1120 px and profile fields at 580 px. The sidebar has icons and an accessible active-page state, while Save profile uses a compact button. The security panel avoids a nested card. Navigation wraps on small screens and long account email addresses wrap inside the panel. Login, session retention, staff MFA and account API authorization are unchanged.

The actual connected profile was checked at 1886, 1440, 800, 390 and 320 px, with addresses/security/order history also checked at 1440, 390 and 320 px. No horizontal overflow or browser runtime errors occurred. A disposable customer's profile save and reload passed; that customer was deleted after verification. Screenshots and numerical results are ignored under tmp/account-layout-review. TypeScript, zero-warning ESLint and the optimized build pass. This is account presentation work, not production launch acceptance.

## Remembered admin session - 22 December 2026

The user chose password sign-in with a remembered authenticator session. A valid authenticated session now redirects from the login page to its safe requested destination before any new sign-in form is rendered. The Account utility links to /account instead of starting another login. This avoids replacing an already verified session with a fresh password/OTP session. Explicit browser persistence and automatic refresh remain enabled using Supabase's supported session cookies; no fake remembered-device or MFA claim is introduced. Staff memberships and aal2 policies are unchanged, and refunds still require recent step-up.

The development localhost/127.0.0.1 aliases now use native host-based Next redirects for account/admin/checkout paths, preserving a single host's cookies. Proxy host normalization otherwise turns that destination into a relative URL; the native redirects are verified end to end. They are disabled for fixtures and hosted environments. The returning-session Auth SDK read is request-only behind io() and Suspense, as required by installed Next 16.5 partial-prefetch guidance. The admin logout control uses an explicit logout icon/tooltip.

npm run test:admin-session passed actual password sign-in, initial MFA denial/verification, persistent cookie expiry, provider refresh retaining aal2, closing/reopening the actual Chrome profile, direct login-page resumption, local-host alias navigation and explicit sign-out that stays effective after another browser restart. The disposable Owner and browser profile were removed; only boolean evidence remains in ignored tmp/admin-session-review/result.json. Real-session account ownership, address editing, sign-out/Back denial and retained-cart regressions also passed. No email or real user password/factor/membership change occurred. The connected development server was restarted with backend network access and remains on port 3100.

TypeScript, zero-warning ESLint, 204 unit tests and both optimized builds pass. The optional email-code UI check passes with all requests intercepted. All 26 fixture browser journeys passed against the final optimized server. The production checklist remains 22/60; full launch/recovery acceptance is separate.

## Existing-account sign-in guidance and compact login - 22 December 2026

The user attempted signup for an already-confirmed admin account and saw an unqualified confirmation-code screen. Supabase may obscure a duplicate signup response; the interface now gives conditional new-account instructions and an explicit **Use email sign-in instead** action. This preserves the entered address and requests the sign-in OTP endpoint rather than repeating signup. Allowlisted method=code/reset links open the intended flow directly, and method changes clear the client-only countdown while provider limits remain enforced. The user subsequently confirmed receiving the real sign-in email through the corrected existing-account path. This confirms that send; it does not establish general sender deliverability or a newly completed MFA/admin session.

In parallel, the shared login shell was reduced to a short heading, the relevant fields/actions, brief code instructions when needed, Terms/Privacy links and one printer-panel headline. Repeated marketing paragraphs, eyebrow/backlink, step indicator, captions and the extra password-setup paragraph were removed. Action links have explicit spacing and wrap. Five-width checks found no overflow; the password form panel contains fewer than forty words.

The duplicate-signup regression uses an obscured mocked provider response, verifies conditional copy, retains the email when switching methods and observes exactly one signup call plus one sign-in-code call. All requests in that test and the email-code UI regression are intercepted. The actual disposable-account password/signup/recovery/MFA acceptance also passed without sending mail. TypeScript, zero-warning ESLint, 197 unit tests and both optimized builds pass. All 26 fixture browser journeys passed against the final optimized server in 39.8 seconds. Production-plan progress remains 22/60, and no real user's password, membership or authenticator was changed.

Image-storage inspection confirmed the existing private catalog-media Supabase bucket, WebP-only stored objects and a 10 MB object limit. The application uploader accepts JPEG/PNG/WebP, validates/re-encodes WebP and stores asset metadata in the database. Only approved published versions are exposed through the public media route. Existing repository sample images remain separate from uploaded catalog media.

## Typography consistency - 22 December 2026

Three agents reviewed public, account and admin typography in parallel. The root layout now loads a single locally hosted Geist Sans variable font with next/font/local; the unmodified 28 KB font and upstream SIL Open Font License are included in src/app/fonts. The application no longer depends on a font-service request during build or browsing. A shared font token also reaches form controls and the admin; CDP confirmed the actual rendered connected-admin heading uses the custom Geist font.

Display headings keep their hierarchy with gentler tracking and leading. Small headings no longer inherit the tightly compressed display treatment. Public metadata/captions generally start at 12px, secondary text at 13?14px, body at 16px, and inputs at 16px. Admin body/tables use 14px with 12?13px metadata, normal-weight field values, wrapped compact headings and stacked phone metric cards. Login, recovery codes, password settings, checkout, order history/detail, product copy/cards, collection labels and footer text were reviewed for consistent spacing and readability.

Independent public checks passed 13 routes at 320/390/640/768/1280/1920px (78 combinations) after awaiting actual streamed headings and font readiness. No page/heading overflow or runtime errors occurred. The 640px case checks reflow equivalent to 1280px at 200%; it is not a claim of actual browser-zoom or screen-reader acceptance. Account checks passed six states/routes at five widths, including fully rendered authenticated security/history/checkout; admin checks passed nine routes and two real synthetic detail/editor routes at five widths. A final collection-eyebrow hierarchy correction also passed all five widths. Phone/desktop screenshots were reviewed under ignored tmp/typography-review/ and tmp/type-review/. Disposable MFA/customer accounts were removed, and no business record, email, order or payment was created by these layout checks.

TypeScript, zero-warning ESLint, 196 unit tests and both optimized builds pass. The retained optional email-code UI check passes with intercepted Auth calls. All 26 fixture browser journeys passed against the final optimized build in 38.5 seconds. The production task count remains 22/60; this styling pass does not close full quality/performance or launch acceptance.

## Password sign-in, signup and recovery ? 22 December 2026

Password is now the default connected sign-in method. Optional email-code entry remains, verified signup uses a confirmation code, and existing accounts can set/change a password at /account/security. Forgot-password recovery uses a code rather than a token-bearing URL. Staff MFA, active memberships, role checks and private account ownership remain enforced. Only the authorized development Auth configuration changed: minimum password length is twelve, secure password-change reauthentication is enabled, and recovery/reauthentication code templates are configured alongside the existing signup/sign-in templates. SMTP credentials and real users' passwords/factors were not changed.

**196 unit tests in 21 files, zero-warning ESLint, both optimized builds and all 26 fixture browser journeys pass** (43.0 seconds for the optimized-server browser suite). Actual disposable-account acceptance verified passwordless account setup, incorrect/correct password sign-in, persistent sessions, consumed-code replay denial, recovery password replacement with old-password rejection, confirmed signup, password-only staff denial, actual authenticator verification and five-width password/signup/recovery layouts without runtime errors or overflow. Desktop/phone sign-in screenshots were reviewed. Optional email-code UI and real-session customer isolation/sign-out/Back tests pass. The older-session nonce UI was separately simulated with both password/email requests intercepted; this is not a claim that an actual 24-hour-old session was exercised. All generated signup/recovery proofs stayed in memory and no emails were sent by the tests.

Sixty-two client artifacts across both builds contained none of the configured server credential values. Disposable password-test accounts and staff memberships were removed. Recovery-template configuration is verified; delivery to a real external inbox remains a separate service check. See [password authentication](password-auth.md) for user steps, environment configuration and precise test boundaries. Production plan progress remains 22/60; no production deployment, live payment or real password change occurred.

## Connected admin expansion and redesign ? 22 December 2026

This checkpoint supersedes earlier descriptions of unfinished order administration, catalog publication, stock adjustments, fulfillment and refunds. The connected workspace now has a forest-green sidebar using the real logo, responsive dashboard, filtered queues and working catalog/media, collection, inventory and order screens. Twenty-five immutable forward migrations are applied; thirty public application tables have RLS. Existing required staff MFA and membership checks remain enabled.

- **186 tests in nineteen files**, zero-warning ESLint and both optimized connected/fixture builds pass. All **26 fixture Playwright journeys** pass against the optimized fixture server (59.3 seconds). A prior dev-server browser run was interrupted after route-navigation diagnostics; blog/policy parameter reads were moved beneath Suspense using the installed Next 16.5 guidance, then both builds and the complete optimized-server suite passed.
- Rollback-only connected-foundation, checkout and admin SQL checks pass. Admin checks include incomplete/stale publication rejection, private media, versioned/idempotent inventory writes, reserved-stock protection, unpaid/held fulfillment rejection, ordered transitions, safe tracking, private notes, role denials, refund commitments/replay/regression, inspected and cumulative return limits, and half-open IST refund-only periods with negative net collections.
- The connected layout check loaded nine actual admin routes using a disposable real MFA Owner at 320/390/768/1280/1920 pixels with no page overflow or runtime errors. A separate real MFA Support browser could not see capture aggregates, product creation or inventory navigation. Desktop and phone overview screenshots were reviewed under ignored tmp/admin-connected-review/.
- The actual connected acceptance journey uploaded/re-encoded a private synthetic image, verified unpublished/private access denials, published a complete labelled Test Mode product, received three units, saved a private price/name revision without changing the public catalog, and completed hosted Razorpay Test Mode netbanking. Shipping/delivery, staff-only notes, private history, a customer return request, staff inspection and exactly one explicit restock passed. Publishing the later revision preserved the original purchase snapshot.
- Acceptance order **F2-F0689CCB8E7B** captured **INR 100** and has **one stock consumption, one linked return restock, one shipment notification intent and two API-verified processed refunds totalling INR 100**. The refunds were INR 40 and INR 60. Two concurrent INR-60 requests competed for the remaining INR 60: one succeeded and one was rejected. Browser runtime errors: zero. Provider capture/refund evidence was fetched from the real Test Mode API; no real funds moved.
- Unit provider simulations cover a lost create response, retry without replacement, unique-receipt reconciliation, ambiguous receipts, failed verification after creation and pending-versus-processed evidence. A separate real database race between last-unit checkout and stock write-off allowed exactly one competing mutation and left every reservation backed by physical stock.
- Sixty client JS/map artifacts across the two builds were scanned for configured server credential values; none were found.

Verification commands and operating procedures are in [connected staff operations](admin-connected.md). Safe run references/screenshots are under ignored tmp/admin-connected-review/. Synthetic listings are archived; immutable test orders/ledgers and their required synthetic customer identities remain. Disposable staff memberships were removed. No email, real charge, real refund, real shipment or production deployment occurred in these automated checks.

The production plan is **22/60 tasks complete** (15 closed this pass, including accepted checkout prerequisites reused from the earlier change). Customer cancellation/return workflows operate with editable, labelled development windows; task 5.4 remains open for approved business-policy eligibility. Real staging product approval/demonstration, broader staging operational acceptance, staff-management controls, transactional email sending, public webhook delivery, hosting, monitoring/recovery and launch gates remain open. Notification rows are durable intents only; none were sent by this implementation. Restored Auth SMTP and the user's real Owner entry were confirmed separately below. No production-readiness claim follows from Test Mode acceptance.

## Earlier checkpoints

## Real Owner sign-in confirmed - 22 December 2026

After Brevo restoration, the QR rendering fix and activation of the matching approved membership, the user reached the connected admin workbench showing their Owner role. This confirms the real email-code sign-in, authenticator verification and active-membership gate for that account. The database check found two active approved Owners, one with a verified authenticator; one invitation remains pending. No pending or unverified invitation grants operational access.

Account task 8.2 is complete, including the previously recorded code-entry, cooldown/error and internal-return-path checks. Overhaul progress is **44/49**. This does not establish the full email-to-payment journey or unimplemented admin workflows. The connected workspace currently provides inquiries/status changes, private product drafts, catalog/inventory visibility and Owner staff/audit reads. Order administration, publishing/media upload, manual stock adjustment, fulfillment/refunds and financial reporting remain open.

## Authenticator QR rendering fix - 22 December 2026

Supabase returns the authenticator QR as a raw SVG data URI with a trailing newline. Next.js rejects that control character even with image optimization disabled, crashing enrollment. The staff UI now normalizes and URL-encodes the SVG payload before rendering. The setup secret stays in component memory; neither QR contents nor setup keys are logged or saved by the verification script.

Three focused regressions reproduce the original Next image exception, verify the normalized source renders and preserve already encoded input. All **165 tests in sixteen files**, lint, route typing/TypeScript and the optimized connected build pass. `npm run test:mfa-qr` creates a temporary confirmed synthetic customer without sending email, verifies actual Supabase QR image decoding and the code field at 390px, reloads and verifies that restarting setup replaces only that unfinished factor. It observed no runtime error or overflow and deleted its temporary account/factors. It grants no staff role and does not verify an MFA code. Real staff enrollment/access still requires the user's authenticator check on the website.

## Email sign-in re-enabled - 22 December 2026

The user reports that the Brevo suspension has been resolved. A fresh read-only Supabase Auth configuration check confirms custom SMTP, six-digit signup/sign-in code templates, 600-second code expiry and required email verification. Local `AUTH_EMAIL_ENABLED=true` now enables code requests at `http://127.0.0.1:3100/account/login`; staff MFA remains required. No SMTP credentials, roles or templates were changed.

The focused sign-in browser check passed email/code views, spaced-code paste, resend cooldown, invalid-code feedback, correcting an address and disabled controls before hydration. All Auth calls in this check were intercepted; it sent no email and does not prove restored delivery. Actual inbox delivery, verified sign-in and elevated admin access await the user's website check. Account and integrated acceptance tasks remain open until that evidence is available. The SMTP pause described in earlier checkpoints below is historical.

## Verified Test Mode checkout - 22 December 2026

Connected checkout now reserves stock, creates Razorpay Test Mode orders, verifies captured payment, handles signed webhooks through a durable inbox, reconciles uncertain requests and renders private immutable order history. Shipping fees, tax calculation and Indian PIN prefixes are editable in `src/lib/checkout-config.ts`; the initial values are visibly labelled development-only test settings. The ordinary local preview now enables test checkout and runs the payment worker. Email-code entry remains paused while SMTP is unavailable. No live payments or production deployment occurred.

The actual-provider acceptance used synthetic verified customers created by the admin API without email and an isolated loopback server. Razorpay's hosted Test Mode netbanking window completed its mock Success flow. Order **F2-574077E57760** was confirmed by server signature and provider API evidence: **one paid order, one consumed stock ledger entry, on-hand zero and reserved zero** for the isolated last-unit SKU. Repeating the callback, retrying order creation with the same reviewed request and processing duplicate signed local webhooks preserved those balances. A separate SDK-load failure checkout was cancelled and its hold released. The synthetic listing was archived; immutable test orders and only their required synthetic customers remain. No real money, email or fulfillment was involved.

| Check | Observed evidence |
| --- | --- |
| Last-unit contention | Two distinct customers reserved concurrently through separate requests; one succeeded and one received stock rejection. The cancelled winning hold released without changing on-hand inventory. |
| Database lifecycle | Rollback-only checks pass fee/tax rounding, missing fee settings, unserviceable PINs, stale prices, reservation retries, natural expiry, overdue paid-order protection, authorized-only evidence, duplicate/reordered failures, cancelled captures, late reacquisition and shortage review. |
| Private history | Owner history/detail show the verified order. Another customer's status request returns 404; anonymous status returns 401. Changed catalog price/name and archived listing do not change purchase snapshots. |
| Webhook receiver | Invalid signature rejected; exact signed body acknowledged after persistence; duplicate acknowledged; same event ID/different signed body rejected with 409. Durable inbox reached processed and captured stock stayed consumed once. These were locally signed HTTP requests with actual provider fact lookups, not genuine external provider delivery. |
| Retry and pause safety | Unit checks verify an ambiguous provider-create timeout never sends another create request. Browser SDK-load failure preserves fields and enables retry; explicit cancellation removes holds. New-order purchase flags do not remove history/reconciliation. |
| Scheduling | Database minute cron job is active; protected job rejects missing authorization and processes accepted requests. Local reconciliation worker runs every 30 seconds. Hosted scheduling still requires deployment configuration. |
| UI | History, order detail and resumed paid checkout pass 320/390/768/1280/1920px checks (15 combinations), with no overflow or uncaught browser errors. Paid/pending/authorized/expired/review rendering and escaped snapshots have focused tests. |

Lint, route typing/TypeScript, the optimized connected build and **162 tests in fifteen files** pass. All **26 fixture browser journeys** pass against the isolated optimized fixture build. The ordinary connected browser interaction check also passes Test Mode messaging, protected signed-out checkout, retained cart and intercepted form failures. An authorized payment presents status checking instead of another Pay action, and a resumed payment refreshes server state before opening the provider window. A scan of both builds found no configured server credential values in client artifacts. Captures and safe aggregate evidence are in ignored `tmp/payment-*.png` and `tmp/payment-*-result.json`. Payment tasks 9.1–9.6 are complete; overhaul progress is **43/49**. The complete email-code-to-payment journey remains unverified because Brevo sending is disabled. Genuine webhook delivery requires an approved reachable public HTTPS endpoint. Business terms, real product/media approvals, operational order administration, fulfillment/refunds, production readiness probes and launch approval remain open. See [payment setup and recovery](razorpay-setup.md).

The sections below are dated historical checkpoints; statements that ordering is unimplemented describe earlier states.

## Product and cart usability - 22 December 2026

Product pages now provide breadcrumbs, named color indicators and availability, a live item total including quantity and optional per-unit personalization, product-question links and related products from the active catalog. For example, two units at 99900 paise with a 30000-paise personalization surcharge show INR 2,598 before adding to cart. Valid requested sold-out variants remain selected and blocked; otherwise selection starts with available stock. Variant media is included in the gallery even when it is absent from general product images, and linked colors open their matching photo. Missing color-specific imagery is disclosed. Unconfigured connected care guidance is omitted.

Cart thumbnails reflect variant imagery. The explanation for removed invalid saved lines remains visible even when no valid items remain. Connected checkout is explicitly unavailable and offers a product-question route; it no longer sends an unsuspecting customer into the unavailable sign-in flow. Direct checkout URLs remain independently protected. Fixture mode retains its clearly labeled demonstration purchase. No order, stock reservation or provider payment implementation is implied by this UI work.

Final lint, TypeScript/route generation, **134 tests in eleven files**, and optimized fixture/connected builds passed. All **26 fixture browser journeys passed together**, including personalized totals, invalid-cart recovery, linked sold-out selections, reload preservation and navigation to another product. Product accessibility reference IDs now use React IDs to remain unique when Next retains hidden prior pages; browser assertions target the active page. The connected browser checks passed nine routes at five widths with no overflow or uncaught page errors, plus real catalog configuration/cart reload, unavailable checkout messaging, protected direct-checkout access and input preservation after intercepted inquiry/newsletter failures. Form attempts were intercepted; no email or payment was sent. Product/cart captures are in `tmp/storefront-improvements/`.

Real catalog/media approvals, full zoom/assistive-technology acceptance, restored email delivery, verified ordering and operational admin acceptance remain separate open work. No deployment or database mutation was performed in this pass.

## Sign-in design update - 22 December 2026

The connected and fixture sign-in pages now share a white form panel beside a dark studio photograph using the user's real printer image. The form has clearer typography, email/verification steps, contextual availability feedback and a stacked phone layout. SMTP remains disabled in the ordinary local preview. Screenshots and layout checks at 320/390/768/1440/1920px found no page overflow or uncaught browser errors. The updated asset manifest records the approved printer as the account artwork.

The 131 unit/API tests and fixture account-preview browser journey passed. Production builds include route typing/TypeScript. The focused `npm run test:signin-ui` check uses an isolated loopback preview with email availability enabled only in that process and intercepts every browser Auth request. It covers the email/code views, spaced-code paste, cooldown, invalid-code feedback, requesting a code after correcting an address and absence of active email controls without JavaScript. The connected layout may remain on its streamed fallback without JavaScript; these checks do not establish a complete no-JavaScript account experience. These are simulated provider responses, not proof of real delivery; no email is sent. Actual SMTP delivery and elevated staff acceptance remain open. Images are recorded in `tmp/signin-review/`.

The final isolated sign-in check passed against the optimized build. The final paused sign-in layout also passed all five widths. Ordinary local email availability remains disabled, and the isolated test/fixture servers were stopped after verification.

## Current connected checks - 22 December 2026

The latest optimized connected build, lint, TypeScript and **131 tests in ten files** pass. A fresh npm dependency audit reports zero vulnerabilities. A scan of 64 connected/fixture client artifact files found none of the configured server secret values. The connected browser check against the optimized local preview inspected nine public routes at 320/390/768/1280/1920px (45 route/width combinations), with no horizontal overflow or uncaught page errors. Product configuration and cart reload work with real development catalog records, and the protected checkout redirect retains the cart while email sign-in is unavailable. Inquiry/newsletter failure checks intercepted requests before the server, confirmed unchecked initial consent and preserved entered details. Earlier fixture evidence remains separate: all 24 fixture browser journeys passed together.

The real account/browser check uses temporary users created without email. It verifies saved-address editing, server sessions and ownership, cross-customer read/update/delete denial, shopper-to-admin denial, private caching, real sign-out even when browser storage cleanup throws, private-data denial on Back and retained cart contents. The sign-out storage bug found during this pass was fixed. The inquiry queue now exposes the full escaped brief and structured contact/request details to authorized staff; it has a collapsible phone menu. Focused server-rendering tests cover the inquiry projection, MFA gate, inactive membership and Manager denial of Owner records. Real elevated staff browser acceptance remains pending.

Brevo sending remains unavailable; local email-code requests are disabled, with existing sessions and required MFA preserved. The user currently reaches the unavailable sign-in screen, so a fresh real admin walkthrough needs restored/replacement SMTP. Temporary account cleanup completed successfully. Orders, reservations, verified payments, final catalog/policy/fee approvals, actual browser zoom, assistive-technology review and production deployment remain incomplete. Recorded progress is now 37/49 overhaul tasks and 7/60 production tasks; incomplete form/account/SMTP acceptance and broader operational admin tasks remain unchecked. See [connected development](connected-development.md) for commands and current boundaries. The dated sections below are historical evidence and may describe earlier schema or implementation states.

## Approved identity assets — 22 December 2026

The user-supplied `F2 Wallpaper (1).png` now supplies the storefront header/footer and admin logo, with its F2 lettering used in the browser icon. Layout clips the surrounding wallpaper; the supplied PNG artwork is unchanged. The user-supplied `printer_F2.png` replaces the footer illustration with the studio's Bambu Lab A1. Provenance and dimensions are recorded in the asset manifest; other concept product/studio images retain their pending approval status.

Headless Chrome loaded the supplied images at 320px, 390px and 1440px with no horizontal page overflow. Header/footer screenshots and the admin logo were visually reviewed in `tmp/branding-review/`. Application type checking, focused ESLint and the existing header test passed. This was a branding/layout check, not connected-commerce acceptance.

## Development database update — 22 December 2026

The earlier dated sections below remain fixture evidence. The authorized development project now has five applied migrations and 13 public application tables, each with RLS enabled. Staff membership/role protection and the targeted Owner bootstrap/recovery procedure (production task 3.1) are implemented. Structured inquiry/newsletter schema and constraints (overhaul task 7.3) are implemented. See [database foundation](database-foundation.md) for commands, the exact scope and recovery instructions.

Actual HTTPS Management API verification passed customer isolation, denied metadata-based staff self-promotion, anonymous/private-data denials, MFA-gated staff reads, Owner/Manager filtering, immediate revocation, final-Owner protection, append-only audit, quantity/consent constraints and duplicate inquiry/newsletter submission keys. Synthetic test identities and all their records were rolled back. Repeated migration and admin-bootstrap runs retained the original applied migration times and exactly two pending invitations. Script lint and application type checking passed.

Both approved admin addresses still need real verified Auth identities; there are no active Owners. No emails were sent or payments attempted. Catalog seed, runtime connected sessions/admin operations, order/payment/reservation tables and application acceptance remain pending. This database foundation does not establish a working connected storefront or production readiness.

Implementation: `overhaul-f2-labs-storefront`, 9 December 2026.

The user chose to continue with the fixture preview because connected service credentials are not ready. The completed preview includes the F2 Labs shell, original concept assets, homepage, catalog, product configuration, search, persistent cart, demo checkout/confirmation/history, editorial pages, contact/bulk forms, newsletter, account preview, and draft help/policy destinations.

## Completed checks

- 13 Vitest tests pass: environment failure behavior, integer pricing, personalization, stock limits across configured cart lines, sorting/search, cart restore/merge, and header identity.
- 13 Playwright journeys pass against the production server, covering category/gallery controls, selected-variant pricing, query history, search failure/retry, overlay keyboard focus, mobile navigation, cart persistence, sample checkout/cancellation/history, account previews, consent, inquiry failures, and storage/media failures.
- Layout checks cover home, collection, product, about, bulk, contact, blog, sign-in, cart and checkout at 320, 390, 768, 1280 and 1920 CSS pixels. Tests wait for streamed content before measuring overflow. No horizontal page overflow or uncaught browser errors was found.
- Desktop and phone review sheets were visually inspected under `tmp/visual/`. Full homepage captures are in `test-results/f2-labs-desktop.png` and `test-results/f2-labs-phone.png` after the responsive test.
- Primary text contrast pairs were measured: ink/orange 5.57:1, white/action orange 5.14:1, muted/white 5.63:1, footer text/teal 9.17:1. Studio emphasis uses the darker action orange on its light background.
- ESLint, TypeScript and the production build pass. Installed Next.js documentation was used for image preloading and pathname-dependent Suspense boundaries.
- A production request with `STOREFRONT_MODE=connected` and missing credentials returns HTTP 500 with a useful server configuration error rather than serving fixture success. The server's listening/readiness message alone does not mean configuration has been exercised; initialization is checked on a request.

## Pending acceptance

Connected Supabase schema/client integration, persistent forms, email-code authentication, protected profiles/orders, stock reservations, and Razorpay test payment verification are not implemented or accepted. No connected project was migrated, no real inquiry/email was sent, and no payment was attempted. Those tasks remain unchecked.

Task 10.1 remains open for final visual acceptance including actual browser zoom at 200%. Task 10.2 remains open for a complete assistive-technology, contrast and touch-target audit beyond the automated checks above. Task 10.5 requires connected services. Original concept renders, placeholder specifications and draft policies still need business approval or replacement with final material before commerce use.

## Connected development update - 22 December 2026

Subsequent work supersedes earlier statements that connected adapters are absent. The connected optimized build, lint, TypeScript and 127 unit/API tests passed. All 24 fixture Playwright journeys passed together against the separate production fixture server. Connected SQL checks passed in rolled-back transactions. Real HTTP checks verified inquiry persistence with duplicate retry protection and targeted cleanup, plus real server sessions, own-address persistence, cross-customer read/update/delete denial, shopper-to-admin denial, private caching and sign-out. Temporary account tests used admin-created confirmed users and sent no email; only their own users and cascaded records were deleted.

The user independently verified a real email code and reached MFA enrollment. Brevo later notified the user that sending was permanently disabled; new email-code requests are now disabled locally and the unavailable notice was verified over HTTP. Existing sessions and required MFA remain intact. Provider restoration/replacement, completed elevated staff acceptance, orders/reservations, payment verification and complete production readiness remain open. See [current connected setup](connected-development.md).

## Reproduce

Run the commands in README. To run browser checks against an existing production preview:

```powershell
npm run build
$env:APP_ORIGIN = 'http://127.0.0.1:3101'
npm run start -- --hostname 127.0.0.1 --port 3101
```

In another terminal:

```powershell
$env:PLAYWRIGHT_BASE_URL = 'http://127.0.0.1:3101'
npm run test:e2e -- --workers=2
```

The preview server remains available at `http://127.0.0.1:3101` for this session. Connected credentials belong only in local environment configuration.

## Credential-free production work — 10 December 2026

The production change is now 3/60 tasks complete: explicit environment/data/payment/purchase validation (1.2), a business launch-input record that blocks readiness when approvals are missing (1.4), and the responsive admin shell/list primitives with desktop/phone keyboard and return-context checks (3.4).

The isolated `/admin` fixture preview adds permission-filtered sample metrics and work queues, order snapshots/timelines/notes/fulfillment, catalog drafts, stock adjustments with reservation protection and ledger entries, inquiry follow-up and an activity log. These use server-side domain checks and version conflicts with disposable per-browser memory storage. The role selector is not authentication or MFA. See `admin-preview.md` for the storage limits and operator walkthrough.

| Production work | Evidence and remaining boundary |
| --- | --- |
| Release foundation 1.1 | Local Git initialized, pinned runtime, lockfile, CI configuration and local checks; initial commit, clean-checkout install/build and remote CI execution remain unverified |
| Environment isolation 1.3 | Configuration guards and project-reference tests exist; no hosting/Supabase projects have been provisioned or probed |
| Connected shopper prerequisites 2.* | Remain pending; no development credentials, migration application, real Auth, durable forms, inventory reservations or provider verification |
| Admin/domain workflows 3.5–6.* | Useful fixture workflows and invariant tests; connected persistence, staff MFA/row policies, approved publication and provider/outbox acceptance remain pending |
| Storefront quality 9.* | Contact form moved before phone imagery; first field spans y=476–528 at 390×844. Final assets, homepage acceptance, full assistive-technology/zoom and measured performance remain pending |
| Readiness 10.1 | Versioned liveness/public readiness responses and testable compatibility assessment; no real service/schema/worker/webhook probe adapter. Commerce readiness deliberately returns 503 |

Environment coverage includes the complete 48-case application/data/payment/purchase matrix, missing/invalid configuration, live-key rejection outside production, production-project mismatches, approval validation and protected-marker/schema evidence mismatches. Admin tests include direct role denials, no Support aggregates, stock reservation protection, stale writes, safe tracking, immutable purchased values, Kolkata boundary/refund events and queue/drill-down consistency.

Desktop and phone admin captures were visually inspected in `tmp/f2-admin-review/`. The five-width review at 320/390/768/1280/1920px found no page overflow; overflowing tables remain contained and keyboard scrollable. A single-browser review reported no uncaught JavaScript errors. The layout changes retain the original public URLs through the `(store)` route group. Sample-order storage now notifies prefetched history/confirmation views; preview forms remain disabled until their handlers hydrate, with POST fallbacks to avoid native GET submission of form values.

Local verification includes zero-warning ESLint, route type generation/TypeScript, the production build and npm dependency audit (0 vulnerabilities reported on this date). Remote CI, live service security testing, production recovery and launch gates have not run. No code was published, no project was migrated, no external message was sent and no payment was attempted. All business launch approvals remain pending.

Final results on the current implementation: **93 Vitest unit/API tests pass and all 24 Playwright browser journeys pass** against the production build at `http://127.0.0.1:3101`, using two Chrome workers. The browser suite includes desktop/phone filtered-page return context, permission denials, stock/audit updates, sample order fulfillment, inquiry notes, draft isolation, error/retry states, five-width reflow and no-JavaScript submission prevention. These results are fixture evidence only.


## 24 December 2026 ? Live-payment support

Implemented mode-matched Razorpay Test/Live requests; mode-snapshotted quotes/orders; callback, webhook and worker mode checks; live refunds with recent Owner MFA; and mode-separated admin metrics/queues. All verified signed-in buyers may use enabled checkout. No extra buyer allowlist or test-only amount cap was introduced; existing cart/provider/database limits remain. Approved fee/tax/PIN settings may now be supplied through server-only CHECKOUT_CONFIG_JSON. Live receipts/payment labels no longer claim that no real money was charged.

Migration 20261224010000_live_commerce.sql was first syntax-validated and exercised with rollback-only live-mode invariants, then applied to the approved Supabase project. Existing orders/inbox rows remain Test Mode. New scoped claims and Test Mode legacy wrappers prevent old workers from claiming live orders, inbox events or refund intents. Applied migration checksums were preserved; database types were regenerated.

Validation completed:

- 262 Vitest unit/API/component checks passed, including live-key/mode matching, exact-byte webhook authentication, failed durable storage, callback amount matching, captured evidence after purchase pause, wrong-mode historical orders, uncertain provider creation, and mode-scoped refund recovery. Provider calls were mocked.
- All 42 Chrome fixture browser journeys passed, including storefront/account/cart/admin-preview/responsive flows. Existing development image-performance and harness-color advisories remain non-failing.
- Zero-warning ESLint and Next route generation/TypeScript checks passed.
- An isolated optimized connected production build passed with the selected single Supabase project, canonical staging URL, PAYMENT_MODE=disabled and PURCHASES_ENABLED=false. The running local build and deployed site were not replaced.
- Live-mode, existing checkout and existing admin SQL suites passed against the applied schema. They exercised approved live rules, immutable modes, test/live worker isolation, duplicate/reordered captures, one-time stock consumption, refund amount/commitment/idempotency checks, separate financial totals and service-role permissions. All synthetic database records were rolled back; no provider request was made.
- Eight anonymous checks of the isolated optimized build passed: liveness 200; honest readiness 503; unauthenticated maintenance 403; disabled webhook 503; unauthenticated quote/order creation 401; admin redirects to sign-in; and mobile hero frame stays centered. Evidence: tmp/live-payment-review/http-results.json.

No real order, charge or refund was attempted. No live credentials were installed, no hosted scheduler/webhook configuration was changed, and no code was pushed/deployed. The private Vercel import file remains purchase-disabled and excluded from source delivery. Actual live credentials, reachable signed webhook delivery, reliable hosted scheduling, approved catalog/prices/fees/tax/delivery, appropriate customer policies/operations windows, backups/monitoring and Owner launch approval remain deployment prerequisites. The connected readiness evidence adapter is still pending; this update does not turn /api/ready green.


## 24 December 2026 - Owner prices and helmet holder

The Owner approved the seven existing model prices, a white single helmet holder at INR 199 and a mixed pack of four at INR 249 (one red, blue, white and yellow). Opening stock was chosen as 20 per sellable option within the requested 11-29 range. Eight active products and ten UUID-backed options were imported into the selected Supabase project; all saved prices/quantities were read back and verified. Exact old sample seed listings were archived from sale; historical financial/order records were retained. The idempotent Owner catalog import records a private revision/checksum and does not reset stock on repeat execution.

Four new helmet images were copied byte-for-byte to public/images/real-models. Original files were not edited. White and mixed-pack selection changes the main image and price; the default is the lower-priced white single even when database option order differs. Known prices appear in collections/search and sort normally; static fallback galleries cannot create checkout stock. Unconfirmed physical details were not fabricated. Temporary delivery folders are excluded from TypeScript checks.

Validation: 264 unit/API/component tests pass; zero-warning ESLint/TypeScript and the isolated connected production build pass; all 42 fixture Chrome journeys pass after the shared catalog/variant changes. The connected catalog browser review passed 40 product/viewport checks at 320, 375, 390, 820 and 1440 pixels, every gallery, both helmet image/price selections, direct variant links, mixed-pack cart total INR 249 and search. Browser errors: zero. Artifact: tmp/owner-catalog-review/results.json; screenshots include helmet-375.png and helmet-1440.png.

The Owner price SQL check verified eight product prices/ten options and created/reserved/cancelled both helmet configurations using synthetic live-mode quote/order snapshots; all customer/order/hold changes were rolled back and no provider requests were made. Live purchases remain disabled in the prepared hosting configuration. Supabase catalog data is applied; the new static images and code require the manual GitHub upload and Vercel deployment. The combined delivery archive includes the prior live-payment implementation and the current catalog update, with no credentials or original sample-assets directory.

### Shopper navigation and deployment configuration - 24 December 2026

Normal connected sign-in/signup now returns to Collections; explicit account, checkout and admin destinations are preserved. Account overview includes Continue shopping. Public collection definitions are cached briefly and invalidated on admin collection save; prices/stock and authorization remain outside this cache. The reported persistent loading was not reproduced on the canonical hosted URL; the screenshot's generated deployment address redirected anonymous probes to host protection.

271 unit tests, ESLint, TypeScript and optimized production/local connected builds passed. Eight signed-in Chrome navigation checks passed at mobile/tablet/desktop widths with eight visible products and no browser errors; warm local account-to-shopping transitions were 83-100ms. Updated actual password/signup/recovery and email-code suites passed, including session retention, safe redirects, sign-out and staff MFA. Disposable accounts were removed and outgoing email intercepted. The missing launch-approval build error is documented; purchases can remain paused while live recovery stays configured. No hosted environment, GitHub commit or financial transaction was changed by these checks. See shopping-navigation-2026-12-24.md.

### Shipping threshold - 24 December 2026

Owner-approved shipping is INR 99 below INR 499, free at/above an INR 499 item subtotal. The new shipping-threshold migration was validated with rolled-back checks, then applied to the selected Supabase project. Applied migrations were not edited. Eligibility is calculated from database-priced item totals before shipping/tax; existing flat-fee rule snapshots remain compatible. Existing orders and inventory were not rewritten. Source defaults and public messaging are updated; a pre-existing Vercel CHECKOUT_CONFIG_JSON override must have shippingPaise=9900, freeShippingThresholdPaise=49900 and a new revision to use this policy after deployment. No hosted settings or local private env file was changed.

288 unit tests, ESLint, TypeScript and the optimized connected production build passed with purchases disabled. Shipping SQL verification passed under/exactly at/above INR 499, quantities, forged cart prices/fees, exclusive/inclusive tax, quote-to-order snapshots, legacy flat fees and invalid thresholds. Existing checkout lifecycle and live/test payment/refund isolation SQL suites passed after the migration. All synthetic rows were rolled back with no provider requests. Four Chrome journeys at 320, 375, 820 and 1440 pixels passed: paid/free fee transitions, progress text, fee restoration on decrease, drawer-to-policy navigation, persisted cart fees, empty-cart clearing and no horizontal overflow/browser errors. Cart screenshots are in tmp/shipping-review.

All 42 fixture Chrome regression journeys also passed. That development run logged image performance and loading-attribute hydration warnings; these were not observed as runtime exceptions in the connected shipping journeys and are not claimed resolved by the shipping change. The cumulative shipping upload archive includes the preceding payment, product and navigation updates without credentials. No active offer/discount or popup was added without specific campaign terms.

### Loading and shipping-banner cleanup - 24 December 2026

Removed the shared top shipping announcement; product/cart/checkout/policy/FAQ fee information and the database calculation remain intact. Catalog display data now has short public caching and admin invalidation; private auth/customer data and authoritative checkout pricing are excluded. The proxy uses SDK-verified claims, with independent private-page/API user checks and staff MFA retained. Outbound private requests have per-request deadlines. Checkout entry prefetch/private browser caching, resume-query reduction and a structured loading/retry state replace repeated work and the bare Loading fallback. Root vercel.json selects Dublin compute beside the confirmed Ireland Supabase database; current hosted dynamic requests identify US compute. This change requires manual upload/redeployment and has not altered the running site's configuration.

292 unit tests, ESLint, TypeScript and optimized connected Test Mode/production-purchases-disabled builds passed. Local Chrome checkout tests passed three viewport widths, separate-customer isolation, anonymous redirect and unauthorized staff denials, with zero checkout API attempts and no browser runtime errors. Existing comprehensive admin-access/revocation/MFA regression checks passed. Test customers were removed and no email or payment occurred. Hosted baseline and local timings are recorded separately in checkout-performance.md; local results are not presented as deployed speed guarantees.

All 42 fixture Chrome journeys passed after the loading/session/catalog changes. Image performance/loading-attribute development warnings remain outside this change.

### Checkout review feedback - 24 December 2026

The Owner clarified that Checking finished normally. A disposable hosted quote succeeded in 2,344 ms with the expected INR 99 shipping and no order creation. The UI now says Calculating total and keeps product/subtotal/shipping-estimate information visible during the check, without displaying unconfirmed final totals or auto-submitting on load. The desktop summary remains visible alongside the form. No forced scroll reset or payment-flow change was introduced. 293 unit tests, ESLint, TypeScript and an optimized connected Test Mode build passed. Mobile/desktop Chrome journeys covered pending display, recoverable failure, retained inputs, retry and real quote success, with zero order requests/browser errors. See checkout-review-feedback.md. This small incremental package also includes the previously prepared Dublin region setting, which was not active on the observed hosted quote.

### Live setup diagnostics and responsive status recovery - 24 December 2026

The reported live checkout was observed as pending/uncertain without an attached provider order ID, and later expired without a verified paid timestamp. No replacement order or manual paid state was created. Its actual provider outcome requires verification; browser HTTP/2 failures are not proof of payment success/failure. Two isolated Chrome navigation passes and direct HTTP/2 probes succeeded, so the transport error is not claimed reproduced or fixed. The Dublin region setting has now reached the deployed site: two real hosted quotes measured 1,063 and 547 ms, versus the earlier 2,344 ms US observation, with order creation blocked and no payment attempt.

The update provides explicit setup-pending recovery actions, serialized/cancellable/backed-off read-only status polling, fast authenticated owned snapshots with best-effort background provider reads, and unchanged fresh pre-payment verification. Durable workers/webhooks remain required. Owner/MFA-only GET /api/admin/payments/health checks the deployed provider credentials without creating a payment or exposing provider records. Provider failures produce redacted status/category logs rather than disappearing silently. Footer marketing links no longer eagerly prefetch every destination.

308 unit/API/component tests, lint, TypeScript and optimized connected Test Mode/production-purchases-disabled builds passed. Mobile/desktop recovery Chrome journeys used intercepted order responses and covered a failed status read, manual recovery and no repeated create action. Anonymous/customer diagnostic access was denied, and an actual Test Mode credential GET succeeded for a disposable Owner with genuine MFA. No real orders or payments were created; synthetic accounts were deleted. Live credentials remain unverified until the Owner runs the deployed diagnostic. See payment-recovery.md.

The 42 fixture Chrome journeys also passed after recovery/footer changes. No claim is made that the intermittent HTTP/2 transport problem or existing image performance warnings have been fixed.
# Offers and announcements — 24 December 2026

Added the connected Owner/Manager campaign editor at `/admin/announcements`, private sanitized image uploads/previews, a filtered public campaign projection, internal links, explicit enable/disable, and IST schedules. One campaign can be configured at a time. The storefront uses a compact dismissible bar by default or an optional delayed popup once per saved campaign/browser, with no campaign UI on account/cart/checkout routes. Disabled/future/ended campaign copy and imagery stay private. Sales and totals are unaffected. The shared database migration starts disabled; no real announcement has been published by verification.

Database verification passed MFA, Owner/Manager access, support/customer denial, revocation, optimistic version conflicts, replay, link validation, unavailable images, schedule boundaries, direct privileges, RLS and anonymous public projection. All test changes rolled back. All 315 unit/API/component tests, lint and TypeScript checks passed. The connected optimized Test Mode build completed all 60 static pages without announcement cache/prerender errors after explicitly deferring scheduled banner reads to request time. Eight Chrome journeys covered admin/bar at 360/768/1440 and popup at 375/1440, zero browser errors, no horizontal overflow, retained dismissal, Escape, once-per-campaign popup behavior, private WebP image upload/preview and draft public-image denial. Campaign saves were intercepted; zero checkout calls, visible campaign writes or provider calls. Synthetic users and the private test image were cleaned up. Evidence: `tmp/announcements-review/results.json` and screenshots.

The Owner reported a successful Live payment; read-only confirmation found an INR 198 paid order. Live webhook inbox remained empty at that check. This does not validate webhook delivery, scheduled payment/refund recovery, draft policies, customer notification delivery or complete launch readiness. The domain guide records exact browser steps and remaining factual limitations. No Git push/commit, hosted environment, domain/DNS, Supabase Auth setting, real payment/refund or old-website configuration was changed.

# Public owner contact — 24 December 2026

Added the Owner-supplied Shrinivas Enterprises name, +91 79759 83253 mobile number and @thef2labs.in Instagram profile to the shared config, contact page and storefront footer. The phone is a `tel:+917975983253` link; Instagram uses the supplied HTTPS URL and a protected new tab. Contact and footer blocks share one component and responsive styles. No additional business details were invented and no database, environment or backend change was needed. Lint and TypeScript passed. Chrome at 375 and 1440 pixels confirmed text, hrefs, new-tab behavior, both placements, zero runtime errors and no horizontal overflow. No external page/call/message/payment was initiated. Screenshots and results are in `tmp/owner-contact-review`.

