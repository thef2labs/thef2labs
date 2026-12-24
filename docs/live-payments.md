# Live Razorpay checkout

The application supports Razorpay Test and Live Mode. Once enabled, live checkout is available to every verified signed-in customer. There is no extra test-buyer allowlist or test-only amount cap. Existing stock/cart/provider limits still apply, including the current INR 1–1,000,000 order range.

Status update, 24 December 2026: the Owner configured the deployed Live credentials and reported a successful payment. A read-only database check confirmed one INR 198 order recorded as paid. Live webhook delivery and hosted recovery are still unverified (the Live inbox had no events at that check). Local development credentials remain Test Mode. Earlier setup steps below describe the original preparation; do not reset a working deployment or disable payment recovery for outstanding orders. See [real-domain-cutover.md](real-domain-cutover.md) before moving customer traffic.

## Existing Supabase project

The Owner selected one project, `supbleonuddkfrzqjcdh`. Both Supabase reference variables identify it. The Vercel project is named `thef2labs-staging`, while `APP_ENV=production` identifies the protected production candidate. Keep using `https://thef2labs-staging.vercel.app` until the main-domain cutover. Do not set `APP_ENV=staging` with that same production reference.

Migration `20261224010000_live_commerce.sql` has been applied to this project. It adds live orders, immutable order modes, mode-scoped webhook/reconciliation/refund claims, Owner-confirmed live refunds, and separate financial summaries. Existing orders/inbox rows remain `test`. Legacy worker functions remain scoped to Test Mode. Snapshot, ownership, MFA, audit and stock guards remain in place.

New installations must apply the migration before using the updated code. Uploading SQL to GitHub does not execute it on Vercel. Do not edit applied migrations or disable integrity triggers. `npm run db:verify-live-commerce` checks synthetic records inside a rolled-back transaction without provider requests. Do not run development seed/bootstrap/test tools against customer production data.

## 1. Deploy with purchases disabled

Upload the changed files in the delivery manifest, preserving paths. Complete CI and deploy the resulting `main` commit. Keep `PAYMENT_MODE=disabled` and `PURCHASES_ENABLED=false` during setup. The [environment reference](live-payments.env.example) contains placeholders only.

Real credentials belong in this Vercel project's **Production** environment settings. Never commit populated environment files. The private import file in local `tmp/` is excluded from the source update.

## 2. Configure Razorpay Live Mode

Use an activated Razorpay account. Switch its Dashboard to **Live Mode**, then open **Account & Settings → Website and app settings → API Keys**. Enter the live Key ID (`rzp_live_...`) as `NEXT_PUBLIC_RAZORPAY_KEY_ID`, and its Key Secret as `RAZORPAY_KEY_SECRET`, in Vercel. Preserve the old website's working credentials and webhook during the transition.

Configure automatic capture in Live Mode. Authorization alone is not a paid order: the application requires matching provider-fetched payment/order evidence with capture confirmed. Checkout and server credentials must belong to the same mode.

The Owner's account has Razorpay's multiple-secrets feature enabled. Keep the shared active Live public key and use a separate active secret for this website (for example `NEW_WEBSITE`); the old site's Primary secret can remain unchanged. Any active secret works with an active public key in the same mode. Do not rotate the old site's secret unnecessarily. See [Manage API Key Secrets](https://razorpay.com/docs/payments/dashboard/account-settings/api-key-secrets). Website approval is a separate requirement: the earlier blocked UPI attempt reported that the staging domain did not match the registered websites.

Create an additional **Live Mode** webhook for:

```text
https://thef2labs-staging.vercel.app/api/payments/razorpay/webhook
```

Choose a separate random secret of at least 16 characters; save the same value as `RAZORPAY_WEBHOOK_SECRET` in Vercel. Subscribe to `payment.authorized`, `payment.captured`, `payment.failed`, and `order.paid`, and configure an operational alert email. This webhook secret is separate from the API Key Secret.

Razorpay must reach the endpoint through deployment protection. Configure and test a narrowly scoped host exception/routing arrangement, retaining reviewer protection elsewhere where possible. Do not place a broad protection-bypass token in the webhook URL. The application verifies signatures against exact raw bytes before parsing or storage. Refund completion uses provider fetches and scheduled reconciliation; it does not depend on refund webhook delivery.

Official references: [API keys](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys), [integration and capture verification](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps), [webhook setup](https://razorpay.com/docs/webhooks/setup-edit-payments).

## 3. Schedule recovery

Save a long random `CRON_SECRET` in Vercel. Schedule `GET` or `POST /api/jobs/payments` at least once per minute with `Authorization: Bearer <CRON_SECRET>`. Allow enough execution time for provider requests, monitor failed invocations and investigate retries. The laptop's local worker is not the deployed scheduler. Database reservation expiry runs independently.

[vercel-payment-cron.example.json](vercel-payment-cron.example.json) shows a minute-based Vercel Cron configuration. It is deliberately not an active root `vercel.json`: confirm the hosting plan supports that frequency, then merge it into the root configuration if Vercel Cron is selected. Vercel Cron sends `CRON_SECRET` in its Authorization header; also verify that host protection admits the request. Alternatively use a reliable external scheduler with that header. Never put secrets in URLs or public JSON.

When live keys, webhook access and scheduling are ready, set `PAYMENT_MODE=live` and redeploy with **`PURCHASES_ENABLED=false`**. This permits live recovery without accepting new orders. To pause future purchases, set `PURCHASES_ENABLED=false` while retaining `PAYMENT_MODE=live` until outstanding payments/refunds are resolved. Disabling payment mode also stops webhooks and provider reconciliation.

## 4. Confirm products and commercial rules

The Owner's later catalog update supplies eight real products and ten sellable options with approved prices and opening inventory. Those records have been imported into Supabase; see [owner-catalog-prices.md](owner-catalog-prices.md). The display-image fallbacks cannot manufacture checkout inventory. Upload/deploy the new assets and verify the actual product/option before charging; review the remaining physical specifications and commercial rules. No synthetic low-price payment-test product was published.

Edit `src/lib/checkout-config.ts` and rebuild, or enter server-only `CHECKOUT_CONFIG_JSON` containing all fields below:

| Field | Required value |
| --- | --- |
| `revision` | New descriptive revision whenever terms change |
| `kind` | `approved`, after actual Owner review |
| `shippingPaise` | Confirmed shipping amount in integer paise |
| `freeShippingThresholdPaise` | Item subtotal at/above which shipping is free; omit or use `null` for a flat fee |
| `taxMode` | `none`, `inclusive`, or `exclusive` |
| `taxBasisPoints` | Confirmed rate; 1800 means 18% |
| `pinPrefixes` | Approved Indian PIN prefixes, or `["all"]` if serviceable |

Enter one valid JSON object using actual approved values. Tax treatment and delivery areas still need review. The active server payment mode supplies quote/order mode; extra JSON keys cannot override it. Prices, totals and stock are server/database-owned. Existing order snapshots retain their original rules and prices.

The Owner has since approved shipping of INR 99 below INR 499 and free shipping from INR 499. File defaults now use `shippingPaise: 9900` and `freeShippingThresholdPaise: 49900`. If Vercel already has `CHECKOUT_CONFIG_JSON`, update those two fields and its revision there: the environment JSON overrides the file. Keep the actual reviewed tax and PIN settings. Threshold eligibility uses database-priced item totals before shipping and separately added tax; it never uses client-submitted prices or the shipping-inclusive amount. Custom/bulk shipping remains individually quoted. See [shipping-and-offers.md](shipping-and-offers.md).

Before inviting customers, replace draft policies with accurate information and review cancellation/return windows in `src/lib/operations-config.ts`; its development defaults remain blocked on hosted customer requests until approved. Complete remaining [launch inputs](launch-inputs.md), backup/restore, monitoring and recovery checks. `/api/ready` still needs its connected evidence adapter. This change does not fabricate service-readiness or business-approval evidence.

## 5. Verify an agreed real transaction

If a Vercel build reports `Live purchasing requires a recorded COMMERCE_LAUNCH_APPROVAL`, the deployment has `PURCHASES_ENABLED=true` without its approval reference. To deploy with checkout paused, set `PURCHASES_ENABLED=false` in that project's Production environment and redeploy. Keep `PAYMENT_MODE=live` if live recovery is already configured. No source edit or new Razorpay key is needed for this error.

`COMMERCE_LAUNCH_APPROVAL` is a server-side text reference to the Owner's actual decision, not a credential issued by Razorpay or Supabase. Once the steps above are verified and the Owner approves activation, record an identifiable decision/date there and enable purchases. Setting it makes checkout available to all verified signed-in customers; the staging project name does not restrict live buyers.

Record the Owner's launch decision as a meaningful `COMMERCE_LAUNCH_APPROVAL` reference. Do not invent an approval to satisfy validation. After rules, catalog, jobs/webhook and the specific transaction are agreed, set `PURCHASES_ENABLED=true` and redeploy. All verified signed-in customers can then start checkout; this is not a staff-only test mode.

The buyer completes Razorpay checkout personally. Payment credentials, OTPs and authenticator codes stay on the appropriate website/app. Confirm the same amount/reference in the provider's Live Dashboard, customer history and admin workspace. Browser success or authorization alone is insufficient. Refresh/retry must not create another provider order or consume stock twice.

An Owner with recent MFA may request the separately approved refund from the order. Confirm its amount and reason, then verify the provider-fetched processed state in both systems. Pending/uncertain refunds reserve their refundable balance and are reconciled by the scheduler; ambiguous responses never cause automatic replacement refunds. Refunds do not automatically restock or cancel fulfillment.

Pause new purchases again after a controlled test if launch review is incomplete. Retain immutable payment/refund/stock records and investigate exceptions. One completed payment does not verify every customer-launch requirement.
