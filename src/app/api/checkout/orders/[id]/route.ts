import { checkoutUser, checkoutReply, checkoutFailure } from "@/lib/checkout-http";
import { refreshOrder, cancelCheckout } from "@/lib/checkout-service";
import { CheckoutError, isUuid } from "@/lib/checkout-rules";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  try { const user = await checkoutUser(request, false); const { id } = await context.params; if (!isUuid(id)) throw new CheckoutError("Order not found.", 404); return checkoutReply({ order: await refreshOrder(user.id, id) }); }
  catch (error) { return checkoutFailure(error); }
}
export async function DELETE(request: Request, context: Context) {
  try { const user = await checkoutUser(request); const { id } = await context.params; if (!isUuid(id)) throw new CheckoutError("Order not found.", 404); return checkoutReply({ order: await cancelCheckout(user.id, id) }); }
  catch (error) { return checkoutFailure(error); }
}
