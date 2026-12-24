import { describe, expect, it } from "vitest";
import { defaultShippingPolicy as policy, shippingForSubtotal, shippingPolicyText, shippingProgress } from "./shipping";
import { getCheckoutRules, publicShippingPolicy } from "./checkout-rules";

describe("approved shipping threshold", () => {
  it.each([[0, 0], [9900, 9900], [49899, 9900], [49900, 0], [49901, 0], [149900, 0]])("charges the correct shipping for subtotal %i paise", (subtotal, expected) => {
    expect(shippingForSubtotal(subtotal, policy)).toBe(expected);
  });
  it("announces the exact remaining spend and eligibility after quantity changes", () => {
    expect(shippingProgress(24900, policy)).toContain("250");
    expect(shippingProgress(49899, policy)).toContain("0.01");
    expect(shippingProgress(49900, policy)).toBe("Your order qualifies for free shipping.");
    expect(shippingPolicyText(policy)).toContain("499 or more");
  });
  it("keeps older flat-fee rules compatible and allows explicit always-free shipping", () => {
    expect(shippingForSubtotal(99900, { shippingPaise: 9900 })).toBe(9900);
    expect(shippingForSubtotal(99900, { shippingPaise: 9900, freeShippingThresholdPaise: null })).toBe(9900);
    expect(shippingForSubtotal(9900, { shippingPaise: 0 })).toBe(0);
  });
  it.each([-1, 1.5, "49900", 0, true, 100000001])("rejects a malformed threshold %j before checkout or public display", threshold => {
    const rules = { revision: "synthetic-shipping", kind: "approved", ...policy, freeShippingThresholdPaise: threshold, taxMode: "none", taxBasisPoints: 0, pinPrefixes: ["560"] };
    const variables = { CHECKOUT_CONFIG_JSON: JSON.stringify(rules) };
    expect(() => getCheckoutRules({ application: "production", payment: "live" }, variables)).toThrow("settings need review");
    expect(publicShippingPolicy(variables)).toBeNull();
  });
  it("exposes only the effective fee policy while keeping server mode and quote ownership intact", () => {
    const variables = { CHECKOUT_CONFIG_JSON: JSON.stringify({ revision: "synthetic-shipping", kind: "approved", ...policy, taxMode: "none", taxBasisPoints: 0, pinPrefixes: ["560"], paymentMode: "test", secret: "not-public" }) };
    expect(publicShippingPolicy(variables)).toEqual(policy);
    expect(getCheckoutRules({ application: "production", payment: "live" }, variables)).toMatchObject({ ...policy, paymentMode: "live" });
    expect(publicShippingPolicy({ CHECKOUT_CONFIG_JSON: "invalid" })).toBeNull();
  });
});
