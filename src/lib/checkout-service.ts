import "server-only";
import { createHash } from "node:crypto";
import { createSupabaseAdminClient } from "./supabase/server";
import type { Database, Json } from "./supabase/database.types";
import { readEnvironment } from "./environment";
import { CheckoutError, checkoutAvailable, getCheckoutRules, parseCheckoutInput, type CheckoutQuote, type CheckoutStatus } from "./checkout-rules";
import { capturedPayment, matchingPaymentEvidence, validProviderId, verifyProviderSignature, type ProviderOrder, type ProviderPayment } from "./razorpay-rules";
import { razorpay } from "./razorpay-server";
import { paymentFailure } from "./payment-diagnostics";

type Order = Database["public"]["Tables"]["orders"]["Row"];
type Inbox = Database["public"]["Tables"]["payment_webhook_inbox"]["Row"];
export const jsonValue = (value: unknown): Json => JSON.parse(JSON.stringify(value)) as Json;
const nil = "00000000-0000-0000-0000-000000000000";
const allowedErrors = new Set(["Stock changed; review your cart", "Prices or checkout rules changed; review the updated total", "Review your pending checkouts before starting another", "Delivery is unavailable for this PIN code", "A product option is no longer available", "Check personalization length", "Use at most 99 units per configuration", "Order total is outside checkout limits"]);
function databaseError(error: { message: string; code?: string } | null) {
  if (error) throw new CheckoutError(allowedErrors.has(error.message) ? error.message : "Checkout could not be completed. Please retry.", error.code === "40001" ? 409 : error.code === "23514" ? 400 : 503);
}
export function requireNewCheckout() {
  const environment = readEnvironment();
  if (!checkoutAvailable(environment)) throw new CheckoutError("Online checkout is not available right now. Your cart is still here.", 503);
  return getCheckoutRules(environment);
}
function requireOrderMode(order: Pick<Order, "payment_mode">) {
  const environment = readEnvironment();
  if (environment.payment === "disabled" || order.payment_mode !== environment.payment) throw new CheckoutError("This payment belongs to a different payment mode. Check its status with the store.", 409);
}
export async function ownedOrder(userId: string, id: string) {
  const result = await createSupabaseAdminClient().from("orders").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  databaseError(result.error);
  if (!result.data) throw new CheckoutError("Order not found.", 404);
  return result.data;
}
export function orderStatus(order: Order): CheckoutStatus {
  return { id: order.id, reference: order.reference, paymentMode: order.payment_mode, paymentState: order.payment_state, providerState: order.provider_state, providerOrderId: order.provider_order_id, totalPaise: order.total_paise, currency: order.currency, expiresAt: order.expires_at, keyId: order.payment_mode === readEnvironment().payment ? process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "" : "" };
}
export async function quoteCheckout(userId: string, attemptId: string | null, body: Record<string, unknown>) {
  const settings = requireNewCheckout(); const input = parseCheckoutInput(body);
  const result = await createSupabaseAdminClient().rpc("checkout_quote", { customer_id: userId, request_id: attemptId ?? nil, cart: jsonValue(input.cart), delivery: jsonValue(input.delivery), settings: jsonValue(settings) });
  databaseError(result.error);
  return result.data as unknown as CheckoutQuote;
}
async function attachProvider(order: Order, remote: ProviderOrder) {
  requireOrderMode(order);
  if (!validProviderId(remote.id, "order") || remote.amount !== order.total_paise || remote.currency !== order.currency || remote.receipt !== order.receipt) throw new CheckoutError("The payment order could not be matched. Please retry.", 503);
  const result = await createSupabaseAdminClient().rpc("attach_checkout_provider_order", { order_ref: order.id, provider_id: remote.id, provider_amount: remote.amount, provider_currency: remote.currency, provider_receipt: remote.receipt });
  databaseError(result.error);
  return { ...order, provider_order_id: remote.id, provider_state: "ready" };
}
export async function startCheckout(userId: string, attemptId: string, quoteToken: string, body: Record<string, unknown>) {
  const settings = requireNewCheckout(); const input = parseCheckoutInput(body); const client = createSupabaseAdminClient();
  const reserved = await client.rpc("checkout_reserve", { customer_id: userId, request_id: attemptId, cart: jsonValue(input.cart), delivery: jsonValue(input.delivery), settings: jsonValue(settings), expected_quote: quoteToken });
  databaseError(reserved.error);
  let order = await ownedOrder(userId, reserved.data!);
  requireOrderMode(order);
  if (order.payment_state === "expired" || order.payment_state === "failed") throw new CheckoutError("This checkout expired. Start again to review current stock and prices.", 409);
  if (order.payment_state === "paid" || order.payment_state === "payment_received_review" || order.provider_order_id) return orderStatus(order);
  const claim = await client.rpc("claim_checkout_provider_order", { order_ref: order.id }); databaseError(claim.error);
  if (claim.data) {
    try { order = await attachProvider(order, await razorpay.createOrder(order.total_paise, order.receipt, order.id)); }
    catch (error) {
      // A timeout can occur after provider creation. Never automatically POST
      // again: the durable receipt is reconciled using the provider's read API.
      await client.rpc("mark_checkout_provider_uncertain", { order_ref: order.id });
      console.error(JSON.stringify({ event: "checkout.provider_setup_uncertain", orderId: order.id, paymentMode: order.payment_mode, ...paymentFailure(error) }));
      order = await ownedOrder(userId, order.id);
    }
  } else order = await ownedOrder(userId, order.id);
  return orderStatus(order);
}
async function applyEvidence(order: Order, remote: ProviderOrder, payment: ProviderPayment, source: string) {
  requireOrderMode(order);
  if (!matchingPaymentEvidence(order, payment, remote)) throw new CheckoutError("Payment details could not be matched to this order.", 409);
  const event = createHash("sha256").update(`${source}|${payment.id}|${payment.status}|${remote.status}|${remote.amount_paid}`).digest("hex");
  const result = await createSupabaseAdminClient().rpc("record_verified_checkout_payment", { order_ref: order.id, payment_id: payment.id, provider_order_ref: remote.id, amount_paise: payment.amount, payment_currency: payment.currency, provider_status: payment.status, is_captured: payment.captured === true, order_is_paid: capturedPayment(payment, remote), event_ref: `event:${event}` });
  databaseError(result.error);
}
export async function verifyCheckout(userId: string, orderId: string, body: Record<string, unknown>) {
  const order = await ownedOrder(userId, orderId);
  requireOrderMode(order);
  if (!order.provider_order_id || body.razorpay_order_id !== order.provider_order_id || !validProviderId(body.razorpay_payment_id, "pay") || !verifyProviderSignature(process.env.RAZORPAY_KEY_SECRET!, `${order.provider_order_id}|${body.razorpay_payment_id}`, body.razorpay_signature)) throw new CheckoutError("Payment verification failed. Your order has not been marked paid.", 400);
  const [remote, payment] = await Promise.all([razorpay.order(order.provider_order_id), razorpay.payment(body.razorpay_payment_id)]);
  await applyEvidence(order, remote, payment, "callback");
  return orderStatus(await ownedOrder(userId, order.id));
}
export async function reconcileOrder(order: Order) {
  requireOrderMode(order);
  if (!order.provider_order_id) {
    const found = await razorpay.findOrder(order.receipt);
    if (!found) return;
    order = await attachProvider(order, found);
  }
  const [remote, payments] = await Promise.all([razorpay.order(order.provider_order_id!), razorpay.payments(order.provider_order_id!)]);
  // Inspect captured evidence first. A reordered failure cannot undo it.
  const captured = payments.filter(payment => payment.status === "captured").slice(0, 2);
  const sorted = captured.length ? captured : [...payments].sort((a, b) => Number(b.status === "authorized") - Number(a.status === "authorized")).slice(0, 1);
  for (const payment of sorted) await applyEvidence(order, remote, payment, "reconcile");
}
export async function refreshOrder(userId: string, id: string) {
  let order = await ownedOrder(userId, id);
  if (readEnvironment().payment !== order.payment_mode) return orderStatus(order);
  const client = createSupabaseAdminClient();
  const claim = await client.rpc("claim_checkout_status", { order_ref: id }); databaseError(claim.error);
  if (claim.data) { try { await reconcileOrder(order); } catch (error) { console.error(JSON.stringify({ event: "checkout.provider_reconciliation_failed", orderId: order.id, paymentMode: order.payment_mode, ...paymentFailure(error) })); } }
  order = await ownedOrder(userId, id);
  return orderStatus(order);
}
export async function cancelCheckout(userId: string, id: string) {
  await refreshOrder(userId, id);
  const result = await createSupabaseAdminClient().rpc("cancel_checkout", { customer_id: userId, order_ref: id }); databaseError(result.error);
  return orderStatus(await ownedOrder(userId, id));
}
async function processWebhook(event: Inbox) {
  if (event.payment_mode !== readEnvironment().payment) throw new CheckoutError("Webhook payment mode does not match.", 409);
  const client = createSupabaseAdminClient();
  let found = await client.from("orders").select("*").eq("provider_order_id", event.provider_order_id).eq("payment_mode", event.payment_mode).maybeSingle(); databaseError(found.error);
  if (!found.data) {
    const remote = await razorpay.order(event.provider_order_id);
    const receipt = await client.from("orders").select("*").eq("receipt", remote.receipt).eq("payment_mode", event.payment_mode).maybeSingle(); databaseError(receipt.error);
    if (!receipt.data) return "ignored";
    await attachProvider(receipt.data, remote);
    found = await client.from("orders").select("*").eq("id", receipt.data.id).single(); databaseError(found.error);
  }
  if (!found.data) return "ignored";
  await reconcileOrder(found.data);
  return "processed";
}
export async function processPaymentJobs(batchSize = 5) {
  const environment = readEnvironment();
  if (environment.mode !== "connected" || environment.payment === "disabled") return { expired: 0, processed: 0, retried: 0 };
  const client = createSupabaseAdminClient();
  const expired = await client.rpc("expire_checkout_reservations"); databaseError(expired.error);
  const events = await client.rpc("claim_checkout_webhooks_for_mode", { batch_size: batchSize, active_payment_mode: environment.payment }); databaseError(events.error);
  let processed = 0, retried = 0;
  for (const event of (events.data as unknown as Inbox[])) {
    try { const outcome = await processWebhook(event); const result = await client.rpc("finish_checkout_webhook", { event_ref: event.event_id, outcome }); databaseError(result.error); processed++; }
    catch { await client.rpc("finish_checkout_webhook", { event_ref: event.event_id, outcome: "retry" }); retried++; }
  }
  const orders = await client.rpc("claim_checkout_reconciliation_for_mode", { batch_size: batchSize, active_payment_mode: environment.payment }); databaseError(orders.error);
  for (const order of orders.data as unknown as Order[]) { try { await reconcileOrder(order); processed++; } catch { retried++; } }
  return { expired: expired.data ?? 0, processed, retried };
}
