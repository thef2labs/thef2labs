import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { checkoutAvailable, getCheckoutRules, parseCheckoutInput } from "./checkout-rules";
import { readEnvironment } from "./environment";
import { capturedPayment, matchingPaymentEvidence, verifyProviderSignature } from "./razorpay-rules";

const delivery = { recipient_name: " Test customer ", phone: "9000000000", address_line_1: "Test street", city: "Test", region: "Test", postal_code: "560001" };
const line = { slug: "test-piece", variantId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", text: " TEST ", quantity: 2, price: 1, user_id: "untrusted" };
afterEach(() => vi.unstubAllEnvs());
describe("checkout boundary", () => {
  it("takes only normalized selections and Indian delivery details, never submitted prices or identity", () => {
    const result = parseCheckoutInput({ cart: [line], delivery: { ...delivery, country_code: "US", user_id: "untrusted" } });
    expect(result.cart).toEqual([{ slug: line.slug, variantId: line.variantId, text: "TEST", quantity: 2 }]);
    expect(result.delivery).toMatchObject({ recipient_name: "Test customer", country_code: "IN" });
    expect(result.delivery).not.toHaveProperty("user_id");
  });
  it.each([0, -1, 1.5, 100, Number.MAX_SAFE_INTEGER, "1"])("rejects invalid quantity %s", quantity => {
    expect(() => parseCheckoutInput({ cart: [{ ...line, quantity }], delivery })).toThrow();
  });
  it("bounds the cart, identifiers, personalization and address", () => {
    for (const cart of [[], Array(31).fill(line), [{ ...line, variantId: "bad" }], [{ ...line, text: "a".repeat(201) }], [{ ...line, text: "x\0" }]]) expect(() => parseCheckoutInput({ cart, delivery })).toThrow();
    expect(() => parseCheckoutInput({ cart: [line], delivery: { ...delivery, postal_code: "000001" } })).toThrow();
  });
  it("forbids development fee settings on a hosted launch", () => {
    expect(getCheckoutRules({ application: "local" }).kind).toBe("development-test");
    expect(() => getCheckoutRules({ application: "production" })).toThrow();
    const fixture = readEnvironment({});
    expect(checkoutAvailable(fixture)).toBe(false);
    expect(checkoutAvailable({ ...fixture, mode: "connected", payment: "test", purchasesEnabled: true })).toBe(true);
    expect(checkoutAvailable({ ...fixture, mode: "connected", payment: "test", purchasesEnabled: false })).toBe(false);
  });
  it("enables normal live customer checkout only with approved server-owned rules", () => {
    const environment = { ...readEnvironment({}), application: "production" as const, mode: "connected" as const, payment: "live" as const, purchasesEnabled: true };
    expect(checkoutAvailable(environment)).toBe(false);
    const rules = { revision: "synthetic-approved-v1", kind: "approved", shippingPaise: 10000, taxMode: "inclusive", taxBasisPoints: 1800, pinPrefixes: ["560"] };
    vi.stubEnv("CHECKOUT_CONFIG_JSON", JSON.stringify({ ...rules, paymentMode: "test", userId: "untrusted" }));
    expect(getCheckoutRules(environment)).toEqual({ ...rules, paymentMode: "live" });
    expect(checkoutAvailable(environment)).toBe(true);
    expect(checkoutAvailable({ ...environment, purchasesEnabled: false })).toBe(false);
  });
  it.each(["not json", "null", "[]", '{"revision":1}', JSON.stringify({ revision: "x", kind: "approved", shippingPaise: 0, taxMode: "none", taxBasisPoints: 0, pinPrefixes: [null] })])("rejects malformed hosted checkout rules without enabling purchases: %s", raw => {
    expect(() => getCheckoutRules({ application: "production", payment: "live" }, { CHECKOUT_CONFIG_JSON: raw })).toThrow("settings need review");
  });
});
describe("Razorpay payment evidence", () => {
  const local = { provider_order_id: "order_Test123", receipt: "f2_test", total_paise: 129900, currency: "INR" };
  const order = { id: "order_Test123", receipt: "f2_test", amount: 129900, amount_paid: 129900, amount_due: 0, currency: "INR", status: "paid" };
  const payment = { id: "pay_Test123", order_id: order.id, amount: 129900, currency: "INR", status: "captured", captured: true };
  it("verifies exact raw bytes and rejects modified or malformed signatures", () => {
    const bytes = Buffer.from('{ "event": "payment.captured" }\n');
    const signature = createHmac("sha256", "synthetic-secret").update(bytes).digest("hex");
    expect(verifyProviderSignature("synthetic-secret", bytes, signature)).toBe(true);
    expect(verifyProviderSignature("synthetic-secret", bytes.slice(0, -1), signature)).toBe(false);
    for (const invalid of [null, "", "g".repeat(64), signature.slice(1), signature + "00"]) expect(verifyProviderSignature("synthetic-secret", bytes, invalid)).toBe(false);
  });
  it("requires matching server order, receipt, integer amount and currency", () => {
    expect(matchingPaymentEvidence(local, payment, order)).toBe(true);
    for (const changed of [{ amount: 1 }, { amount: 129900.5 }, { order_id: "order_Other" }, { currency: "USD" }, { id: "bad" }]) expect(matchingPaymentEvidence(local, { ...payment, ...changed }, order)).toBe(false);
    for (const changed of [{ amount: 1 }, { receipt: "other" }, { currency: "USD" }, { id: "order_Other" }]) expect(matchingPaymentEvidence(local, payment, { ...order, ...changed })).toBe(false);
  });
  it("never treats authorization, an unpaid order or an incomplete capture as paid", () => {
    expect(capturedPayment(payment, order)).toBe(true);
    expect(capturedPayment({ ...payment, status: "authorized" }, order)).toBe(false);
    expect(capturedPayment({ ...payment, captured: false }, order)).toBe(false);
    for (const changed of [{ status: "attempted" }, { amount_paid: 1 }, { amount_due: 1 }]) expect(capturedPayment(payment, { ...order, ...changed })).toBe(false);
  });
});
