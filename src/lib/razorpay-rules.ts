import { createHmac, timingSafeEqual } from "node:crypto";

export type ProviderOrder = { id: string; amount: number; amount_paid: number; amount_due: number; currency: string; receipt: string; status: string };
export type ProviderPayment = { id: string; order_id: string; amount: number; currency: string; status: string; captured: boolean };
export function validProviderId(value: unknown, kind: "order" | "pay"): value is string { return typeof value === "string" && value.length <= 90 && new RegExp(`^${kind}_[A-Za-z0-9]+$`).test(value); }
export function verifyProviderSignature(secret: string, content: string | Uint8Array, signature: unknown) {
  if (typeof signature !== "string" || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(content).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
export function matchingPaymentEvidence(local: { provider_order_id: string | null; total_paise: number; currency: string; receipt: string }, payment: ProviderPayment, order: ProviderOrder) {
  return validProviderId(payment.id, "pay") && validProviderId(order.id, "order") && order.id === local.provider_order_id && payment.order_id === order.id && order.receipt === local.receipt &&
    Number.isSafeInteger(payment.amount) && Number.isSafeInteger(order.amount) && payment.amount === local.total_paise && order.amount === local.total_paise && payment.currency === local.currency && order.currency === local.currency;
}
export function capturedPayment(payment: ProviderPayment, order: ProviderOrder) {
  return payment.status === "captured" && payment.captured === true && order.status === "paid" && order.amount_paid === order.amount && order.amount_due === 0;
}
