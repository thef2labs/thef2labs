import { cookies } from "next/headers";
import { checkoutUser, checkoutReply, checkoutFailure } from "@/lib/checkout-http";
export async function POST(request: Request) {
  try { await checkoutUser(request); (await cookies()).delete("f2_checkout_attempt"); return checkoutReply({ ok: true }); }
  catch (error) { return checkoutFailure(error); }
}
