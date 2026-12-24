import { randomUUID } from "node:crypto";
import { checkoutUser, checkoutAttempt, saveCheckoutAttempt, checkoutReply, checkoutFailure } from "@/lib/checkout-http";
import { quoteCheckout } from "@/lib/checkout-service";
import { readJsonObject } from "@/lib/request-json";
export async function POST(request: Request) {
  try {
    const [user, previous] = await Promise.all([checkoutUser(request), checkoutAttempt()]);
    const quote = await quoteCheckout(user.id, previous?.id ?? null, await readJsonObject(request, 18000));
    const id = previous && previous.token === quote.token && !quote.closedAttempt ? previous.id : randomUUID();
    await saveCheckoutAttempt(id, quote.token);
    return checkoutReply({ quote: { ...quote, attemptId: id } });
  } catch (error) { return checkoutFailure(error); }
}
