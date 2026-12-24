import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { CheckoutForm } from "./checkout-form";
import { checkoutConfig } from "@/lib/checkout-config";
import type { CheckoutQuote, CheckoutStatus } from "@/lib/checkout-rules";
const cart = vi.hoisted(() => ({ ready: true }));
vi.mock("./store-provider", () => ({ useCart: () => ({ lines: [], subtotal: 0, ready: cart.ready, consume: vi.fn() }) }));
vi.mock("@/lib/use-hydrated", () => ({ useHydrated: () => true }));
const quote: CheckoutQuote = { token: "0".repeat(64), items: [], subtotalPaise: 10000, shippingPaise: 0, taxPaise: 0, taxMode: "none", totalPaise: 10000, currency: "INR", delivery: { label: "Test", recipient_name: "Test customer", phone: "9000000000", address_line_1: "Test street", address_line_2: "", city: "Test", region: "Test", postal_code: "560001", country_code: "IN" }, rules: checkoutConfig };
const order: CheckoutStatus = { id: "test", reference: "F2-TEST", paymentMode: "test", paymentState: "pending", providerState: "ready", providerOrderId: "order_Test", totalPaise: 10000, currency: "INR", expiresAt: "2030-01-01T00:00:00Z", keyId: "rzp_test_synthetic" };
it("waits for the browser cart before displaying estimated shipping or totals", () => {
  cart.ready = false;
  try {
    const html = renderToStaticMarkup(createElement(CheckoutForm, { email: "test@f2labs.invalid", paymentMode: "test", profile: null, addresses: [], shippingPolicy: checkoutConfig }));
    expect(html).toContain("Loading your selection");
    expect(html).not.toContain("Shipping estimate");
    expect(html).not.toContain("Calculating total");
  } finally { cart.ready = true; }
});
it.each(["authorized", "paid", "payment_received_review", "expired"])("does not offer another payment for a %s checkout", state => {
  const html = renderToStaticMarkup(createElement(CheckoutForm, { email: "test@f2labs.invalid", paymentMode: "test", profile: null, addresses: [], resume: { order: { ...order, paymentState: state }, quote } }));
  expect(html).not.toMatch(/>Pay .* in Test Mode/);
  expect(html).toContain(state === "authorized" ? "Check payment status" : "View your order");
  if (["authorized", "payment_received_review"].includes(state)) expect(html).toContain("Please do not pay again");
});
it("keeps a pending provider order resumable", () => {
  const html = renderToStaticMarkup(createElement(CheckoutForm, { email: "test@f2labs.invalid", paymentMode: "test", profile: null, addresses: [], resume: { order, quote } }));
  expect(html).toContain("in Test Mode");
  expect(html).toContain("Cancel this checkout and start again");
});
it("offers read-only recovery instead of a permanently disabled payment button for uncertain setup", () => {
  const html = renderToStaticMarkup(createElement(CheckoutForm, { email: "test@f2labs.invalid", paymentMode: "test", profile: null, addresses: [], resume: { order: { ...order, providerState: "uncertain", providerOrderId: null }, quote } }));
  expect(html).toContain("Payment setup is not confirmed yet");
  expect(html).toContain("Check checkout status");
  expect(html).toContain("View saved checkout");
  expect(html).not.toMatch(/>Pay .* in Test Mode/);
  expect(html).not.toContain("Confirming checkout");
});

it("labels real checkout without a Test Mode disclaimer", () => {
  const html = renderToStaticMarkup(createElement(CheckoutForm, { email: "buyer@f2labs.invalid", paymentMode: "live", profile: null, addresses: [], resume: { order: { ...order, paymentMode: "live", keyId: "rzp_live_synthetic" }, quote: { ...quote, rules: { ...checkoutConfig, kind: "approved" } } } }));
  expect(html).toContain("Pay securely with Razorpay.");
  expect(html).not.toContain("No real money");
  expect(html).not.toContain("in Test Mode");
});

it.each([[49899, 9900, "99.00"], [49900, 0, "Free"]] as const)("shows the saved server shipping fee at subtotal %i", (subtotal, shipping, label) => {
  const total = subtotal + shipping;
  const html = renderToStaticMarkup(createElement(CheckoutForm, { email: "buyer@f2labs.invalid", paymentMode: "live", profile: null, addresses: [], resume: { order: { ...order, paymentMode: "live", totalPaise: total }, quote: { ...quote, subtotalPaise: subtotal, shippingPaise: shipping, totalPaise: total, rules: { ...checkoutConfig, kind: "approved" } } } }));
  expect(html).toMatch(new RegExp(`<dt>Shipping</dt><dd>[^<]*${label.replace(".", "\\.")}</dd>`));
  expect(html).toContain("499 or more");
});
