import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { readEnvironment } from "@/lib/environment";
export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  const file = (await context.params).file;
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp$/.test(file) || readEnvironment().mode !== "connected") return new Response(null, { status: 404 });
  try {
    const client = createSupabaseAdminClient();
    const asset = await client.from("catalog_assets").select("storage_path,published_at,approved_at,ready").eq("id", file.slice(0, -5)).maybeSingle();
    if (asset.error) return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
    if (!asset.data?.published_at || !asset.data.approved_at || !asset.data.ready) return new Response(null, { status: 404 });
    const image = await client.storage.from("catalog-media").download(asset.data.storage_path);
    if (image.error) return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
    return new Response(image.data, { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch { return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
