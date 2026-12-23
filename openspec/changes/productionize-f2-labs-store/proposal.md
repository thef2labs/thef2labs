# Proposal

## Why

F2 Labs currently demonstrates a storefront, with 30 of 49 overhaul tasks complete, but cannot accept real customers or be operated as a business: connected mode is deliberately blocked and no admin dashboard exists. Complete the commerce foundation, improve the customer experience, and add secure operational tools and release gates before accepting live orders.

## What Changes

- Complete the existing overhaul's connected catalog, inquiry/newsletter persistence, customer authentication, stock reservation, and verified test-checkout requirements as prerequisites; retain their existing specs as the behavioral source of truth.
- Improve the storefront with consistent product-specific imagery and real specifications, tighter section pacing, clear pricing/delivery/returns information, mobile form placement, reliable loading/error states, accessible interactions, search-engine metadata, and measured performance.
- Build `/admin` with a dashboard, catalog/variant/media editor, inventory ledger, order workspace, fulfillment tracking, inquiry queues, content publishing, and settings. Add Owner, Manager, and Support permissions, staff MFA, and an audit trail.
- Add controlled cancellations, refund requests, returns/restock decisions, and payment reconciliation. Operators cannot edit verified payment evidence or immutable purchase snapshots.
- Add durable transactional email delivery and customer preferences, including unsubscribe handling and delivery failure visibility.
- Add data-access controls, private exports, retention and account-deletion workflows, security checks, and privacy-aware logging.
- Add isolated preview/staging/production configuration, deployment checks, monitoring, backups and restore drills, rollback and purchase-disable controls, and a staged live-payment launch.
- **BREAKING for a production release:** sample catalog data, browser-only accounts/orders, `/api/demo`, zero-fee assumptions, draft policies, and test-only configuration must not become production commerce behavior. Fixture mode remains available only for explicit local/preview use.

## Capabilities

### New Capabilities

- `storefront-quality`: Customer-facing visual/content completeness, mobile usability, accessibility, search-engine discoverability, and performance acceptance.
- `store-admin`: Authenticated staff shell, dashboard, catalog/inventory/content/inquiry administration, settings, and accountability.
- `order-operations`: Fulfillment, cancellation, returns, refunds, and reconciliation of provider and store records.
- `customer-communications`: Reliable event-driven transactional email and independently managed marketing preferences.
- `customer-data-protection`: Least-privilege customer data access, exports, retention, and deletion workflows.
- `production-operations`: Environment isolation, deploy/release controls, observability, recovery, and live-commerce readiness.

### Modified Capabilities

None in the published inventory; `openspec list --specs` reports no main specs. The `store-admin` path is reused from the older unimplemented change rather than introducing a second admin capability.

## Impact

- Reuses the current Next.js app and Supabase/Razorpay direction; introduces staff routes, server-only domain services, forward SQL migrations, durable jobs, email delivery, storage policies, and deployment/monitoring configuration.
- `overhaul-f2-labs-storefront` remains the prerequisite owner of connected shopper requirements. This change adds production operation requirements and final launch acceptance; it does not duplicate its ADDED deltas or claim those unfinished tasks are complete.
- This plan supersedes the older `build-nextjs-ecommerce-storefront` admin design/tasks. Before archive, consolidate that legacy scope so `store-admin` is published once. Do not run the older overlapping implementation checklist in parallel.
- Initial launch design: a single F2 Labs merchant, India delivery, INR, prepaid Razorpay checkout, manually entered courier tracking, and stock-backed catalog sales. Custom/bulk work remains a quote/inquiry workflow. International sales, COD, marketplace payouts, automated carrier purchasing, accounting integrations, and campaign broadcasting are follow-ons.
- Managed Next.js hosting, separate Supabase staging/production projects, Razorpay activation, an authenticated email domain, approved catalog/policies, operational owners, and production service plans are launch inputs. Planning requires no credentials or purchases and changes no application code.
