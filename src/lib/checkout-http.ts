import "server-only";
import { cookies } from "next/headers";
import { createSessionClient } from "./supabase/session";
import { privateHeaders, sameOrigin } from "./auth-rules";
import { readEnvironment } from "./environment";
import { CheckoutError, isUuid } from "./checkout-rules";
import { RequestBodyError } from "./request-json";

export const checkoutReply = (body: object, status = 200) => Response.json(body, { status, headers: privateHeaders });
export function checkoutFailure(error: unknown) { return checkoutReply({ error: error instanceof CheckoutError || error instanceof RequestBodyError ? error.message : "Checkout is temporarily unavailable. Your details are still here." }, error instanceof CheckoutError || error instanceof RequestBodyError ? error.status : 503); }
export async function checkoutUser(request: Request, mutation = true) {
  if (mutation && !sameOrigin(request)) throw new CheckoutError("Request denied.", 403);
  if (readEnvironment().mode !== "connected") throw new CheckoutError("Connected checkout is unavailable in the fixture preview.", 409);
  const client = await createSessionClient(); const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new CheckoutError("Sign in again to continue checkout.", 401);
  return data.user;
}
export async function checkoutAttempt() {
  const value = (await cookies()).get("f2_checkout_attempt")?.value.split(".");
  return value?.length === 2 && isUuid(value[0]) && /^[0-9a-f]{64}$/.test(value[1]) ? { id: value[0], token: value[1] } : null;
}
export async function saveCheckoutAttempt(id: string, token: string) { (await cookies()).set("f2_checkout_attempt", `${id}.${token}`, { httpOnly: true, sameSite: "lax", secure: readEnvironment().origin.startsWith("https:"), path: "/", maxAge: 86400 }); }
