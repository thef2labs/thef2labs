import { sameOrigin, privateHeaders } from "@/lib/auth-rules";
import { readEnvironment } from "@/lib/environment";
import { parseSubmission } from "@/lib/form-rules";
import { formRateKeys, submissionId } from "@/lib/form-security";
import { modelMetadata } from "@/lib/print-model";
import { cleanupPrintModels, PRINT_MODEL_BUCKET } from "@/lib/print-model-server";
import { readJsonObject, RequestBodyError } from "@/lib/request-json";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const reply = (body: object, status = 200) => Response.json(body, { status, headers: privateHeaders });
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Request denied." }, 403);
  if (readEnvironment().mode !== "connected") return reply({ error: "Model uploads are unavailable in this preview." }, 409);
  let payload, metadata, key;
  try {
    const body = await readJsonObject(request, 12000); payload = parseSubmission(body); metadata = modelMetadata(body.model); key = submissionId(body.submissionKey);
    if (payload.kind !== "inquiry" || payload.inquiry_type !== "custom_print") throw Error("Model files can only be attached to a custom-print enquiry.");
  } catch (error) { return reply({ error: error instanceof Error ? error.message : "Check your enquiry and model details." }, error instanceof RequestBodyError ? error.status : 400); }
  try {
    const client = createSupabaseAdminClient(), keys = formRateKeys(request, payload.email);
    const prepared = await client.rpc("prepare_print_model", { p_submission_id: key, p_file_name: metadata.name, p_format: metadata.format, p_byte_size: metadata.bytes, p_content_hash: metadata.sha256, p_units: metadata.units, p_ip_hash: keys.ip, p_email_hash: keys.email });
    if (prepared.error || !prepared.data || typeof prepared.data !== "object" || Array.isArray(prepared.data)) return reply({ error: "The model upload could not be prepared. Please retry." }, 503);
    const result = prepared.data as { status: string; id?: string; uploaded?: boolean };
    if (result.status === "rate_limited") return reply({ error: "Too many model uploads. Please try again later." }, 429);
    if (result.status !== "accepted" || !result.id) return reply({ error: "This model upload has changed or expired. Choose the file again and retry." }, 409);
    if (result.uploaded) return reply({ id: result.id, uploaded: true });
    const record = await client.from("custom_print_models").select("storage_path").eq("id", result.id).eq("submission_key", key).single();
    if (record.error) return reply({ error: "The model upload could not be opened. Please retry." }, 503);
    const upload = await client.storage.from(PRINT_MODEL_BUCKET).createSignedUploadUrl(record.data.storage_path, { upsert: false });
    if (upload.error) return reply({ error: "The model upload is temporarily unavailable. Your details are still here." }, 503);
    // Expired, unattached files are claimed before deletion, preventing races with attachment.
    await cleanupPrintModels(client).catch(() => console.warn("Expired custom-print cleanup is pending."));
    return reply({ id: result.id, uploaded: false, path: record.data.storage_path, token: upload.data.token });
  } catch { return reply({ error: "The model upload service is unavailable. Please retry." }, 503); }
}
