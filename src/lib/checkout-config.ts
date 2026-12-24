import { defaultShippingPolicy } from "./shipping";

/** Edit these values or set server-only CHECKOUT_CONFIG_JSON before real commerce.
 * Shipping is Owner-approved. Tax and serviceability still need review.
 */
export const checkoutConfig = {
  revision: "shipping-99-under-499-2026-12-24",
  kind: "development-test" as "development-test" | "approved",
  ...defaultShippingPolicy,
  taxMode: "none" as "none" | "inclusive" | "exclusive",
  taxBasisPoints: 0,
  // "all" permits syntactically valid Indian PINs for testing. Replace with
  // approved prefixes (for example ["560"]) to limit delivery areas.
  pinPrefixes: ["all"] as string[],
};
