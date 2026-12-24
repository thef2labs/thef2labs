import { requireStaff, adminReply, adminFailure } from "@/lib/admin/operations-server";
import { readEnvironment } from "@/lib/environment";
import { razorpay } from "@/lib/razorpay-server";
import { paymentFailure } from "@/lib/payment-diagnostics";

/** Owner + MFA only. GET checks authentication; it creates no financial record. */
export async function GET() {
  try {
    await requireStaff(undefined, ["owner"]);
    const mode = readEnvironment().payment;
    if (mode === "disabled") return adminReply({ ok: false, mode, message: "Payments are disabled in this deployment." }, 409);
    try {
      await razorpay.checkConnection();
      return adminReply({ ok: true, mode, message: "Razorpay accepted the deployed credentials. No order or payment was created." });
    } catch (error) {
      const failure = paymentFailure(error);
      const message = failure.category === "authentication" ? "Razorpay rejected authentication or account access. Check the matching Key ID, Key Secret, mode and account access settings." : failure.category === "connection" ? "The server could not reach Razorpay. Check the deployment logs and try this read-only check again." : "Razorpay connection check failed. Check the deployment logs using the diagnostic category.";
      console.error(JSON.stringify({ event: "checkout.provider_health_failed", paymentMode: mode, ...failure }));
      return adminReply({ ok: false, mode, ...failure, message }, 503);
    }
  } catch (error) { return adminFailure(error); }
}
