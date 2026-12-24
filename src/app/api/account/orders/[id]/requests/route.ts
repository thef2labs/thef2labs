import { checkoutUser, checkoutReply, checkoutFailure } from "@/lib/checkout-http";
import { ownedOrder, jsonValue } from "@/lib/checkout-service";
import { readJsonObject } from "@/lib/request-json";
import { operationsPolicies } from "@/lib/operations-config";
import { readEnvironment } from "@/lib/environment";
import { CheckoutError, isUuid } from "@/lib/checkout-rules";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await checkoutUser(request), id = (await context.params).id, body = await readJsonObject(request, 6500);
    if (!isUuid(id) || !isUuid(body.requestId) || !["cancellation", "return"].includes(String(body.kind)) || typeof body.reason !== "string" || body.reason.trim().length < 3 || body.reason.trim().length > 1000) throw new CheckoutError("Check your request type and reason.");
    await ownedOrder(user.id, id);
    const rules = operationsPolicies, env = readEnvironment();
    const windowHours = body.kind === "cancellation" ? rules.cancellationWindowHours : rules.returnWindowHours;
    if (!rules.revision || !["development-test", "approved"].includes(rules.kind) || rules.kind === "development-test" && !["local", "preview"].includes(env.application) || !Number.isSafeInteger(windowHours) || windowHours < 1 || windowHours > 9999) throw new CheckoutError("Request policies need review. Please contact us.", 503);
    const result = await createSupabaseAdminClient().rpc("create_customer_resolution", { customer_ref: user.id, request_id: body.requestId, order_ref: id, kind: String(body.kind), reason: body.reason.trim(), policy: jsonValue({ revision: rules.revision, kind: rules.kind, windowHours }) });
    if (result.error) throw new CheckoutError(result.error.code === "23505" ? "An open request already exists for this order." : result.error.code === "23514" ? "This order is outside the configured request window or needs staff review. Please contact us." : "Your request could not be recorded. Please retry.", result.error.code === "23505" ? 409 : 400);
    return checkoutReply({ ok: true });
  } catch (error) { return checkoutFailure(error); }
}
