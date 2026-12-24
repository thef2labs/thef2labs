import "server-only";
import { staffSession } from "../supabase/session";
import { readEnvironment } from "../environment";
import { privateHeaders, sameOrigin } from "../auth-rules";
import { OperationError } from "./operations-rules";
import { RequestBodyError } from "../request-json";
import type { Role } from "./types";
export const adminReply = (data: object, status = 200) => Response.json(data, { status, headers: privateHeaders });
export async function requireStaff(request?: Request, roles: Role[] = ["owner", "manager", "support"]) {
  if (request && !sameOrigin(request)) throw new OperationError("Request denied.", 403);
  if (readEnvironment().mode !== "connected") throw new OperationError("Connected operations are unavailable in fixture mode.", 409);
  const session = await staffSession();
  if (!session.user) throw new OperationError("Sign in again to continue.", 401);
  if (!session.eligible || !session.mfa || !session.staff || !roles.includes(session.staff.role)) throw new OperationError("An active staff membership with the required permission and MFA is needed.", 403);
  return { ...session, staff: session.staff, user: session.user };
}
const safeDatabaseMessages = new Set(["Enter a valid email and staff role", "Email matches more than one account", "This person already has staff access", "You cannot change your own staff access", "The final active Owner cannot be removed", "Verify your authenticator again before this action", "This adjustment would consume reserved stock or exceed limits", "Check the stock adjustment and reason", "An inspected, approved restock disposition is required", "Use a return disposition for linked restocks", "That product slug is already in use", "That SKU belongs to another option", "Each option needs a unique ID and SKU", "Check product fields, prices and options", "Check compare-at price and personalization rules", "Check SKU, option name, color and price", "Published product URLs cannot be changed", "Selected media must be uploaded and approved", "Publication needs an active collection, description, summary, approved image and active option", "Complete and review all required product specifications", "Dimensions must include measurements and units", "Save and review this product before publication", "Save the product draft before uploading", "Image upload is incomplete", "Payment, cancellation or refund review blocks fulfillment", "Invalid fulfillment transition", "Enter a carrier, tracking reference and safe HTTPS tracking URL", "Only an unshipped order can be cancelled with a reason", "Invalid request transition or missing decision reason", "This order has already shipped", "Record an inspected disposition and review personalized items before restocking", "A captured test payment, confirmation, amount and refund reason are required", "A captured payment, confirmation, amount and refund reason are required", "Refund exceeds the uncommitted captured balance", "This request is outside the configured eligibility window", "This order needs a staff review"]);
export function adminData<T>(result: { data: unknown; error: { message: string; code?: string } | null }): T {
  if (result.error) {
    const e = result.error;
    const message = safeDatabaseMessages.has(e.message) ? e.message : e.code === "40001" ? "This record changed. Reload the current version before saving." : e.code === "23505" ? "That slug, SKU or request already exists. Reload to check the saved record." : e.code === "42501" ? "This action requires the appropriate staff permission and verified authenticator." : e.code === "P0002" ? "Record not found." : "The change could not be completed. Check the fields and retry.";
    throw new OperationError(message, e.code === "40001" || e.code === "23505" ? 409 : e.code === "42501" ? 403 : e.code === "P0002" ? 404 : e.code === "23514" || e.code === "22P02" ? 400 : 503);
  }
  return result.data as T;
}
export function adminFailure(error: unknown) { return adminReply({ error: error instanceof OperationError || error instanceof RequestBodyError ? error.message : "Operations are temporarily unavailable. Please retry." }, error instanceof OperationError || error instanceof RequestBodyError ? error.status : 503); }
