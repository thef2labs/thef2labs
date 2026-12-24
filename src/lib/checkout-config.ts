/** Edit these values or set server-only CHECKOUT_CONFIG_JSON before real commerce.
 * All amounts are paise. These defaults are development settings, not approved terms.
 */
export const checkoutConfig = {
  revision: "development-test-v1",
  kind: "development-test" as "development-test" | "approved",
  shippingPaise: 0,
  taxMode: "none" as "none" | "inclusive" | "exclusive",
  taxBasisPoints: 0,
  // "all" permits syntactically valid Indian PINs for testing. Replace with
  // approved prefixes (for example ["560"]) to limit delivery areas.
  pinPrefixes: ["all"] as string[],
};
