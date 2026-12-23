# Proposal

## Why

The current Layerline Studio pages implement an earlier editorial direction, while the requested experience is a comprehensive Morpiq-style storefront branded **F2 Labs**. Define a concrete replacement covering visual composition, product discovery, shopping interactions, and supporting pages before further implementation.

## What Changes

- Replace the Layerline identity with F2 Labs across navigation, page content, metadata, account screens, emails, and storefront assets.
- Rebuild the visual system around white surfaces, near-black text, orange accents, dark teal footer artwork, large sans serif typography, and product photography, using Morpiq and the supplied desktop screenshots as references.
- Recreate the homepage sequence: dark hero, four service benefits, tabbed product showcase, category ticker, photographic promotional panels, custom-printing studio feature, service icons, social gallery, newsletter, and illustrated footer.
- Add complete collection and product pages with sorting, galleries, color options, personalization, stock states, and INR pricing; add global search and a shared cart drawer.
- Restyle about, bulk-order, contact, blog, and article pages; add working inquiry/newsletter forms, policy/help destinations, and a branded account entry experience.
- Carry forward Supabase and Razorpay test-mode architecture for persistent inquiries, email-code accounts, and verified checkout. These integrations are proposed F2 Labs behavior; Morpiq's private implementation and payment flows have not been verified.
- Provide an explicit fixture mode for visual review without credentials. Fixture submissions and checkout must identify themselves as demonstrations.

## Capabilities

### New Capabilities

- `storefront-identity`: F2 Labs identity, visual system, shared shell, accessibility, and responsive behavior.
- `storefront-content`: Homepage composition, informational/editorial pages, newsletter, and complete help navigation.
- `product-catalog`: Collections, configurable product details, product media, stock, and catalog presentation.
- `storefront-search`: Global predictive search and a shareable search-results route.
- `cart-checkout`: Persistent cart, drawer, delivery details, test payment, and order confirmation.
- `customer-accounts`: Branded email-code sign-in, saved customer details, and private order history.
- `storefront-inquiries`: Contact, custom-print, and bulk-order inquiry journeys.

### Modified Capabilities

None in the main spec inventory: `openspec list --specs` reports no published specs. Existing capability paths above are intentionally reused from the earlier active change where applicable.

## Impact

- Overhauls the existing Next.js 16.5.1 App Router app in `src/app`, shared header/footer, global styles, article content, and branding assertions in existing tests. Reuse the scaffold and `src/lib/money.ts` rather than starting another application.
- Extends the prepared Supabase catalog/inquiries migration with presentation fields, inquiry metadata, newsletter consent, profiles, addresses, and orders. Supabase and Razorpay clients are not yet installed or integrated.
- Needs F2 Labs product/studio imagery, an original wordmark/favicon, and approved business contact details. Screenshot crops and Morpiq marks embedded in product images are reference material, not shippable F2 Labs assets.
- This change supersedes the earlier change's visual/content direction and overlapping storefront, catalog, account, and checkout requirements when implementing the overhaul. The older six completed tasks do not establish completion of this design. Its admin capability remains a separate follow-on; do not execute both overlapping task lists or archive both against duplicate ADDED deltas.
- Production deployment, live payments, courier integration, an admin redesign, a live Instagram API, and email campaign delivery are outside this change. Planning creates no application-code changes.
