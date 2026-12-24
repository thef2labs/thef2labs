import { formatInr } from "./money";

export type ShippingPolicy = { shippingPaise: number; freeShippingThresholdPaise?: number | null };
export const defaultShippingPolicy: ShippingPolicy = { shippingPaise: 9900, freeShippingThresholdPaise: 49900 };

export function validShippingPolicy(value: ShippingPolicy) {
  return Number.isSafeInteger(value.shippingPaise) && value.shippingPaise >= 0 && value.shippingPaise <= 100000000 &&
    (value.freeShippingThresholdPaise == null || Number.isSafeInteger(value.freeShippingThresholdPaise) && value.freeShippingThresholdPaise > 0 && value.freeShippingThresholdPaise <= 100000000);
}
export function shippingForSubtotal(subtotalPaise: number, policy: ShippingPolicy) {
  if (!Number.isSafeInteger(subtotalPaise) || subtotalPaise < 0 || !validShippingPolicy(policy)) throw new RangeError("Invalid shipping calculation.");
  return subtotalPaise === 0 || policy.freeShippingThresholdPaise != null && subtotalPaise >= policy.freeShippingThresholdPaise ? 0 : policy.shippingPaise;
}
export const shippingMoney = (paise: number) => formatInr(paise).replace(/\.00$/, "");
export function shippingPolicyText(policy: ShippingPolicy) {
  if (!policy.shippingPaise) return "Free shipping on all orders.";
  if (policy.freeShippingThresholdPaise == null) return `${shippingMoney(policy.shippingPaise)} shipping per order.`;
  return `${shippingMoney(policy.shippingPaise)} shipping below ${shippingMoney(policy.freeShippingThresholdPaise)}. Free shipping on orders of ${shippingMoney(policy.freeShippingThresholdPaise)} or more.`;
}
export function shippingProgress(subtotalPaise: number, policy: ShippingPolicy) {
  if (!subtotalPaise) return shippingPolicyText(policy);
  if (!shippingForSubtotal(subtotalPaise, policy)) return "Your order qualifies for free shipping.";
  return policy.freeShippingThresholdPaise == null ? shippingPolicyText(policy) : `Add ${shippingMoney(policy.freeShippingThresholdPaise - subtotalPaise)} more for free shipping.`;
}
