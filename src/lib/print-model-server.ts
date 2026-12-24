import "server-only";
import { createSupabaseAdminClient } from "./supabase/server";

export const PRINT_MODEL_BUCKET = "custom-print-models";
export async function cleanupPrintModels(client = createSupabaseAdminClient()) {
  const expired = await client.rpc("expire_print_models");
  if (expired.error) throw Error("Expired model cleanup could not be started.");
  if (!expired.data.length) return 0;
  const deleted = await client.storage.from(PRINT_MODEL_BUCKET).remove(expired.data.map(model => model.storage_path));
  if (deleted.error) throw Error("Expired model files could not be removed.");
  const records = await client.from("custom_print_models").delete().in("id", expired.data.map(model => model.id)).eq("state", "expired").is("inquiry_id", null);
  if (records.error) throw Error("Expired model metadata cleanup is pending.");
  return expired.data.length;
}
