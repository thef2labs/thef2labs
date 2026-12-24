import "server-only";
import { readEnvironment } from "./environment";
import { validProviderId, type ProviderOrder, type ProviderPayment } from "./razorpay-rules";
import { PaymentProviderError } from "./payment-diagnostics";

async function request<T>(path: string, data?: object, extraHeaders: Record<string, string> = {}, readBody = true): Promise<T> {
  const env = readEnvironment();
  const id = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (env.mode !== "connected" || env.payment === "disabled" || !id?.startsWith(`rzp_${env.payment}_`) || !secret) throw new Error("Payment service is unavailable.");
  let response: Response;
  try { response = await fetch(`https://api.razorpay.com/v1/${path}`, { method: data ? "POST" : "GET", headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/json", Accept: "application/json", ...extraHeaders }, ...(data ? { body: JSON.stringify(data) } : {}), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000) }); }
  catch { throw new PaymentProviderError(null, "connection"); }
  if (!response.ok) { await response.body?.cancel(); throw new PaymentProviderError(response.status, [401, 403].includes(response.status) ? "authentication" : response.status === 429 ? "rate_limited" : response.status >= 500 ? "unavailable" : "rejected"); }
  if (!readBody) { await response.body?.cancel(); return undefined as T; }
  return response.json() as Promise<T>;
}
export const razorpay = {
  checkConnection() { return request<void>("orders?count=1", undefined, {}, false); },
  createOrder(amount: number, receipt: string, orderId: string) { return request<ProviderOrder>("orders", { amount, currency: "INR", receipt, partial_payment: false, notes: { f2_order_id: orderId, integration: "f2-checkout", payment_mode: readEnvironment().payment } }); },
  order(id: string) { if (!validProviderId(id, "order")) throw new Error("Invalid provider order."); return request<ProviderOrder>(`orders/${id}`); },
  payment(id: string) { if (!validProviderId(id, "pay")) throw new Error("Invalid provider payment."); return request<ProviderPayment>(`payments/${id}`); },
  async findOrder(receipt: string) { const result = await request<{ items: ProviderOrder[] }>(`orders?receipt=${encodeURIComponent(receipt)}&count=100`); const matches = result.items.filter(order => order.receipt === receipt); if (matches.length > 1) throw new Error("Provider receipt needs manual review."); return matches[0] ?? null; },
  async payments(id: string) { if (!validProviderId(id, "order")) throw new Error("Invalid provider order."); return (await request<{ items: ProviderPayment[] }>(`orders/${id}/payments`)).items; },
  createRefund(paymentId: string, amount: number, receipt: string, intentId: string) { if (!validProviderId(paymentId, "pay") || !/^[0-9a-f-]{36}$/.test(intentId)) throw new Error("Invalid refund intent."); return request<ProviderRefund>(`payments/${paymentId}/refund`, { amount, speed: "normal", receipt, notes: { f2_refund_intent: intentId } }, { "X-Refund-Idempotency": intentId }); },
  refund(id: string) { if (!/^rfnd_[A-Za-z0-9]{1,80}$/.test(id)) throw new Error("Invalid refund reference."); return request<ProviderRefund>(`refunds/${id}`); },
  async refunds(paymentId: string) { if (!validProviderId(paymentId, "pay")) throw new Error("Invalid provider payment."); return (await request<{ items: ProviderRefund[] }>(`payments/${paymentId}/refunds?count=100`)).items; },
};
export type ProviderRefund = { id: string; payment_id: string; amount: number; currency: string; receipt: string; status: string };
