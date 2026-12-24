import { createHash } from "node:crypto";
import { parseSubmission } from "@/lib/form-rules";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { sameOrigin, privateHeaders } from "@/lib/auth-rules";
import { readEnvironment } from "@/lib/environment";
import { readJsonObject, RequestBodyError } from "@/lib/request-json";
import { formRateKeys, submissionId } from "@/lib/form-security";

export async function POST(request: Request) {
  const reply = (body: object, status: number) => Response.json(body, { status, headers: privateHeaders });
  if (!sameOrigin(request)) return reply({ error: "Request denied." }, 403);
  if (readEnvironment().mode !== "connected") return reply({ error: "Use the demonstration form in preview mode." }, 409);
  let body;
  try {
    body = await readJsonObject(request, 12000);
  } catch (error) { return reply({ error: error instanceof RequestBodyError ? error.message : "Invalid submission." }, error instanceof RequestBodyError ? error.status : 400); }
  let payload, modelId: string | undefined;
  try {
    payload = parseSubmission(body);
    submissionId(body.submissionKey);
    if (body.modelId !== undefined) {
      modelId = submissionId(body.modelId);
      if (payload.kind !== "inquiry" || payload.inquiry_type !== "custom_print") throw Error("Models can only be attached to custom-print enquiries.");
    }
  } catch (error) { return reply({ error: (error as Error).message }, 400); }
  try {
    const client = createSupabaseAdminClient();
    const keys = formRateKeys(request, payload.email), hash = createHash("sha256").update(JSON.stringify(modelId ? { ...payload, modelId } : payload)).digest("hex");
    const result = modelId
      ? await client.rpc("submit_print_inquiry", { p_submission_id: String(body.submissionKey), p_body_hash: hash, p_ip_hash: keys.ip, p_email_hash: keys.email, p_payload: payload, p_model_id: modelId })
      : await client.rpc("submit_storefront_form", { submission_id: String(body.submissionKey), form_kind: payload.kind, body_hash: hash, ip_hash: keys.ip, email_hash: keys.email, payload });
    if (result.error) return reply({ error: "Your submission could not be saved. Your details are still here; please retry." }, 503);
    if (result.data === "rate_limited") return reply({ error: "Too many submissions. Please try again later." }, 429);
    if (result.data === "conflict") return reply({ error: "This submission reference has already been used. Refresh before starting a new submission." }, 409);
    if (result.data === "model_missing") return reply({ error: "Your model upload could not be attached. Choose the file again before sending your enquiry." }, 409);
    if (result.data !== "accepted" && result.data !== "replay") return reply({ error: "Your submission could not be confirmed. Please retry." }, 503);
    return reply({ message: payload.kind === "newsletter" ? "Your newsletter consent has been saved. Thank you." : payload.inquiry_type === "custom_print" ? `Your custom-print enquiry${modelId ? " and model" : ""} has been received. We’ll review it and contact you with an estimate.` : "Your inquiry has been received. Requested dates and quantities remain subject to review." }, 200);
  } catch { return reply({ error: "The form service is unavailable. Your details are still here; please retry." }, 503); }
}
