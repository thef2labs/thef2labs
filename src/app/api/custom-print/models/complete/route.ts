import { createHash } from "node:crypto";
import { sameOrigin, privateHeaders } from "@/lib/auth-rules";
import { readEnvironment } from "@/lib/environment";
import { submissionId } from "@/lib/form-security";
import { parsePrintModel, MAX_MODEL_BYTES, type ModelFormat } from "@/lib/print-model";
import { PRINT_MODEL_BUCKET } from "@/lib/print-model-server";
import { readJsonObject, RequestBodyError } from "@/lib/request-json";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
const reply = (body: object, status = 200) => Response.json(body, { status, headers: privateHeaders });
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Request denied." }, 403);
  if (readEnvironment().mode !== "connected") return reply({ error: "Model uploads are unavailable in this preview." }, 409);
  let id, key;
  try { const body = await readJsonObject(request, 1024); id = submissionId(body.id); key = submissionId(body.submissionKey); }
  catch (error) { return reply({ error: error instanceof Error ? error.message : "Choose your model again." }, error instanceof RequestBodyError ? error.status : 400); }
  try {
    const client = createSupabaseAdminClient();
    const record = await client.from("custom_print_models").select("id,storage_path,format,byte_size,content_hash,state,expires_at").eq("id", id).eq("submission_key", key).maybeSingle();
    if (record.error) return reply({ error: "The upload could not be verified. Please retry." }, 503);
    const model = record.data;
    if (!model) return reply({ error: "The model upload was not found. Choose your file again." }, 404);
    if (["ready", "attached"].includes(model.state)) return reply({ ok: true });
    if (model.state !== "pending" || Date.parse(model.expires_at) <= Date.now()) return reply({ error: "This model upload has expired or was rejected. Choose the file again." }, 409);
    const object = await client.storage.from(PRINT_MODEL_BUCKET).download(model.storage_path);
    if (object.error) return reply({ error: "The file upload was not confirmed. Your enquiry has not been sent; please retry." }, 409);
    try {
      if (object.data.size !== model.byte_size || object.data.size > MAX_MODEL_BYTES) throw Error("The uploaded file size did not match. Choose the file again.");
      const bytes = new Uint8Array(await object.data.arrayBuffer());
      if (createHash("sha256").update(bytes).digest("hex") !== model.content_hash) throw Error("The uploaded model did not match the selected file. Choose it again.");
      const mesh = parsePrintModel(bytes, model.format as ModelFormat);
      const saved = await client.from("custom_print_models").update({ state: "ready", triangles: mesh.triangles, dimensions: mesh.dimensions }).eq("id", model.id).eq("state", "pending").gt("expires_at", new Date().toISOString()).select("id").maybeSingle();
      if (saved.error || !saved.data) return reply({ error: "The model could not be confirmed. Please retry." }, 409);
      return reply({ ok: true });
    } catch (error) {
      await client.from("custom_print_models").update({ state: "rejected" }).eq("id", model.id).eq("state", "pending");
      await client.storage.from(PRINT_MODEL_BUCKET).remove([model.storage_path]);
      return reply({ error: error instanceof Error ? error.message : "This model could not be read. Export it again." }, 400);
    }
  } catch { return reply({ error: "Model verification is temporarily unavailable. Your details are still here." }, 503); }
}
