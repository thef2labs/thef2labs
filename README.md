# F2 Labs

A responsive Next.js storefront for 3D-printed accessories, inspired by the supplied Morpiq layout references and rebuilt with an original F2 Labs identity.

## Run the preview

Use the runtime in `.node-version` (currently Node.js 26.13.1) and npm. From this folder:

```powershell
npm ci
npm run dev
```

Open http://localhost:3000. Stop the server with Ctrl+C. The default `STOREFRONT_MODE=fixture` needs no service credentials. It uses six sample products and original generated concept renders. Inquiries, newsletter, account entry, and checkout explicitly demonstrate behavior without sending messages, creating connected accounts, charging money, or creating fulfillment orders.

For reviewing account navigation with the configured development services, use the optimized preview. Next.js disables route prefetching in `next dev`, so development mode does not represent section-switching performance:

```powershell
npm run build
npm run start -- --hostname 127.0.0.1 --port 3100
```

This uses the existing local environment configuration; it does not publish the site or enable live payments. After code changes, stop the preview, rebuild and start it again. Use `npm run dev` when working on code with automatic reload.

The cart stores only product/variant identifiers, personalization and quantities in the browser under `f2labs.cart.v1`. Demonstration order snapshots use `sessionStorage` under `f2labs.demo-order`. Delivery fields are not saved. Use sample details and avoid sensitive information. Clearing the cart or browser storage removes the local cart; leaving the sample account removes its demonstration order. Connected sessions are not simulated.

## What is available

- Image-led homepage, category tabs, product cards and media galleries
- Collections with sorting and shareable state, product color/quantity/personalization controls
- Predictive search and `/search?q=stand` results
- Shared cart drawer and cart page with reload persistence
- Demonstration checkout, cancellation, confirmation and sample order history
- About, blog/articles, custom-print contact and bulk inquiry pages
- Newsletter with explicit consent; help and clearly labeled draft policy pages
- Keyboard navigation, modal focus handling and reduced-motion styles
- Credential-free `/admin` preview with role-filtered dashboards, order/inquiry follow-up, product drafts, stock adjustments and sample audit history

Open [the admin preview](http://localhost:3000/admin) after starting the app. Its role selector is a simulation, not real staff sign-in. Sample changes survive refreshes within that browser session and expire after inactivity/server restart. No live services are called. See [admin preview behavior](docs/admin-preview.md), [business launch inputs](docs/launch-inputs.md) and [release foundation](docs/release-foundation.md).

## Connected services

The development project now runs connected catalog browsing, durable inquiries/newsletter consent, customer profiles/addresses, a protected staff workspace and verified Razorpay Test Mode checkout with stock reservations and private order history. See [connected development](docs/connected-development.md) and [database setup and verification](docs/database-foundation.md). The connected admin now includes reviewed catalog/media publication, collection editing, a reasoned stock ledger, order search/timelines/private notes, fulfillment, customer requests, inspected return restocking and Owner-verified Test Mode refunds. See the [staff operator guide](docs/admin-connected.md). Staff-management controls, transactional email delivery and production acceptance remain open.

Password sign-in, verified signup, account password setup and recovery are available. Existing email-code users can open [Password & security](http://127.0.0.1:3100/account/security) after signing in to set a password. Admin MFA remains required. See [password authentication](docs/password-auth.md).

For payment credentials, follow [Razorpay Test Mode setup](docs/razorpay-setup.md). API keys and the webhook secret belong in the ignored `.env.local` file.

Use `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for the project's publishable key and `SUPABASE_SECRET_KEY` for its server-only secret. Legacy anon/service-role variable names are no longer read. `DATABASE_URL` is reserved for migration tooling and must stay server-only. Keep actual values in the ignored `.env.local` file.

Run `npm run db:check` to inspect the configured development database without changing records. The command verifies the project reference, uses verified TLS, and lists table names and RLS status without printing credentials. On IPv4 networks, copy the exact **Session pooler** URI from Supabase's **Connect** dialog (port 5432); the direct endpoint may only support IPv6. This check does not apply migrations or establish connected-app readiness.

If PostgreSQL connections are reset by the network, set `SUPABASE_ACCESS_TOKEN` in `.env.local` to use Supabase's HTTPS Management API for `db:check` instead. Create a token in the Supabase account's Access Tokens settings, restricted to the approved development project. Database read access permits inspection; applying migrations additionally requires Database write access. Management tokens are separate from the app's publishable/secret keys and must never enter browser code. The Management API SQL endpoint is currently experimental, so inspect failures rather than assuming a request succeeded.

Copy `.env.example` to `.env.local` and configure a Supabase **development** project and Razorpay **test** keys locally. Keep credentials out of source control. `STOREFRONT_MODE=connected` selects real development adapters; missing configuration fails explicitly. Connected mode never silently returns fixture data or reports simulated writes as real success. Build and run with the same storefront mode.

Twenty-five forward migrations have been applied to the authorized development database, with six explicitly labelled sample products. The user reports Brevo sending is restored; local email-code requests are re-enabled with `AUTH_EMAIL_ENABLED=true` after checking Supabase SMTP/templates. The user completed restored email-code sign-in and authenticator verification into the active Owner workbench. Existing sessions and staff MFA remain intact. A synthetic Razorpay Test Mode purchase verified one paid order, one stock consumption and matching private history. Genuine provider webhook delivery still needs a public HTTPS endpoint. Shipping fees, tax mode/rate and Indian delivery PIN prefixes are editable in `src/lib/checkout-config.ts`; current values are labelled test settings. Run `npm run payments:worker` for local reconciliation. Live payments and production publication have not occurred.

## Branding, content and imagery

Edit business identity details in `src/lib/config.ts`. Unknown email, location, phone, social destinations and delivery promises are omitted. Do not replace them with another business's details. Draft policies require approval before commerce use. The header, footer, admin sidebar and browser icon now use the user-supplied official F2 Labs logo. The footer features the supplied Bambu Lab A1 printer image. Both original PNGs are served from `public/images/`; layout clips the logo wallpaper's surrounding space without redrawing the artwork.

The interface uses one locally hosted Geist Sans variable font through Next.js font optimization. Shared typography sets readable body/label sizes, gentler heading tracking and consistent line spacing across the storefront, account/checkout and staff screens. Font provenance and its license are in `src/app/fonts/`.

`public/asset-manifest.json` records dimensions, provenance, uses and approval status. `docs/image-prompts.md` records the generated prompt set. Product/studio images are concept previews, not final product photography; replace appropriate slots with approved F2 Labs assets and specifications before final acceptance. See `docs/catalog.md` for product, pricing, media and search conventions. The original desktop screenshot mapping is in the OpenSpec design artifact.

## Checks

```powershell
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
```

Vitest covers environment/readiness rules, admin permissions/state/conflict rules, API boundaries, integer pricing and cart integrity. Playwright uses installed Google Chrome with two workers and starts a separate fixture server on port 3101. No separate browser download is required. The browser checks cover fixture shopper and admin journeys. Connected database and HTTP checks are documented separately; fixture results do not establish connected-service readiness.

## Project map

- `src/app/(store)/`: storefront routes and shared shopper layout
- `src/app/admin/`: isolated admin preview workspace
- `src/app/api/admin-preview/`: fixture-only server operations
- `src/components/`: focused client interactions and shared presentation
- `src/lib/`: identity, environment, fixture catalog, money and cart rules
- `public/images/`: original WebP concept assets
- `e2e/`: browser journeys
- `supabase/`: prepared database foundation
- `openspec/changes/overhaul-f2-labs-storefront/`: current specification and tracked tasks
- `sample assets/`: user-supplied reference screenshots

A baseline snapshot of the pre-overhaul pages is retained under `tmp/f2-baseline/`. Local Git metadata is initialized; the initial commit and an approved remote remain to be established. No code has been published.
