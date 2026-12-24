# Owner-approved catalog, 24 December 2026

| Product or option | Price in INR | Opening stock |
| --- | ---: | ---: |
| Helmet Holder - White (single) | 199 | 20 singles |
| Helmet Holder - Mixed pack of 4 | 249 | 20 packs |
| Curious Cat Figure - Red | 99 | 20 |
| Curious Cat Figure - Black | 99 | 20 |
| Fluted Glow Lamp | 1,499 | 20 |
| Monkey Banana Hanger | 199 | 20 |
| Patterned Keychain Case | 99 | 20 |
| Ripple Device Stand | 999 | 20 |
| Sculpture Controller Stand | 999 | 20 |
| Twist Table Lamp | 1,499 | 20 |

The Owner confirmed one white helmet holder or a mixed pack containing one each of red, blue, white and yellow. Twenty units per sellable option was selected within the requested 11-29 range. A mixed-pack inventory unit represents a complete pack of four, and its order line is priced at INR 249 per pack.

Prices and opening inventory have been applied to Supabase as eight active products and ten options. Cat finishes share the same INR 99 price. The helmet base price is 19,900 paise; the mixed pack has a 5,000-paise adjustment. Server quotes, cart totals and immutable order snapshots use these prices. No compare-at discounts, physical specifications or extra materials were invented. Missing technical specifications remain blank with a request-for-details note where needed.

The four new images were copied unchanged:

| Source in `sample assets/real models` | Published asset in `public/images/real-models` |
| --- | --- |
| `Designer (9).png` | `helmet-holder-red.png` |
| `Designer (10).png` | `helmet-holder-blue.png` |
| `Designer (11).png` | `helmet-holder-white.png` |
| `Designer (12).png` | `helmet-holder-yellow.png` |

The white option selects its white photograph; the mixed pack selects a red photograph and the gallery shows all four finishes. The mixed-pack description explicitly states its contents. The white option is selected by default, even when database ordering places the mixed pack first.

`src/lib/owner-catalog.json` records the approved opening configuration. `scripts/apply-owner-catalog.mjs` is bound to the selected F2 Labs project. It was rehearsed in rollback mode before application and records its revision/checksum privately. Repeating an applied revision does not reset inventory. Ongoing prices and inventory should be managed in admin; the database remains authoritative over static fallback galleries.

Only the exact six old development sample listings were archived from sale. Historical orders, payments, refunds and stock evidence were preserved. No checkout was enabled, and no provider charge/refund or external email was sent.

Verification: `npm run db:verify-owner-prices` checks product/option prices and both helmet quote/order totals using synthetic customer/order/hold records that are fully rolled back. `npm run test:real-models` checks the connected pages, galleries, prices, helmet selection, cart and search without creating any orders or submitting forms.

The combined update archive contains the earlier live-payment changes as well as this catalog update. Extract and upload its contents at the GitHub repository root, then let Vercel rebuild. The new image files and UI changes require that deployment; the Supabase price/inventory import is already complete. Live payment activation still requires the configuration and checks in [live-payments.md](live-payments.md).
