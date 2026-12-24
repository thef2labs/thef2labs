import { createHash } from "node:crypto";
import { after } from "next/server";
import { readEnvironment } from "@/lib/environment";
import { readRequestBytes } from "@/lib/request-json";
import { validProviderId, verifyProviderSignature } from "@/lib/razorpay-rules";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { processPaymentJobs } from "@/lib/checkout-service";
import { checkoutReply } from "@/lib/checkout-http";
const object = (value: unknown): Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
export async function POST(request: Request) {
  try {
    const env = readEnvironment(), secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (env.mode !== "connected" || env.payment === "disabled" || !secret || secret.length < 16) return checkoutReply({ error: "Webhook service is unavailable." }, 503);
    const signature = request.headers.get("x-razorpay-signature");
    if (!signature) return checkoutReply({ error: "Invalid webhook." }, 400);
    const bytes = await readRequestBytes(request, 64000);
    if (!verifyProviderSignature(secret, bytes, signature)) return checkoutReply({ error: "Invalid webhook." }, 400);
    const event = object(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes))), kind = event.event;
    if (typeof kind !== "string" || !["payment.authorized", "payment.captured", "payment.failed", "order.paid"].includes(kind)) return checkoutReply({ received: true });
    const payload = object(event.payload), payment = object(object(payload.payment).entity), remoteOrder = object(object(payload.order).entity);
    const orderId = payment.order_id ?? remoteOrder.id;
    if (!validProviderId(orderId, "order")) return checkoutReply({ received: true });
    const hash = createHash("sha256").update(bytes).digest("hex"), eventId = request.headers.get("x-razorpay-event-id") ?? `body_${hash}`;
    if (!/^[A-Za-z0-9_:-]{1,150}$/.test(eventId)) return checkoutReply({ error: "Invalid webhook event reference." }, 400);
    // The SQL argument permits NULL; generated RPC types omit nullability.
    const result = await createSupabaseAdminClient().rpc("enqueue_checkout_webhook_for_mode", { event_ref: eventId, payload_hash: hash, event_kind: kind, provider_order_ref: orderId, provider_payment_ref: validProviderId(payment.id, "pay") ? payment.id : null!, active_payment_mode: env.payment });
    if (result.error) return checkoutReply({ error: "Webhook could not be recorded." }, 503);
    if (result.data === "conflict") return checkoutReply({ error: "Webhook reference conflict." }, 409);
    // The inbox is durable before acknowledgement. `after` only accelerates
    // processing; scheduled workers retry if this process stops.
    after(async () => { try { await processPaymentJobs(2); } catch { console.error("Payment inbox processing deferred to the worker."); } });
    return checkoutReply({ received: true });
  } catch { return checkoutReply({ error: "Webhook could not be accepted." }, 400); }
}
