import { requireStaff, adminData, adminFailure } from "@/lib/admin/operations-server";
import { uuid, OperationError } from "@/lib/admin/operations-rules";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { PRINT_MODEL_BUCKET } from "@/lib/print-model-server";
import { privateHeaders } from "@/lib/auth-rules";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { client } = await requireStaff();
    const id = uuid((await context.params).id);
    const model = adminData<{ storage_path: string; file_name: string } | null>(await client.from("custom_print_models").select("storage_path,file_name").eq("inquiry_id", id).eq("state", "attached").maybeSingle());
    if (!model) throw new OperationError("No model is attached to this enquiry.", 404);
    const download = new URL(request.url).searchParams.get("download") === "1";
    const signed = await createSupabaseAdminClient().storage.from(PRINT_MODEL_BUCKET).createSignedUrl(model.storage_path, 60, download ? { download: model.file_name } : undefined);
    if (signed.error) throw new OperationError("The model could not be opened. Please retry.", 503);
    return download ? new Response(null, { status: 303, headers: { ...privateHeaders, Location: signed.data.signedUrl } }) : Response.json({ url: signed.data.signedUrl }, { headers: privateHeaders });
  } catch (error) { return adminFailure(error); }
}
