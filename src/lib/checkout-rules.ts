import { checkoutConfig } from "./checkout-config";
import { validateAddress } from "./account-rules";
import type { Environment } from "./environment";
import { validShippingPolicy, type ShippingPolicy } from "./shipping";

export const isUuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
export type CheckoutItem = { productId: string; variantId: string; slug: string; name: string; variantName: string; sku: string; image: string; personalization: string; quantity: number; unitPaise: number; personalizationPaise: number; totalPaise: number };
export type CheckoutQuote = { token: string; items: CheckoutItem[]; subtotalPaise: number; shippingPaise: number; taxPaise: number; taxMode: "none" | "inclusive" | "exclusive"; totalPaise: number; currency: "INR"; delivery: ReturnType<typeof validateAddress>; rules: typeof checkoutConfig; resumeOrderId?: string; resumeState?: string; closedAttempt?: boolean; attemptId?: string };
export type CheckoutStatus = { id: string; reference: string; paymentMode: string; paymentState: string; providerState: string; providerOrderId: string | null; totalPaise: number; currency: string; expiresAt: string; keyId: string };
export class CheckoutError extends Error { constructor(message: string, public status = 400) { super(message); } }

export function getCheckoutRules(environment: Pick<Environment, "application"> & Partial<Pick<Environment, "payment">>, variables: Record<string, string | undefined> = process.env) {
  let c: typeof checkoutConfig;
  try { c = variables.CHECKOUT_CONFIG_JSON ? JSON.parse(variables.CHECKOUT_CONFIG_JSON) : checkoutConfig; }
  catch { throw new CheckoutError("Checkout settings need review.", 503); }
  if (!c || typeof c !== "object" || typeof c.revision !== "string" || !c.revision.trim() || c.revision.length > 80 || !["development-test", "approved"].includes(c.kind) || !validShippingPolicy(c) || !Number.isSafeInteger(c.taxBasisPoints) || c.taxBasisPoints < 0 || c.taxBasisPoints > 10000 || !["none", "inclusive", "exclusive"].includes(c.taxMode) || (c.taxMode === "none" && c.taxBasisPoints !== 0) || !Array.isArray(c.pinPrefixes) || !c.pinPrefixes.length || c.pinPrefixes.length > 100 || c.pinPrefixes.some(prefix => typeof prefix !== "string" || (prefix !== "all" && !/^[1-9][0-9]{0,5}$/.test(prefix)))) throw new CheckoutError("Checkout settings need review.", 503);
  if (c.kind === "development-test" && (environment.payment === "live" || !["local", "preview"].includes(environment.application))) throw new CheckoutError("Development checkout rules cannot be used here.", 503);
  // Only these server-owned fields enter the immutable quote; ignore extra JSON keys.
  return { revision: c.revision.trim(), kind: c.kind, shippingPaise: c.shippingPaise, ...(c.freeShippingThresholdPaise !== undefined ? { freeShippingThresholdPaise: c.freeShippingThresholdPaise } : {}), taxMode: c.taxMode, taxBasisPoints: c.taxBasisPoints, pinPrefixes: c.pinPrefixes, ...(environment.payment && environment.payment !== "disabled" ? { paymentMode: environment.payment } : {}) };
}
/** Only public fee fields cross into the storefront; never serialize hosting variables. */
export function publicShippingPolicy(variables: Record<string, string | undefined> = process.env): ShippingPolicy | null {
  try {
    const value = variables.CHECKOUT_CONFIG_JSON ? JSON.parse(variables.CHECKOUT_CONFIG_JSON) : checkoutConfig;
    if (!value || typeof value !== "object" || !validShippingPolicy(value)) return null;
    return { shippingPaise: value.shippingPaise, ...(value.freeShippingThresholdPaise !== undefined ? { freeShippingThresholdPaise: value.freeShippingThresholdPaise } : {}) };
  } catch { return null; }
}
export function checkoutAvailable(environment: Environment) {
  if (environment.mode !== "connected" || environment.payment === "disabled" || !environment.purchasesEnabled) return false;
  try { getCheckoutRules(environment); return true; } catch { return false; }
}
export function parseCheckoutInput(body: Record<string, unknown>) {
  if (!Array.isArray(body.cart) || !body.cart.length || body.cart.length > 30) throw new CheckoutError("Choose between 1 and 30 cart lines.");
  const cart = body.cart.map((value: unknown) => {
    if (!value || typeof value !== "object") throw new CheckoutError("Check the cart options.");
    const line = value as Record<string, unknown>;
    if (typeof line.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(line.slug) || line.slug.length > 160 || !isUuid(line.variantId) || typeof line.text !== "string" || line.text.includes("\0") || Array.from(line.text.trim()).length > 200 || typeof line.quantity !== "number" || !Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 99) throw new CheckoutError("Check the options, personalization and quantities (1–99).");
    return { slug: line.slug, variantId: line.variantId.toLowerCase(), text: line.text.trim(), quantity: line.quantity };
  }).sort((a, b) => a.variantId.localeCompare(b.variantId) || a.text.localeCompare(b.text));
  if (!body.delivery || typeof body.delivery !== "object" || Array.isArray(body.delivery)) throw new CheckoutError("Add your delivery address.");
  let delivery;
  try { delivery = validateAddress(body.delivery as Record<string, unknown>); } catch { throw new CheckoutError("Check the recipient, mobile number, street, city, state and Indian PIN code."); }
  return { cart, delivery };
}
