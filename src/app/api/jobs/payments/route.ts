import { timingSafeEqual } from "node:crypto";
import { checkoutReply } from "@/lib/checkout-http";
import { processPaymentJobs } from "@/lib/checkout-service";
import { processRefundJobs } from "@/lib/admin/refund-server";
async function run(request: Request) {
  const expected = process.env.CRON_SECRET, supplied = request.headers.get("authorization");
  if (!expected || !supplied || Buffer.byteLength(supplied) !== Buffer.byteLength(`Bearer ${expected}`) || !timingSafeEqual(Buffer.from(supplied), Buffer.from(`Bearer ${expected}`))) return checkoutReply({ error: "Request denied." }, 403);
  try { const [payments, refunds] = await Promise.all([processPaymentJobs(3), processRefundJobs()]); return checkoutReply({ expired: payments.expired, processed: payments.processed + refunds.processed, retried: payments.retried + refunds.retried }); } catch { return checkoutReply({ error: "Payment maintenance is temporarily unavailable." }, 503); }
}
export const POST = run;
export const GET = run;
