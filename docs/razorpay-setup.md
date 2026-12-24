# Razorpay development setup

Connected checkout uses server quotes, atomic stock holds, Razorpay Orders, verified captures and private customer history. This page describes development testing. The application and database also support Live Mode; follow [live-payment deployment](live-payments.md) for that configuration. Adding credentials does not authorize a production launch.

## API keys needed now

1. Sign in at https://dashboard.razorpay.com/ and select **Test Mode**.
2. Open **Account & Settings → Website and app settings → API Keys → Generate Key**.
3. Copy the Key ID and Key Secret to the existing entries in the ignored root `.env.local` file:

```dotenv
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_test_key_secret
```

Save the secret when generating it: it is not displayed again on the ordinary API Keys page. Keep it server-only. No dashboard login, bank credentials, OTP or live keys are needed for development integration. Connected local testing uses `STOREFRONT_MODE=connected`, `PAYMENT_MODE=test`, `PURCHASES_ENABLED=true` and the configured development Supabase project. Set `APP_ORIGIN` to the actual local origin. Fixture mode must keep payments disabled. Configure automatic capture in the Test Mode dashboard: authorization alone is deliberately not marked paid.

Official instructions: [API keys](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys).

Run `npm run razorpay:check` after saving both values. This command refuses live keys before making any network request, then makes a read-only Test Mode Orders API request. It prints no credentials or order data and creates no orders, payments or refunds. A passing check verifies API authentication only. Actual-provider acceptance evidence is recorded in `docs/verification.md`.

## Webhook secret needed when the receiver is ready

The receiver is **`POST /api/payments/razorpay/webhook`**. Once an approved development HTTPS URL exists, use **Account & Settings → Website and app settings → Webhooks → Add New Webhook**, while still in Test Mode. Enter that handler URL and the same separate random secret saved as `RAZORPAY_WEBHOOK_SECRET` locally. This is separate from the API Key Secret. Select `payment.authorized`, `payment.captured`, `payment.failed` and `order.paid`.

Do not register a guessed endpoint or a localhost URL. Razorpay requires a public webhook destination. The application must validate provider evidence before updating payment state; a browser success callback alone is insufficient.

Official instructions: [Set up payment webhooks](https://razorpay.com/docs/webhooks/setup-edit-payments).

The receiver verifies exact raw bytes before parsing, deduplicates event IDs and durably records minimal references before acknowledgement. The inbox stores no card data or full webhook payload. It fetches current provider evidence before applying payment changes. Invalid signatures never update orders. Signed local requests verify the receiver; genuine delivery remains unverified until Razorpay can reach an approved public endpoint. Drain outstanding retries or reconcile them when rotating webhook secrets.

## Editable fees and delivery areas

Edit `src/lib/checkout-config.ts`, then restart/rebuild. Amounts are integer paise: `shippingPaise: 10000` means INR 100; `taxBasisPoints: 1800` means 18%. Tax may be `none`, `inclusive` or `exclusive`; the taxable base includes items and shipping. Inclusive tax is disclosed within the total. Exclusive tax is added, with nearest-paise rounding. These are calculation rules, not approved tax/business terms.

`pinPrefixes: ["560"]` permits matching Indian PIN codes; `"all"` permits all syntactically valid Indian PINs. Change `revision` whenever changing rules. Shipping has now been approved at INR 99 below an INR 499 item subtotal, free at/above INR 499: set `shippingPaise: 9900` and `freeShippingThresholdPaise: 49900`. Update an existing `CHECKOUT_CONFIG_JSON` override too. Tax and PIN defaults still require review; the file's development kind does not authorize live checkout. Existing orders retain original rules, addresses and prices. Changed prices or rules invalidate an unreserved quote.

## Stock, retries and recovery

`stock_quantity` is physical inventory; `reserved_quantity` is held stock. Public availability is their difference. A transaction validates the current catalog/quote and writes the order, immutable items, holds and ledger. Holds last 15 minutes. Capture consumes physical inventory once and clears its hold. Expiry/cancellation releases holds without reducing physical stock. Expiry never releases paid stock.

The HttpOnly checkout-attempt cookie and durable per-customer request mapping make repeated submissions reuse their order. Identical active attempts also reuse stock. The server claims provider creation once. If a request times out after Razorpay might have created an order, the checkout remains uncertain; maintenance looks up its exact receipt. It never blindly sends another create request. Cart/address details survive closed or failed payment windows; resume from `/account/orders`.

Only a valid callback signature plus matching provider order, receipt, currency and integer amount with a **captured payment on a paid provider order** can confirm payment. Webhooks and maintenance also fetch current provider evidence. Duplicate/reordered events cannot consume inventory twice or regress paid status. Naturally expired captures reacquire only free stock. Captures after explicit cancellation, unavailable stock or a second distinct captured payment go to `payment_received_review`, with fulfillment on hold. Customers must not pay again. Inspect the provider dashboard and resolve/refund manually; Owner-confirmed Test Mode refunds and connected fulfillment are available in the admin. See [staff operations and escalation](admin-connected.md).

Set `PURCHASES_ENABLED=false` to pause new quotes/orders. Existing verification, history, signed webhooks and jobs continue while `PAYMENT_MODE=test`. Keep this mode during outstanding payment investigations.

## Durable maintenance

The applied migration installs the database `pg_cron` job `f2-checkout-reservation-expiry` every minute. Quote/reserve also expires stale holds. Database expiry runs independently of the web process.

Save a separate random `CRON_SECRET` in `.env.local`, then run `npm run payments:worker`. It invokes the protected maintenance endpoint every 30 seconds. `npm run payments:reconcile` runs once. The loopback worker defaults to port 3100; set `PAYMENT_WORKER_ORIGIN=http://127.0.0.1:3102` for another local test server. On deployment, configure a reliable scheduler to call `GET` or `POST /api/jobs/payments` with `Authorization: Bearer <CRON_SECRET>` at least every minute, allowing enough runtime for provider calls. Never put the secret in a URL.

The same endpoint reconciles up to two unresolved refund intents per call using provider status or an exact unique receipt match; it never blindly replaces a possibly accepted refund. Refund completion is API-verified. Refund webhooks are not a substitute for this reconciliation. The durable inbox uses leases/backoff so interrupted records remain retryable. Next.js `after` accelerates processing but is not the scheduler. Reconciliation checks recent pending/expired uncertain orders for seven days; older unresolved orders need operator review.

## Verification and test data

`npm run db:verify-checkout` runs rollback-only ownership, immutable snapshot, fee/tax, invalid configuration, stale price, hold/cancellation/expiry, authorized/captured/duplicate/reordered/late-payment checks. `npm test` includes exact-byte signatures, amount matching and timeout-safe provider creation regressions. Run lint, typecheck, builds and fixture browser tests separately.

Only use clearly labelled synthetic customers/products and hosted Razorpay Test Mode methods. Retain immutable test orders and their synthetic customer IDs as evidence; archive synthetic listings afterward. Do not disable integrity triggers or delete order/ledger records for cleanup. No real money or fulfillment is involved. Current acceptance results and remaining service boundaries are in `docs/verification.md`.
