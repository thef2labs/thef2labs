import { requireStaff, adminData, adminFailure } from "@/lib/admin/operations-server";
import { uuid, OperationError } from "@/lib/admin/operations-rules";
import { privateHeaders } from "@/lib/auth-rules";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { client } = await requireStaff(undefined, ["owner", "manager"]);
    const id = uuid((await context.params).id);
    const asset = adminData<{ storage_path: string } | null>(await client.from("announcement_images").select("storage_path").eq("id", id).eq("ready", true).maybeSingle());
    if (!asset) throw new OperationError("Image not found.", 404);
    const result = await createSupabaseAdminClient().storage.from("announcement-media").download(asset.storage_path);
    if (result.error) throw new OperationError("Image could not be loaded.", 503);
    return new Response(result.data, { headers: { ...privateHeaders, "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff" } });
  } catch (error) { return adminFailure(error); }
}
