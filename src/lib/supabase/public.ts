import { createSupabaseRestClient } from "./rest";

/** Read-only PostgREST client using the project's publishable key and RLS policies. */
export function createPublicCatalogClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase public catalog configuration is missing.");
  return createSupabaseRestClient(url, key);
}
