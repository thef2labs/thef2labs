import { sameOrigin, privateHeaders } from "@/lib/auth-rules";
import { readEnvironment } from "@/lib/environment";
import { readJsonObject, RequestBodyError } from "@/lib/request-json";
import { adminData, adminFailure, requireStaff } from "@/lib/admin/operations-server";
import { integer, object, parseDraft, safeTrackingUrl, text, uuid, OperationError } from "@/lib/admin/operations-rules";
import { dispatchRefund, reconcileRefund } from "@/lib/admin/refund-server";
import { jsonValue } from "@/lib/checkout-service";
import { revalidatePath, revalidateTag } from "next/cache";

export async function POST(request: Request) {
  const reply = (body: object, status: number) => Response.json(body, { status, headers: privateHeaders });
  if (!sameOrigin(request)) return reply({ error: "Request denied." }, 403);
  if (readEnvironment().mode !== "connected") return reply({ error: "Connected staff operations are unavailable in preview mode." }, 409);
  try {
    const { client, staff } = await requireStaff(request);
    const body = await readJsonObject(request, 65536);
    if (typeof body.kind === "string" && body.kind.includes(".")) {
      const kind = body.kind, id = uuid(body.id), requestId = uuid(body.requestId);
      if (["catalog.save", "catalog.publish", "catalog.archive", "catalog.asset.approve", "collection.save", "inventory.adjust", "inventory.threshold", "refund.reconcile"].includes(kind) && staff.role === "support") throw new OperationError("Catalog or management permission is required.", 403);
      let data: unknown;
      if (kind === "catalog.save") data = adminData(await client.rpc("admin_save_product", { request_id: requestId, product_ref: id, expected_version: integer(body.version, 0, Number.MAX_SAFE_INTEGER), draft: jsonValue(parseDraft(body.draft)) }));
      else if (kind === "catalog.publish") data = adminData(await client.rpc("admin_publish_product", { request_id: requestId, product_ref: id, expected_version: integer(body.version, 1, Number.MAX_SAFE_INTEGER), reviewed: body.reviewed === true }));
      else if (kind === "catalog.archive") data = adminData(await client.rpc("admin_archive_product", { request_id: requestId, product_ref: id, expected_version: integer(body.version, 1, Number.MAX_SAFE_INTEGER) }));
      else if (kind === "catalog.asset.approve") data = adminData(await client.rpc("admin_finish_asset", { asset_ref: id, approve: true }));
      else if (kind === "collection.save") data = adminData(await client.rpc("admin_save_collection", { request_id: requestId, collection_ref: id, expected_version: integer(body.version, 0, Number.MAX_SAFE_INTEGER), collection_name: text(body.name, 120, 1), slug: text(body.slug, 80, 1), description: text(body.description ?? "", 2000), active: body.active === true }));
      else if (kind === "inventory.adjust") data = adminData(await client.rpc("admin_adjust_inventory", { request_id: requestId, variant_ref: id, expected_version: integer(body.version, 1, Number.MAX_SAFE_INTEGER), delta: integer(body.delta, -1000000, 1000000), reason: text(body.reason, 500, 3), adjustment_kind: text(body.adjustmentKind, 30, 1), threshold: body.threshold === null ? null! : integer(body.threshold, 0, 1000000), return_ref: body.returnId ? uuid(body.returnId) : null! }));
      else if (kind === "inventory.threshold") data = adminData(await client.rpc("admin_inventory_threshold", { request_id: requestId, variant_ref: id, expected_version: integer(body.version, 1, Number.MAX_SAFE_INTEGER), threshold: integer(body.threshold, 0, 1000000) }));
      else if (kind === "order.action") {
        const action = text(body.action, 30, 1), input = object(body.payload);
        if (staff.role === "support" && action !== "note") throw new OperationError("Order management permission is required.", 403);
        let payload: object;
        if (action === "note") payload = { note: text(input.note, 2000, 3) };
        else if (action === "fulfill") payload = { state: text(input.state, 20, 1), carrier: text(input.carrier ?? "", 80), trackingReference: text(input.trackingReference ?? "", 120), trackingUrl: safeTrackingUrl(input.trackingUrl) };
        else if (action === "cancel") payload = { reason: text(input.reason, 500, 3) };
        else if (action === "resolution") payload = { resolutionId: uuid(input.resolutionId), resolutionVersion: integer(input.resolutionVersion, 1, Number.MAX_SAFE_INTEGER), state: text(input.state, 20, 1), reason: text(input.reason, 500, 3), disposition: input.disposition ? text(input.disposition, 20) : null, personalizedReviewed: input.personalizedReviewed === true };
        else throw new OperationError("Unknown order action.");
        data = adminData(await client.rpc("admin_order_action", { request_id: requestId, order_ref: id, expected_version: integer(body.version, 0, Number.MAX_SAFE_INTEGER), action, payload: jsonValue(payload) }));
      } else if (kind === "refund.request") {
        if (staff.role !== "owner") throw new OperationError("Only an Owner can request refunds.", 403);
        data = adminData<{ id: string }>(await client.rpc("admin_request_refund", { request_id: requestId, order_ref: id, amount: integer(body.amountPaise, 100, 100000000), reason: text(body.reason, 500, 3), confirmed: body.confirmed === true }));
        await dispatchRefund((data as { id: string }).id);
      } else if (kind === "refund.reconcile") { await reconcileRefund(id); data = { ok: true }; }
      else throw new OperationError("Unknown staff operation.");
      if (kind === "collection.save") revalidateTag("storefront-collections", { expire: 0 });
      if (kind.startsWith("catalog.") || kind === "collection.save") { revalidatePath("/", "layout"); }
      revalidatePath("/admin", "page");
      return reply({ ok: true, data }, 200);
    }
    if (!body || typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) return reply({ error: "Invalid request." }, 400);
    let result;
    if (body.kind === "product") {
      if (staff.role === "support") return reply({ error: "Catalog access is required." }, 403);
      if (typeof body.name !== "string" || !body.name.trim() || body.name.length > 120 || typeof body.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.slug) || body.slug.length > 80 || typeof body.category !== "string" || !["gaming", "home", "lifestyle", "workspace"].includes(body.category) || typeof body.price !== "string" || !/^\d{1,7}(?:\.\d{1,2})?$/.test(body.price)) return reply({ error: "Check the product name, slug, category and price." }, 400);
      const [whole, fraction = ""] = body.price.split(".");
      const price = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
      if (!Number.isSafeInteger(price) || price < 1 || price > 100000000) return reply({ error: "Enter a price between INR 0.01 and INR 1,000,000." }, 400);
      result = await client.rpc("create_catalog_draft", { draft_id: body.id, product_name: body.name.trim(), product_slug: body.slug, category_slug: body.category, price_paise: price });
    } else if (body.kind === "inquiry") {
      if (typeof body.status !== "string" || !["new", "in_progress", "responded", "closed"].includes(body.status) || typeof body.version !== "number" || !Number.isSafeInteger(body.version) || body.version < 1) return reply({ error: "Invalid status or record version." }, 400);
      result = await client.rpc("set_inquiry_status", { inquiry_id: body.id, new_status: body.status, expected_version: body.version });
    } else return reply({ error: "Unknown staff operation." }, 400);
    if (result.error) return reply({ error: result.error.code === "40001" ? "This record changed. Reload before saving again." : result.error.code === "23505" ? "That product ID or slug already exists. Reload to check the saved draft." : "The change could not be saved. Please retry." }, result.error.code === "40001" || result.error.code === "23505" ? 409 : 400);
    return reply({ ok: true }, 200);
  } catch (error) { if (error instanceof RequestBodyError) return reply({ error: error.message }, error.status); return adminFailure(error); }
}
