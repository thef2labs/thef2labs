# F2 Labs admin preview

Run `npm ci`, then `npm run dev`. Open [the admin workspace](http://localhost:3000/admin). No Supabase, payment or email credentials are required. Use Node.js 26.13.1 for the currently verified toolchain; `.node-version` records it.

When using another hostname/port, set `APP_ORIGIN` to the exact browser origin and restart the server. For example, the local production-build review on port 3101 uses `APP_ORIGIN=http://127.0.0.1:3101`. Mutation origin checks use this configured value, including behind a hosting proxy.

## What works locally

| Workspace | Preview behavior |
| --- | --- |
| Overview | Sample capture/refund metrics, Kolkata date filters, current queues, drill-down links and freshness |
| Orders | Reference/status filters, five-row server pagination, preserved list return path, immutable sample items/totals, internal notes and fulfillment transitions |
| Products | Concept catalog and revision-checked name, summary and price drafts |
| Inventory | Available/reserved balances, reasoned adjustments, protected reservations and sample stock ledger |
| Inquiries | Reference/status filters, assignment, follow-up notes and status changes |
| Activity log | Append-only sample operation events with actor, target and correlation reference |
| Staff & access | Permission descriptions and connected onboarding prerequisites |
| Launch readiness | Missing business approvals and service verification blockers; purchasing remains unavailable |

The Owner/Manager/Support selector is an explicit simulation. The server also checks the selected role; changing the interface or calling the preview API directly does not bypass that role's permission rules. **This is not staff authentication or MFA.** A person reviewing fixtures can choose any preview role. No real staff records are exposed.

The preview is available only with `APP_ENV=local|preview` and `STOREFRONT_MODE=fixture`. Staging/production reject fixture configuration. Connected adapters remain deliberately blocked; switching the mode does not enable a partially configured real store.

## Sample storage and operations

The API creates isolated server-memory sample state for each browser cookie. The cookie is HttpOnly and SameSite=Strict; mutations require the same Origin. Responses use private/no-store and noindex headers. A session expires after an hour of inactivity, a server restart, process eviction or a browser reset. At most 100 disposable preview sessions are retained in a process. Multiple server processes do not share sample state.

Reloads retain changes while that session exists. **Reset sample changes** affects only that browser's sample workspace. Do not enter real customer information. No database records, messages, stock reservations, courier requests, payment orders or refunds are created. Sample catalog edits do not publish to the storefront. Fulfillment changes record sample events, without claiming that a shipment notification was delivered or queued durably.

All mutations carry a row version. A stale request receives HTTP 409; reload the newer version before retrying. Stock adjustments cannot reduce on-hand quantities below reserved quantities. Audit entries omit note/reason contents; the stock ledger separately retains the sample adjustment reason. In-memory transactions are only an offline adapter, not database concurrency or durability evidence.

## Metric definitions

- Paid orders: first captures within the selected period.
- Captured collections: captured item, delivery and tax amounts, in integer paise.
- Processed refunds: refunds processed within the period, including refunds of earlier captures.
- Net collections: period captures minus period processed refunds; may be negative and is not profit.

Dates use Asia/Kolkata calendar days with inclusive date inputs and a half-open UTC interval. For example, 10 December 2026 maps to `[2026-12-09T18:30Z, 2026-12-10T18:30Z)`. Metric links filter capture/refund event periods. Operational queue counts cover all current sample records, independently of the financial date filter. Failed loads show errors, not zero totals. Support receives no financial aggregates or captured-amount list columns.

Default fixtures cover 1–10 December 2026: 11 captured orders, ₹8,839 captured, ₹699 processed refunds and ₹8,140 net. Sample delivery/tax values are zero solely for the preview; they are not approved commerce rules.

## Connect later

`src/lib/admin/service.ts` holds the permission/state rules and an `AdminRepository` boundary. `MemoryAdminRepository` and `fixtures.ts` are the offline adapters. A connected implementation still needs transactional PostgreSQL persistence, database policies, verified Auth/MFA context, next-request revocation, media approval, durable inbox/outbox/jobs and provider reconciliation. Never reuse the query-string role selector as connected authorization.

Before onboarding staff: apply and verify the reviewed staff schema/policies, target the first Owner by a verified Auth user ID, require MFA, test the denial matrix and last-Owner protection, and record a recovery drill. Invitations and role mutation controls remain unavailable in this preview.

Follow `openspec/changes/productionize-f2-labs-store/tasks.md`. Fixture evidence does not close tasks that explicitly require a real staging product, database policy checks, external recipient delivery, provider events or recovery exercises.
