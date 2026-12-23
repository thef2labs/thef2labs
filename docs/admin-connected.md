# Connected staff operations

Open `http://127.0.0.1:3100/admin`. Sign in with an approved email, verify the email code, and complete authenticator verification. Every operational request checks active membership and MFA again. Pending invitations do not grant access. `npm run db:bootstrap-admins` resolves only the approved, confirmed identities; it never revives a revoked membership. See [database recovery](database-foundation.md) for targeted Owner recovery. Staff invitation/revocation controls remain operator-managed; the staff page is read-only.

## Roles and dashboard

Owner and Manager can manage the catalog, stock and fulfillment. Support can review limited customer/order projections, add private notes and follow up inquiries. Support cannot access financial dashboard aggregates, stock mutations or catalog controls. Only Owner can initiate a refund, after an authenticator check within the preceding ten minutes.

Dashboard dates are full Asia/Kolkata calendar days, represented by a half-open UTC range. Captures use the first verified `orders.paid_at`; refunds use verified `refund_intents.processed_at`. Net collections are captures minus processed refunds in the selected period and may be negative when an older purchase is refunded. These are Test Mode payment movements, not revenue recognition, profit, settlement or bank balance. Failed data loads show an error rather than zero totals. Queues show current operational work independently of the metric period.

## Publish a product

1. Create a private product draft. Select a collection and enter decimal INR prices; storage and provider amounts use integer paise.
2. Complete material, measured dimensions with units, compatibility, package contents and care. Add at least one unique active SKU. New SKUs start with zero physical stock.
3. Upload JPEG, PNG or WebP with alt text and source/ownership context. The server verifies the actual format, dimensions and size, strips metadata and re-encodes WebP. Maximum input is 10 MB / 24 megapixels. SVG, animation and mismatched file types are rejected.
4. Approve each selected image for the exact product. Review the private preview, explicitly confirm the publication review and publish. Draft media remains private until publication. Published image versions are immutable; upload a new asset to replace an image.
5. Receive physical stock through Inventory. Verify the published product, collection and search. Later draft edits do not change published copy or prices until published. Archive removes the listing from active browsing while preserving purchase snapshots, media and audit evidence.

Published URL slugs remain stable. Saves and publications check row versions; a stale editor cannot silently overwrite another change. Reload after a conflict only after preserving your intended edits. The collection editor controls collection visibility, name and description. Existing orders retain their original names, options, images, personalization, delivery details, fee rules and prices.

### Color photos

Each finish is a SKU option on the same product. Upload its matching photo under **Product imagery**, then choose it in **SKU options → Photo for [finish]**. The picker shows the actual thumbnail and flags images awaiting approval. A photo can serve as both the main gallery image and a color image without uploading it twice.

Use **Private preview → Preview color** to check the photo and base price plus that option's adjustment. Save the private draft, review the images and publish when ready. All referenced gallery and color photos must be uploaded and approved; the review checklist includes both. Uploads stay in private Supabase Storage until approved publication. Assigning an image does not publish the draft.

Selecting a color in the shop or product page opens its assigned photo and carries that SKU into the cart. A color without a matching photo uses the main product image, with a notice on the product page; admin identifies those missing assignments. The swatch is a selector, not an image-generation or recoloring tool. Use a photo or accurate render of the finish you intend to supply.

## Stock

On hand is physical inventory; reserved is pending-checkout stock; available is their difference. Record a reason for receipts, damage/write-offs and count corrections. A receipt increases stock; damage decreases it. Adjustments cannot reduce physical stock below active reservations. Low-stock thresholds affect the review queue, not quantities. Ledger and audit entries preserve actor, reason and resulting balances. Retry the same failed request rather than inventing another adjustment for an unknown outcome.

Return restocking requires an inspected return with a `restock` disposition. Copy its request ID from the order and record each returned SKU once. The total across return requests cannot exceed purchased quantity. A refund, cancellation or return approval never automatically restocks anything. Review personalized items explicitly for resale suitability.

## Orders and customer requests

Search by order reference, customer name or email. The private search term is held in a short-lived HttpOnly staff cookie, bound to the user, and is cleared on sign-out; customer details do not enter shareable order filter URLs. Lists are paginated and details preserve filter/page return context. Internal notes remain staff-only and are excluded from shopper data and notification snapshots.

For an eligible paid order, progress through preparing, packed, shipped and delivered. Shipping requires a courier and tracking reference; an optional tracking URL must use HTTPS without credentials. Unpaid, held, accepted-cancellation, full-refund and unresolved-refund orders cannot advance fulfillment. A shipment queues exactly one notification intent. Record actual delivery only after confirmation.

Customers can request cancellation before shipping or a return after delivery. Staff review, approve/reject, record receipt, inspect with a disposition and close returns. Current request windows are explicitly **development-only** in `src/lib/operations-config.ts`: 72 hours for cancellation and 336 hours after delivery for a return. Approved real business policies are required before commerce. Requests snapshot their policy revision. Cancellation stops fulfillment and releases any unpaid reservation; it does not refund captured payment or restock consumed inventory.

## Refunds and exceptions

Refunds operate only against captured **Razorpay Test Mode** evidence. Owner must verify the authenticator again, enter an amount/reason and confirm the action. The minimum is INR 1 and a partial refund cannot leave a sub-INR-1 remainder. Pending, dispatching, uncertain and review amounts remain committed under an order lock, so concurrent requests cannot exceed the captured balance.

The server claims a durable intent once and supplies its stable provider idempotency reference. It fetches provider evidence before recording a processed refund. A timeout after possible provider acceptance becomes uncertain; it never blindly posts a replacement. Use **Check status**, the payment/refund review queues, and the Razorpay Test dashboard to investigate. The worker also reconciles unresolved intents. A non-unique/missing receipt match stays unresolved and keeps its commitment. Do not create another intent to bypass an uncertain one.

Late captures with unavailable stock, explicitly cancelled orders or multiple captured payments remain held for review. Inspect the original payment(s), immutable order and ledger before a resolution. The automated refund limit covers the order's captured amount; exceptional duplicate/excess payments and disputes require provider-dashboard investigation and an operator record. Do not promise shipment or mark an order paid manually to clear the queue.

## Notification and launch boundary

Shipment, accepted cancellation and verified refund events record durable, deduplicated notification intents. **No transactional notification sender is implemented yet.** A queued intent does not mean email was sent or delivered. Supabase Auth SMTP is a separate, restored sign-in service. Genuine incoming payment webhooks still require an approved public HTTPS deployment; local signed-webhook tests are not external delivery proof.

All demonstrated products, customers, payments and fulfillment records are development fixtures. Synthetic listings are archived after verification; immutable orders/ledgers and their required synthetic customers remain. Real catalog/media, approved fees, serviceability, policies, hosting, notification delivery, monitoring and recovery acceptance remain launch work. No live purchase or production deployment is authorized by these checks.

## Verification

```powershell
npm run db:verify-admin
npm run test:admin-layout
npm run test:admin-concurrency
npm run test:admin-workflows
```

Database checks roll back their synthetic records. Layout checks create disposable confirmed staff sessions with their own real MFA enrollment and send no email. Concurrency checks create a labelled isolated SKU, race a write-off against last-unit checkout, release holds and archive the fixture without contacting Razorpay. The workflow check uploads a labelled synthetic concept asset, publishes it, receives stock, completes a real hosted **Test Mode** purchase, fulfills it, reviews an inspected return, restocks once, verifies partial/full refunds and competing-refund rejection, and checks role denials. It creates persistent immutable Test Mode evidence; use only the configured development project. Safe result references and screenshots are written under ignored `tmp/admin-connected-review/`. No real user's authenticator secret is read or changed.
