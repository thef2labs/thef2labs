# Tasks

## 1. Project Setup and Learning Workflow

- [x] 1.1 Scaffold a TypeScript Next.js App Router application without removing the existing OpenSpec or sample-assets folders; verify the default page starts with `npm run dev`.
- [x] 1.2 Configure Vitest and Playwright scripts with one passing unit smoke test and one passing browser smoke test; verify both commands run successfully.
- [x] 1.3 Add a beginner-oriented README with Node/npm prerequisites, setup and run commands, test commands, project structure, and a placeholder `.env.example`; verify each documented command is accurate and no secret is committed.

## 2. Storefront Shell and Content Pages

- [x] 2.1 Build the original responsive design tokens, header, navigation, footer, and shared page layout using authorized or clearly marked placeholder imagery; verify navigation works at desktop and phone viewport sizes.
- [x] 2.2 Add the home, about, blog index/article, bulk-order, and contact pages with original sample copy; verify each route renders and its primary links reach the expected pages.
- [x] 2.3 Add component and Playwright checks for navigation, mobile layout, keyboard access, and visible page headings; verify the focused test suite passes.

## 3. Supabase Foundation and Product Catalog

- [ ] 3.1 Create versioned Supabase migrations and seed data for collections, products, variants, product media, and inquiries; apply them to the development project and verify expected tables and sample rows exist.
- [ ] 3.2 Configure typed server and browser Supabase clients, environment-variable validation, and product-media access policies; verify privileged credentials are not exposed in client bundles.
- [ ] 3.3 Implement collection browsing, sorting, product details, availability, variant selection, and configured personalization; add unit and browser tests for ordering, empty states, price display, and invalid options.
- [ ] 3.4 Connect contact and bulk-order forms to validated server-side inquiry storage; verify valid submissions persist and invalid submissions show field errors without creating records.
- [ ] 3.5 Document Supabase project setup, migration/seed commands, and required environment variables; verify a fresh development database can be initialized from the documented steps.

## 4. Customer Accounts

- [ ] 4.1 Add customer profile and saved-delivery-detail schema, Supabase Auth configuration, and row-level policies; verify migration tests prevent one customer from reading or editing another customer's profile.
- [ ] 4.2 Implement registration, sign-in, sign-out, account recovery, and profile editing; verify valid flows work and invalid credentials display safe, useful errors.
- [ ] 4.3 Add account-flow tests and document the Supabase Auth redirect and recovery setup; verify the documented local sign-up and recovery flow works.

## 5. Cart, Orders, and Razorpay Checkout

- [ ] 5.1 Implement cart item configuration, quantity changes, removal, and subtotal calculation; verify unit tests cover option-specific prices and quantity edge cases.
- [ ] 5.2 Add order and order-item migrations plus transactional stock reservation and expiry/release behavior; verify concurrent checkout tests cannot reserve more stock than is available.
- [ ] 5.3 Implement server-created Razorpay test orders, signature-verified payment results and webhooks, and idempotent order updates; verify valid, invalid, duplicate, cancelled, and mismatched-amount payment tests.
- [ ] 5.4 Build authenticated checkout, delivery details, recoverable payment states, confirmation, and customer order history; verify an end-to-end test creates one paid order with an immutable item and amount snapshot.
- [ ] 5.5 Document Razorpay test-mode credentials and webhook setup, and keep local secrets out of version control; verify payment tests run without live credentials or real charges.

## 6. Store Administration

- [ ] 6.1 Add a trusted administrator-role provisioning step and protect admin pages and server mutations; verify shoppers are denied and newly registered accounts receive no admin privilege.
- [ ] 6.2 Implement admin product, option, inventory, and authorized image management; verify tests cover create, edit, publish, unpublish, stock updates, and shopper-visible availability.
- [ ] 6.3 Implement order search and fulfillment-status updates without changing verified payment data or purchase snapshots; verify admin and customer views show the permitted status changes.
- [ ] 6.4 Document safe administrator provisioning and role removal; verify the setup procedure grants access only to the intended account.

## 7. Cross-Feature Verification

- [ ] 7.1 Run a browser journey covering customer registration, catalog selection, cart, test payment, confirmation, and order history; verify it passes without live payment credentials.
- [ ] 7.2 Run a browser journey covering denied shopper access and authorized admin product/order management; verify no unauthorized read or mutation succeeds.
- [ ] 7.3 Run the complete lint, type-check, unit, and browser-test suites; verify all storefront routes remain usable at desktop and phone viewport sizes.
