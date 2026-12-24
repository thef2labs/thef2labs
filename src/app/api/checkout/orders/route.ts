import { checkoutUser, checkoutAttempt, checkoutReply, checkoutFailure } from "@/lib/checkout-http";
import { startCheckout } from "@/lib/checkout-service";
import { CheckoutError } from "@/lib/checkout-rules";
import { readJsonObject } from "@/lib/request-json";
export async function POST(request: Request) {
  try {
    const user = await checkoutUser(request); const attempt = await checkoutAttempt(); const body = await readJsonObject(request, 18000);
    if (!attempt || attempt.id !== body.attemptId || attempt.token !== body.quoteToken) throw new CheckoutError("Review the current total before starting payment.", 409);
    const order = await startCheckout(user.id, attempt.id, attempt.token, body);
    return checkoutReply({ order }, order.providerOrderId || ["paid", "payment_received_review"].includes(order.paymentState) ? 200 : 202);
  } catch (error) { return checkoutFailure(error); }
}
