import { checkoutUser, checkoutReply, checkoutFailure } from "@/lib/checkout-http";
import { refreshOrder, cancelCheckout, ownedOrder, orderStatus } from "@/lib/checkout-service";
import { CheckoutError, isUuid } from "@/lib/checkout-rules";
import { after } from "next/server";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  try {
    const user = await checkoutUser(request, false); const { id } = await context.params;
    if (!isUuid(id)) throw new CheckoutError("Order not found.", 404);
    if (new URL(request.url).searchParams.get("snapshot") === "1") {
      const order = await ownedOrder(user.id, id);
      // Return verified stored state promptly. Durable jobs/webhooks remain the
      // recovery guarantee; this read-only provider reconciliation is best effort.
      if (["pending", "authorized", "expired"].includes(order.payment_state)) after(async () => { try { await refreshOrder(user.id, id); } catch { console.error(JSON.stringify({ event: "checkout.background_status_deferred", orderId: id })); } });
      return checkoutReply({ order: orderStatus(order) });
    }
    // Explicit status checks and the pre-payment check still await fresh evidence.
    return checkoutReply({ order: await refreshOrder(user.id, id) });
  }
  catch (error) { return checkoutFailure(error); }
}
export async function DELETE(request: Request, context: Context) {
  try { const user = await checkoutUser(request); const { id } = await context.params; if (!isUuid(id)) throw new CheckoutError("Order not found.", 404); return checkoutReply({ order: await cancelCheckout(user.id, id) }); }
  catch (error) { return checkoutFailure(error); }
}
