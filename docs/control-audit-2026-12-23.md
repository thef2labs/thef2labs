# Controls audit — 23 December 2026

Completed against the optimized connected development preview at
`http://127.0.0.1:3100`, with separate fixture browser journeys on port 3101.

## Changes made

- Brought the full search-results page into line with the compact search dialog:
  a bounded 16px field, short placeholder, shared focus treatment, a nonshrinking
  submit button and a smaller page heading. Enter still submits the GET query.
- Increased the STL/OBJ file-picker text to 16px and its chooser target to 44px.
  The Remove file button now has a 44px minimum height.
- Added two browser regressions for search sizing/submission and model selection,
  invalid-file recovery, units and removal.
- Added `scripts/audit-controls.mjs` for repeatable control inventory and layout
  checks. `--private` adds disposable customer and MFA Owner sessions.
- Added `--own-data-only` to the custom-print verification script so this review
  can check expiry rejection without running global expired-file maintenance.

The screenshot supplied in chat shows the previous search markup. HTTP checks
against the running preview confirm the compact `search-input-row` markup and
the absence of the old placeholder. Refresh an already-open browser tab once to
load the updated application. The native browser helper was unavailable, so the
retained user tab itself was not inspected or refreshed.

## Final results

| Check | Result |
| --- | --- |
| Connected control inventory | 320 page/state and viewport combinations; 4,304 repeated control measurements; zero reported sizing, label or overflow issues |
| Viewport widths | 320, 390, 600, 768, 820, 1024, 1440 and 1920px |
| Fixture browser suite | 42 passed |
| Unit suite | 231 passed |
| Static checks | TypeScript and zero-warning ESLint passed |
| Optimized builds | Connected and fixture builds passed |
| Browser runtime errors | None recorded by the completed checks |

The inventory checks visible fields/actions for page bounds, clipped button
text, readable mobile field text, minimum field/action height and labels. It
excludes hidden honeypots and deliberately scrolling content. These are
automated Chrome measurements, supplemented by screenshot review; they are not
a certification of every browser or assistive technology.

## Functional coverage

| Area | Exercised behavior |
| --- | --- |
| Navigation and overlays | Phone menu, cart and search; keyboard containment, Escape, restored focus, short-screen close reachability, navigation destinations |
| Search | Suggestions, typing/debounce, stale-response cancellation, clear/focus, empty/error/retry, result links and Enter submission |
| Catalog and hero | Category filtering, sorting, per-color photos/fallback, thumbnails, product constraints, coordinated slides/links/backgrounds, autoplay/pause and reduced motion |
| Cart and checkout | Fixture add/change/remove, persistence, stock constraints, validation, complete simulated checkout and storage-failure fallback |
| Contact and bulk inquiries | Choices, validation, consent, error recovery and preserved input in fixture journeys |
| Password and security | Connected password setup/sign-in, persisted session, recovery/reset and replay rejection, signup confirmation, staff MFA enforcement |
| Account navigation | Prefetched switches measured 64–157ms locally, zero loading flashes, saved-data freshness, back/forward, session isolation and sign-out denial |
| Addresses | Connected add/edit/delete, reload persistence, cancel, validation, duplicate-click protection, failure recovery and focus |
| Staff access | Anonymous/customer/forged-role/nonstaff-MFA denial, approved MFA Owner access, immediate membership revocation, connected API/database boundaries and fixture API isolation |
| Admin workspace | All nine connected routes and support-role restrictions; fixture inventory adjustments, order fulfillment, inquiry follow-up, notes, drafts, pagination and retries |
| Product media | Existing private technical fixture: per-finish photo/price preview, fallback, saved mapping/reload and unapproved-photo publication blocking |
| Custom prints | Actual private STL and OBJ uploads; optional text-only request; units, preview/rotate/zoom/reset, remove, retry without duplicate file/inquiry, protected staff preview/download, saved estimates and stale-version rejection |
| Print-file boundaries | Public/customer reads denied, support pricing denied, invalid bytes and wrong association rejected, expired upload completion rejected; no external OBJ material fetch |

The inventory includes public content/policy pages, two connected products,
overlays, a loaded model, all four customer account sections and all nine staff
routes. The connected permission checks cover the admin APIs as well as pages.

## Data handling and limits

Connected mutations used disposable identities and this run's synthetic
addresses, inquiries, models and estimates; these were cleaned up. No real
customer account, business product or order was changed. The existing archived
private product-media fixture and immutable media/revision/audit evidence remain
intentionally retained. The maintenance endpoint was not invoked with global
cleanup authorization during this review.

Email-capable authentication requests were intercepted. Real email delivery,
live Razorpay charges, settlements, refunds and fulfillment were not exercised.
Checkout interactions used the isolated fixture store; this is not evidence of
a real completed payment.

The connected catalog currently has seven inquiry-only products awaiting
confirmed commercial values. The policy pages remain explicitly marked as
unapproved draft preview information. Those are launch dependencies; passing
this controls review does not resolve them.

## Reproduce and inspect

Run `node scripts/audit-controls.mjs --private` against the connected preview.
It creates and removes its own test customer and MFA Owner. Run
`node scripts/verify-custom-print.mjs --own-data-only` for the private upload and
estimate journey. Connected scripts require the existing development environment
configuration and must not target a production project.

Ignored local evidence includes:

- `tmp/control-audit/3100/results.json` — final inventory and empty issue/error lists.
- `tmp/control-audit/3100/*-current.png` — current form screenshots.
- `tmp/custom-print-review/result.json` — final upload/estimate assertions.
- `tmp/custom-print-review/*-customer.png` and `admin-review.png` — print workflow screenshots.
- `tmp/account-navigation-3100/results.json` — local navigation measurements.
- `tmp/password-review/result.json` and `tmp/admin-access-review/result.json` — connected authentication/access assertions.

The optimized connected preview remains on port 3100. The temporary fixture
preview was stopped after verification.
