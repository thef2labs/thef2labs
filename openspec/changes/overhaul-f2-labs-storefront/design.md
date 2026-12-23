# Design

## Context

See proposal.md for intent and the seven capability specs for behavioral contracts. The repo already contains a Next.js 16.5.1 / React 19.3.1 App Router app, Tailwind import plus global CSS, a header/footer, six content route types, two sample articles, INR money helpers, Vitest, Playwright, and a prepared Supabase catalog/inquiries migration. It does not yet contain catalog, account, cart, or checkout implementations, product assets, or installed service clients.

### Reference evidence and limits

Inspected on 9 December 2026:

- Public [homepage](https://morpiq.com/), [collections](https://morpiq.com/collections), [bulk orders](https://morpiq.com/bulk-order), [about](https://morpiq.com/about), and [contact](https://morpiq.com/contact) for section structure and accessible content. The web reader can return cached pages; these are not a claim of current interactive behavior.
- User-supplied screenshots in `sample assets/` provide the desktop visual baseline. Browser chrome and the Windows taskbar are excluded from measurements. Filenames with the same prefix `Screenshot 2026-12-09 ` are indexed below.

| Screenshot suffix | Design evidence |
| --- | --- |
| `184818.png` | White header, left wordmark, centered navigation, right utility icons; dark, oversized homepage hero |
| `184845.png`, `184859.png` | Orange benefits, collection tabs, three-column cards, color swatches, image controls and INR prices |
| `184911.png`, `184926.png` | Photographic promotion with overlaid text/stat tiles and split printing-studio feature |
| `184937.png`, `184945.png` | Four service capabilities and horizontal social gallery |
| `184955.png` | Orange newsletter band and dark teal footer with central printer illustration |
| `185014.png`, `185024.png` | Product detail columns, thumbnail gallery, colors, optional paid personalization, quantity and purchase action |
| `185038.png`, `185055.png` | Collection banner, tabs, count, sorting, sale and sold-out badges |
| `185111.png`, `185129.png` | Bulk-order photographic hero and dark image sections with alternating text placement |
| `185153.png`, `185226.png` | About page display typography, studio media and closing call to action |
| `185240.png`, `185249.png` | Contact image stack/form and support shortcuts |
| `185301.png` | Two-panel email-code account entry |

The browser host was unavailable. Mobile layouts, hover behavior, search timing, populated cart, payment integration, account verification, and form persistence were not observed interactively. Their behavior below is a proposed F2 Labs implementation. Blog layout is also proposed, using existing local article content. Exact font families, color codes, spacing, and animations were not extracted from source CSS; the values below are implementation targets informed by screenshots.

## Goals / Non-Goals

**Goals:**

- Match the reference's section proportions, photographic density, hierarchy, and shopping affordances with F2 Labs branding.
- Make every route reviewable in an explicit fixture mode, then support connected Supabase and Razorpay test flows without replacing UI components.
- Keep server-owned prices, stock, customer access, and payment state authoritative.
- Preserve existing public content routes and useful project setup while replacing the older visual system.

**Non-Goals:**

- Importing a Shopify theme, changing framework versions, or duplicating Morpiq's private services.
- Live payments, courier APIs, campaign delivery, admin implementation, production publishing, or a live social-feed dependency.
- Treating service-dependent features as complete based only on fixture demonstrations.

## Decisions

### 1. Extend the current app with focused interactive components

Retain the App Router scaffold and existing content paths. Use server-rendered pages for content/catalog reads, with client components for tabs, galleries, variant configuration, quantity, overlays, forms, and cart state. A small root client provider coordinates the single active modal and shared cart; it must not turn whole pages into client components. Use the installed Next guides before implementation, particularly `app/getting-started/server-and-client-components.md`, `images.md`, and `mutating-data.md`. These were read during planning; recheck relevant APIs when implementing.

Use regular CSS variables and scoped component classes in the existing styling approach; replace the old Georgia headings, sage artwork, and cream base. Avoid adding a second UI framework or an animation library for effects CSS and native controls can provide. Native dialog semantics are preferred for modal focus behavior, with explicit opener restoration and tests.

**Alternative:** Re-scaffold or import the reference's theme. Rejected because the existing code is small and reusable, and importing a theme would bring unrelated runtime and branding assumptions.

### 2. Use an explicit F2 Labs design system

These are proposed tokens, not measured Morpiq source values:

| Role | Target |
| --- | --- |
| Main surface | `#ffffff` |
| Alternate surface | `#f7f7f5` |
| Ink / dark controls | `#141c19` |
| Body secondary | `#626966` |
| Orange accent / large bands | `#ff5a1f` |
| Orange action with small white text | darker `#c83b0b`, subject to contrast measurement |
| Navy studio text | `#162442` |
| Footer | `#143237` |
| Borders | `#dedfdd` |
| Studio light gradient | `#fff1dc` to `#efb978` |
| Body family | Arial/Helvetica/system sans serif initially, replaced by an approved local font only if supplied |

Use display weights 700-800, body 400-500, negative tracking around -0.04em on large headings, and normal tracking on body copy. Desktop hero heading 96-136px, page display 64-104px, section headings 36-56px, product title 32-42px, body 16-20px, and overlines 12-14px with modest letter spacing. Phone display sizes reduce to 40-56px, sections 28-36px, product titles 26-32px; body stays at least 16px.

Use an 8px spacing rhythm with 16/24/32/48/64/96px gaps. Desktop page gutters are approximately 3-4vw for home/catalog and centered 1480px content for editorial pages, with a maximum broad grid width around 1760px. Phone gutters are 16-20px. Buttons/inputs are 48-60px tall, corner radius 8-16px; cards use thin borders and 4-8px rounding. Icons are consistent 20-24px outline shapes inside 44px targets. The new F2 Labs wordmark is typographic or original vector artwork; do not adapt Morpiq's emblem.

The reference's bright orange with white small text may miss contrast targets. Use dark ink on bright bands or darker orange action backgrounds; validate normal text at 4.5:1 and large text/UI boundaries at 3:1. Match composition while keeping readable contrast.

**Alternative:** Keep the current original editorial palette. Rejected because a brand rename alone would not satisfy the overhaul.

### 3. Define page composition before styling individual widgets

| Area | Desktop target | Phone adaptation |
| --- | --- | --- |
| Header | Sticky white bar about 96px high; F2 Labs at left, centered primary links, search/account/cart at right; fine bottom border | About 64-72px high; menu and wordmark plus utility icons; account can move into menu |
| Hero | Full bleed near-black media/poster region, approximately remaining viewport height capped near 920px; left aligned two-level headline around vertical center | About 65-80svh with minimum space for readable copy; wrap naturally, retain dark poster |
| Benefit band | Orange, four equal icon-and-copy columns, about 140-160px tall | Two columns, then one below 380px; neutral service copy until F2 Labs promises are supplied |
| Featured products | Heading then tabs at left and Shop All right; three image-led cards per row | Two columns from 480px, one below 480px; tabs scroll inside their own region if necessary |
| Category ticker | One-line names and decorative star separators; slow continuous loop | Clipped within section; static when reduced motion is requested |
| Promotion panels | Two full-width photographic scenes, 560-720px target height; text overlay and optional fact tiles | Natural height with readable text and gradient; fact tiles flow beneath copy |
| Printing studio | Approximately 46/54 split: printer image and small fact tiles left, warm-gradient text/actions right | Image and text stack with no fixed-height truncation |
| Service capabilities | Four centered icon/title/description cells with generous vertical padding | Two columns then one; no large empty gap reserved for external feeds |
| Social | Horizontally browsable portrait images followed by configured social heading/link | Scroll-snap gallery; visible controls and no required auto-scroll |
| Newsletter | Full-width orange band, heading left and consent form right; about 160px tall at large widths | Heading and form stack with visible labels |
| Footer | Dark teal, central printer/tools illustration and two groups on either side, centered F2 Labs mark below; orange legal strip | Groups stack in reading order; art becomes decorative and smaller; legal links wrap |

Proposed original homepage copy: overline “Designed for your setup”; display “MAKE SPACE. MAKE IT YOURS.”; studio heading “Your next idea, made tangible.”; newsletter heading “Inside F2 Labs.” These are editable sample copy, not factual promises.

Collection banner is around 340-430px tall at desktop with dimmed product imagery and white title/intro. Below it: category links with selected underline, divider, count left and sort right, then a three-column grid. Default sort is newest. Use two columns at tablet widths and one below 480px. Product cards use roughly square images, compact name/price rows, top-right named color swatches, and top-left status badges. Image controls appear on keyboard focus as well as hover.

Product detail uses a roughly 50/50 split with 64-80px gap: large image/thumbnails left; vendor, title, price, divider, options, personalization, quantity and full-width action right. On smaller screens gallery precedes purchase details. Do not make the entire card a link around nested buttons.

About uses an oversized headline with orange emphasis, supporting copy/actions beside it, a wide studio image, story/facts, process, material cards, studio/finish/pack cards, optional location, then a dark closing action panel. Bulk uses a dark photographic hero, compact category strip, use-case index, four broad image sections with alternating text alignment, process, quality details, and inquiry form. Contact uses a roughly 45/55 media/form split followed by three support cards. Blog uses image-led article cards in the same typography system; article reading width is about 720px. Account uses bordered white form and dark photographic panel in a broad white container.

**Alternative:** A generic grid of interchangeable marketing cards. Rejected because the reference relies on varied full-width and split compositions.

### 4. Keep F2 Labs routes idiomatic and complete

| Destination | Canonical route / state |
| --- | --- |
| Home | `/` |
| All products | `/collections?sort=newest` |
| Collection | `/collections/[slug]?sort=price-asc` (also `price-desc`, `name-asc`, `newest`) |
| Product | `/products/[slug]?variant=<id>` |
| Full search | `/search?q=<term>` |
| Cart and checkout | `/cart`, `/checkout` |
| Sign-in and account | `/account/login`, `/account`, `/account/addresses` |
| Orders / tracking | `/account/orders`, `/account/orders/[id]` |
| Studio and blog | `/about`, `/about#process`, `/blog`, existing `/blog/[slug]` |
| Bulk | `/bulk-order#inquiry` with local use-case state |
| Contact / custom | `/contact`, `/contact?topic=custom-print`, existing `?topic=bulk-order` maps to bulk form |
| Help | `/faq`, `/policies/shipping`, `/policies/privacy`, `/policies/terms`, `/policies/security` |

Provide a branded not-found route. Preserve existing local article slugs and content routes. Reference query routes such as `/product?handle=...` are not existing local routes and need no blanket alias or slug guesswork. Footer “Get exclusive access” scrolls/focuses the newsletter; “Track your order” leads to private order history. No `href="#"` placeholders. Invalid sort resets to newest; unknown collection/product slugs show not-found. Search ignores whitespace-only queries.

**Alternative:** Copy the reference's query-based routing. Rejected because URLs are not the source of the desired visual experience and the project already uses App Router route segments.

### 5. Use shared contracts for fixture and connected data

Define typed catalog, inquiry, newsletter, authentication, and order boundaries under `src/lib/`, with immutable fixture data for review and server-only Supabase-backed implementations. Set `STOREFRONT_MODE=fixture|connected` explicitly; use fixture as the documented local default, show a concise demo indication, and fail with a useful configuration error if connected mode lacks required secrets. Never silently fall back from a connected write/payment to simulated success. No customer data, delivery address, or token goes into a public fixture bundle.

Catalog fixtures cover at least six original F2 Labs products across Gaming, Home, and Lifestyle: console stand, controller dock, headphone stand, desk lamp, cable organizer, and phone stand are suitable sample types. Include multi-image, multi-color, sale, sold-out, and personalizable examples. Optional Workspace can be seeded later through the same model without route changes. These are demo assortment decisions, not a copied Morpiq catalog.

Reuse integer paise formatting from `src/lib/money.ts`. Compute unit price as base plus variant adjustment plus personalization surcharge only for nonempty trimmed text; multiply by quantity for line totals. Sort by the lowest active variant selling price without optional personalization. Break sort ties by slug. Search matches normalized names and summaries; debounce around 200ms, cancel stale requests, preview at most six, and use the same matcher/server query semantics for full results. Public reads expose only active products and safe fields, never stock-reservation or customer records.

**Alternative:** Hardcode separate product arrays in cards, search, and cart. Rejected because inconsistent identifiers and prices would make the shopping journey unreliable.

### 6. Extend the existing database without rewriting its migration

Add versioned forward migrations. The current catalog already has products, collection ownership, variants, media, stock, and RLS enabled with no read policies; existing migrations must stay reproducible.

| Area | Additions / behavior |
| --- | --- |
| Catalog | Collection banner/alt; product compare-at and personalization surcharge; structured material, dimensions, compatibility, care, contents; media-to-variant association, media dimensions and provenance where needed |
| Inquiry | Subject/topic, use case, quantity, requested date, unique submission key; extend allowed inquiry kinds to include custom print; keep private by default |
| Newsletter | Unique normalized email, explicit consent boolean/time/source; server write only, no public listing |
| Customer | Auth-linked profile and saved addresses; owner-only RLS |
| Orders | Owner, pending/payment/fulfillment states, immutable address/totals snapshots; order items with complete purchased configuration; unique provider order/payment references |
| Inventory | Atomic reservation records with expiry; transactional acquire, consume, release, and late-payment reacquire operations |
| Payment events | Unique event identifier and verified evidence/status for idempotent processing and support review |

Allow public catalog reads only for active parent records and eligible media/variants. Inquiries/newsletters are submitted through validated server mutations; deny arbitrary public table inserts and all public reads. Owner policies and server authorization protect profiles/orders; privileged keys stay in server-only modules. Direct requests to Server Actions require the same validation and authorization as UI submissions. Add request limiting, honeypot validation, bounded input lengths, and idempotency keys to public writes. Store only needed form data; do not log briefs, codes, or secrets.

**Alternative:** Encode bulk metadata into the message alone. Rejected because structured fields support validation, confirmation, and later operator use without parsing prose.

### 7. Share cart state and make connected checkout authoritative

Keep only product/variant IDs, personalization, and quantity in a versioned local cart key such as `f2labs.cart.v1`; persist no payment credentials or addresses there. Hydrate client storage after the server render to avoid count mismatches, validate restored entries, and fetch current catalog prices. Use a canonical line identity of product, variant, and normalized personalization. Drawer and `/cart` share one reducer/store. If browser storage is unavailable, retain an in-memory cart and explain the persistence limitation.

Connected checkout requires a verified email session. The server validates delivery fields and uses an explicitly configured shipping/tax calculation; fixture calculations are marked as samples. Create the pending order and reserve stock transactionally, then create a Razorpay test order on the server with an idempotency key. Verify signatures and provider capture status, expected order/currency/amount, and event uniqueness. Reserve for a defined 15-minute window, release expired unpaid reservations using a scheduled job plus an atomic expiry check during new reservations, and process repeated callbacks/webhooks once. Signature-valid evidence alone is insufficient to mark an authorized-but-uncaptured payment paid.

If a captured payment arrives late, try to reacquire stock atomically; if impossible, retain a payment-received review state for follow-up, with no fulfillment promise. Never rewrite purchase snapshots when catalog data changes. Hosted payment UI uses test keys only. Cart items clear only after verified connected success or an explicit fixture completion.

**Alternative:** Trust client totals or accept the browser callback as payment proof. Rejected because prices, stock, and order ownership need server enforcement.

### 8. Use email-code auth and reliable form handling

Use Supabase Auth email OTP with a configured six-digit template, resend cooldown and provider throttling, secure session cookies, and internal-only return URLs. Account creation occurs after successful verification. Profile/address/order policies bind records to the authenticated owner; sign-out clears private UI caches. The reference suggests passwordless entry; this is an intentional refinement of the older generic registration/recovery requirement. Fixture account previews do not create provider sessions.

Contact/bulk forms and newsletter reuse accessible field/error primitives. Validate on server, preserve inputs after failure, announce pending/results, disable repeat submission while pending, and deduplicate retries by submission key. Bulk requested dates are optional ISO dates evaluated using the business timezone Asia/Kolkata. Requests store a requested date, never an automatically accepted delivery promise. Custom inquiry accepts a text brief; file-upload infrastructure is outside this plan. Form success means durable receipt, not email delivery. Newsletter records consent only; campaign delivery is outside scope.

**Alternative:** Add passwords or a separate identity provider. Rejected because an email-code flow matches the account reference with less shopper friction and fits the planned Supabase integration.

### 9. Plan assets and performance as part of visual fidelity

Keep a local asset manifest mapping purpose, path, dimensions, alt text, license/source, and review status. Required slots: F2 Labs wordmark/favicon, hero poster and optional clip, six products with alternate images/color coverage, collection banner, two lifestyle promotions, printer/studio imagery, bulk packing/gifting/setup/reseller/event scenes, three finishing/packing images, six social tiles, account artwork, and an original printer/tools footer illustration. One image can serve multiple suitable roles. No runtime hotlinks to Morpiq or its Shopify CDN.

Use authorized media or original product renders for the final experience. If final assets are unavailable, use labeled photographic/render placeholders in fixture mode, with documented replacement slots; a text-only or abstract-shape substitute does not satisfy final visual fidelity. F2 Labs email, phone, address, social handle, discount, and delivery promises remain configurable and are omitted when unknown. Approved policies are needed for connected business use; fixtures can display clearly labeled drafts.

Use `next/image` with known dimensions and responsive sizes for content imagery. Load the main hero/poster promptly and lazy-load lower imagery; use a static poster if video is missing, reduced motion is set, or playback fails. Avoid background video bandwidth before primary content. Reserve all image/card geometry. Keep decorative duplicates out of accessibility trees. Use 150-250ms control transitions and about 250ms drawer transitions; turn off continuous animation under reduced motion and expose carousel controls. Target stable local layout (CLS <= 0.1) and usable main content without waiting for social scripts.

**Alternative:** Embed screenshots as full sections. Rejected because they cannot provide responsive text, functional products, accessible controls, or a clean F2 Labs identity.

## Risks / Trade-offs

- [Only desktop references were supplied] -> Treat mobile behavior as specified F2 Labs design; review 320, 390, 768, 1280, and 1920px widths plus 200% zoom.
- [Images determine much of the match] -> Use the asset manifest and distinguish fixture review from final media acceptance; do not declare screenshot fidelity complete with generic abstract art.
- [Reference links and duplicate footer markup can be inconsistent] -> Implement intended destinations and exactly one footer, rather than reproducing broken links or duplicated markup.
- [Connected services require configuration] -> Keep fixture and connected verification separate; missing credentials block connected checks explicitly, never silently pass them.
- [Two active changes share capability paths] -> Use this change for the overhaul; reconcile the older change before archive/sync to avoid applying duplicate ADDED deltas. Admin remains a follow-on.
- [The repo has no `.git` directory] -> Preserve baseline copies or initialize version control only through a separately authorized workflow before relying on Git rollback.

## Migration Plan

1. Record the existing pages and prepared schema; retain existing route paths and seed identifiers where feasible. Work only in this change's scope and avoid executing the older overlapping storefront tasks.
2. Add design tokens, F2 Labs configuration, asset manifest, fixtures, and shared primitives; then replace shell, home, and content pages.
3. Add catalog/search/product/cart and complete fixture journeys. Update existing branding assertions and add behavior checks.
4. Add forward database migrations and connected adapters; verify in a development Supabase project with test credentials. Finish form, OTP, stock, and Razorpay test journeys before connected acceptance.
5. Complete responsive, keyboard, media-failure, route, identity, and visual review. Document any unavailable final assets or service setup as unresolved acceptance items.
6. Production publication is a separate action. For development rollback, restore prior application files from baseline copies/version control; use corrective forward database migrations and preserve recorded orders/inquiries instead of deleting tables.

## Open Questions

- Final approved wordmark/font and asset files can replace the defined slots without changing layout or behavior.
- F2 Labs contact details, social destination, operational claims, shipping/tax settings, and final policy text can be supplied through configuration. Until then, use the specified omissions or explicit fixtures; connected commerce acceptance requires real fee settings and reviewed policy content.
