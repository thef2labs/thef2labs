/** Edit these values before approving real commerce. All amounts are paise.
 * These initial values are EXPLICIT TEST SETTINGS, not F2 Labs business terms.
 * The payment adapter currently accepts Razorpay Test Mode only.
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
