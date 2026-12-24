# Payment setup and connection recovery - 24 December 2026

The reported checkout was saved as Live Mode, pending, with uncertain provider setup and no attached Razorpay order ID. It later expired without a verified paid timestamp. These were read-only database observations; they do not establish whether money moved at the provider. No operator-generated replacement order, refund or paid flag was created during investigation.

The screenshot's Confirming checkout button meant provider order creation could not be confirmed. Previously both provider rejection and a network timeout were conservatively left uncertain, but the resulting screen did not explain recovery well enough. The new screen retains the saved checkout, offers a read-only Check checkout status action and a link to its saved order/contact, and does not offer Pay until provider setup is confirmed. It never retries order creation automatically. Existing capture evidence, amount checks, idempotency and stock handling are unchanged.

Status polling is serialized, cancellable and bounded per read, with exponential backoff for failed requests and a manual recovery path after automatic checks pause. Network failures are visible instead of silently leaving the button disabled. Automatic GET requests use `?snapshot=1` to return authenticated, owned database status promptly and schedule a best-effort provider read using Next.js after. The normal GET used for explicit checks and the pre-payment path still waits for fresh provider evidence. Durable jobs/webhooks remain required; after is not a replacement for durable recovery. Customer/order authorization is checked before any state is returned or background recovery is scheduled. Footer links no longer eagerly prefetch every destination.

The quote handler overlaps its authentication and attempt-cookie reads while retaining the same authoritative database quote. The previously prepared Dublin configuration is now present in GitHub and the deployed dynamic responses identify dub1. Two later hosted quotes completed in 1,063 and 547 ms, with correct INR 298 totals for a white helmet holder plus shipping. Earlier US-region observation was 2,344 ms. These are small real measurements, not a latency guarantee; no order creation or payment was performed by the timing checks.

## Read-only deployed Razorpay check

After upload/redeployment, an active Owner signed in with MFA can open:

`https://thef2labs-staging.vercel.app/api/admin/payments/health`

It makes only a provider GET authentication check and discards provider records. It returns no credentials, account records or raw provider error bodies. Customers/non-Owners are denied before a provider request. It does not create orders, payments or refunds. Result meanings:

- `ok: true`: the deployed credentials were accepted for the displayed mode. This does not verify webhook/job delivery, capture or overall launch readiness.
- `category: authentication`, status 401/403: review the matching Key ID and Key Secret for that mode in the hosting environment. Do not rotate working keys just to run the check.
- `category: connection`: the server could not complete its provider request; inspect runtime logs/connectivity.
- Other categories distinguish provider rejection, rate limiting, unavailability or local verification/configuration without exposing sensitive details.

Provider creation/reconciliation errors now log safe structured events containing an event name, internal order reference, mode, category and HTTP status only. No keys, Authorization headers, cookies, provider bodies or delivery details are logged. Existing ambiguous orders retain their state and are not recreated merely because settings have changed. Check the provider/dashboard and existing checkout before deliberately starting another transaction.

## HTTP/2 findings and verification

The user's intermittent ERR_HTTP2_PROTOCOL_ERROR was not reproduced in two isolated Chrome account/order-history/FAQ navigation passes. Direct HTTP/2 probes of HTML, RSC and API routes also completed with valid Brotli responses. The update reduces unnecessary background requests and makes failures recoverable; it does not claim to have identified or fixed an HTTP/2 protocol defect. Vercel connector access is disabled by the workspace administrator and the browser helper could not start, so private deployment logs were not inspected. Compare Incognito/another connection and use host logs if transport errors continue.

308 unit/API/component tests, ESLint, TypeScript and optimized connected builds passed. Recovery Chrome tests at 375 and 1440 pixels used intercepted synthetic order responses: a failed status read displayed a warning, manual GET recovered provider-ready state, and only one synthetic create action occurred. Anonymous and customer health-check access was denied; a disposable Owner with genuine MFA successfully ran the actual read-only Test Mode check. Live credentials remain unverified until the Owner runs the deployed endpoint. No real order/payment was created by these tests, and disposable accounts were removed.

All 42 fixture Chrome regression journeys passed after these changes. The fixture development run still logged image loading/performance warnings; those are not claimed resolved by this recovery update.
