import { checkoutUser, checkoutReply, checkoutFailure } from "@/lib/checkout-http";
import { verifyCheckout } from "@/lib/checkout-service";
import { CheckoutError, isUuid } from "@/lib/checkout-rules";
import { readJsonObject } from "@/lib/request-json";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try { const user = await checkoutUser(request); const { id } = await params; if (!isUuid(id)) throw new CheckoutError("Order not found.", 404); return checkoutReply({ order: await verifyCheckout(user.id, id, await readJsonObject(request, 2048)) }); }
  catch (error) { return checkoutFailure(error); }
}
