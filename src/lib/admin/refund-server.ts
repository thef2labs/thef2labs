import "server-only";
import { createSupabaseAdminClient } from "../supabase/server";
import { razorpay, type ProviderRefund } from "../razorpay-server";
import { readEnvironment } from "../environment";
import { adminData } from "./operations-server";
import type { Database } from "../supabase/database.types";
type Refund = Database["public"]["Tables"]["refund_intents"]["Row"];
type Claim = Refund & { paymentId: string; currency: string; paymentMode: string };
async function applyRefund(intent: Refund, remote: ProviderRefund) {
  if (!Number.isSafeInteger(remote.amount)) throw new Error("Invalid refund evidence.");
  adminData(await createSupabaseAdminClient().rpc("record_verified_refund", { refund_ref: intent.id, provider_id: remote.id, payment_id: remote.payment_id, amount: remote.amount, currency: remote.currency, receipt: remote.receipt, status: remote.status }));
}
export async function dispatchRefund(id: string) {
  const environment = readEnvironment();
  if (environment.payment === "disabled") return;
  const client = createSupabaseAdminClient();
  const claimed = adminData<Claim | null>(await client.rpc("claim_refund_intent_for_mode", { refund_ref: id, active_payment_mode: environment.payment }));
  if (!claimed) return;
  try {
    if (claimed.paymentMode !== environment.payment) throw new Error("Refund payment mode does not match.");
    const result = await razorpay.createRefund(claimed.paymentId, claimed.amount_paise, claimed.receipt, claimed.id);
    // A create response alone is not completion evidence; fetch current state.
    await applyRefund(claimed, await razorpay.refund(result.id));
  } catch { await client.rpc("mark_refund_uncertain", { refund_ref: claimed.id }); }
}
export async function reconcileRefund(id: string) {
  const client = createSupabaseAdminClient();
  const intent = adminData<Refund | null>(await client.from("refund_intents").select("*").eq("id", id).maybeSingle());
  if (!intent || ["processed", "failed"].includes(intent.state)) return;
  const order = adminData<{ provider_payment_id: string | null; payment_mode: string } | null>(await client.from("orders").select("provider_payment_id,payment_mode").eq("id", intent.order_id).maybeSingle());
  if (!order || order.payment_mode !== readEnvironment().payment) return;
  if (intent.state === "requested") { await dispatchRefund(id); return; }
  if (intent.provider_refund_id) { await applyRefund(intent, await razorpay.refund(intent.provider_refund_id)); return; }
  if (!order?.provider_payment_id) return;
  const matches = (await razorpay.refunds(order.provider_payment_id)).filter(refund => refund.receipt === intent.receipt);
  if (matches.length === 1) await applyRefund(intent, matches[0]);
  // No unique match stays uncertain and keeps its refundable commitment.
}
export async function processRefundJobs() {
  const env = readEnvironment(); if (env.mode !== "connected" || env.payment === "disabled") return { processed: 0, retried: 0 };
  const intents = adminData<Refund[]>(await createSupabaseAdminClient().rpc("claim_refund_reconciliation_for_mode", { batch_size: 2, active_payment_mode: env.payment }));
  let processed = 0, retried = 0;
  await Promise.all(intents.map(async intent => { try { await reconcileRefund(intent.id); processed++; } catch { retried++; } }));
  return { processed, retried };
}
