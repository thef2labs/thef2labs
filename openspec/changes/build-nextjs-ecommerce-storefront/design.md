# Design

## Context

See proposal.md for motivation and scope. The project root has OpenSpec and reference screenshots, but no application source, package manifest, or separate product media. The experience therefore starts as a greenfield application, with the screenshots used only for high-level layout and visual direction.

## Goals / Non-Goals

**Goals:**
- Keep the first implementation understandable as a sequence of small, runnable learning milestones.
- Keep prices, permissions, payment state, and customer data authoritative on the server.
- Make development possible with sample catalog content and Razorpay test credentials.

**Non-Goals:**
- Production deployment, live payment activation, fulfillment-provider integration, or a production content-management system.
- Reproducing the reference site's branding, copy, or captured screenshots as production assets.

## Decisions

### Next.js App Router with TypeScript

Use the App Router for page layouts and route organization, TypeScript for the learning project, and server-rendered components for read-mostly pages. Keep browser-side components limited to interactions such as variant selection, cart updates, and payment UI. Use server actions or route handlers for validated mutations.

**Alternative:** Pages Router. It is not selected because the project is new and the App Router provides a single, current routing and server/client component model to learn.

### Supabase owns persistent store data and identity

Use Supabase Auth for customer accounts, PostgreSQL for catalog, inventory, customer profiles, orders, order items, and inquiries, and Storage for authorized product media. Add versioned SQL migrations and seed data so the local sample can be recreated. Enable Row Level Security for customer-owned records; use server-only privileged credentials for trusted administrative operations.

**Alternative:** A custom Node API and separately hosted database. It adds infrastructure and authentication work without improving this learning storefront's stated goals.

### Razorpay checkout is server-created and verified

Create Razorpay orders on the server after rechecking product prices and stock. Store money as integer paise, and keep payment state separate from fulfillment state. Verify payment signatures and webhook signatures on the server, compare order and amount details, and process repeated notifications idempotently before marking an order paid.

**Alternative:** Treating the browser's checkout callback as proof of payment. This is rejected because browser input is not trusted evidence. Use test-mode credentials during development; keep all secrets in environment configuration and out of client bundles and version control.

### Reserve inventory while payment is pending

Use a database transaction to verify stock and reserve the requested quantities when creating a pending order. Release reservations when payment is cancelled or expires; confirm the reservation on verified payment. This prevents concurrent checkouts from overselling sample stock.

**Alternative:** Decrement stock only after payment succeeds. That can accept payment for the final unit in two concurrent checkouts and require a manual refund.

### Protect administration with server-side roles and database policies

Provide a separate admin area for catalog, stock, and fulfillment management. Assign the administrator role only through a trusted setup step; public registration must never grant it. Enforce authorization in server operations and database policies, not only by hiding admin navigation.

**Alternative:** A client-only route guard. It does not prevent direct requests to privileged data or mutations.

### Verify behavior at unit and browser levels

Use Vitest for pricing, validation, and server-side domain logic, plus Playwright for key browser journeys. Keep each milestone's focused tests beside the feature it verifies, and reserve end-to-end tests for cross-feature journeys such as account-to-payment and admin fulfillment.

**Alternative:** Relying only on manual browser checks. They are insufficient for payment verification, authorization boundaries, and regressions in price calculations.

### Build as guided vertical slices

Implement a working page and its smallest supporting data flow at each milestone, then add catalog, identity, cart, checkout, and admin functionality in dependency order. Use original sample copy and authorized or placeholder product imagery; retain the screenshots as references, not embedded page assets.

**Alternative:** Recreate every screenshot in one pass. That obscures the learning path and makes visual, data, and integration problems harder to isolate.

## Risks / Trade-offs

- [Razorpay credentials or webhook configuration are unavailable] → Keep development in test mode and make payment setup a documented, gated milestone; never substitute a client-side fake success for verification.
- [Payment notifications arrive late, repeatedly, or out of order] → Use a persistent idempotency key, verified webhook processing, and distinct payment and fulfillment states.
- [Supabase row-level policies are misconfigured] → Add policy-focused tests for customer isolation and admin authorization before exposing the app beyond local development.
- [Reference screenshots include third-party branding or imagery] → Use only original or explicitly authorized assets and copy; create marked placeholders otherwise.
- [The full feature set is large for a first learning project] → Keep tasks ordered as small checkpoints and leave production deployment and live payments out of the first implementation.

## Migration Plan

There is no existing application or store data to migrate. Create the Next.js app and development Supabase project, apply versioned migrations and seed data, then configure Razorpay test credentials. Roll back application changes through version control and use forward-only database fixes for data-bearing orders; stop accepting new payments before any payment-related rollback.
