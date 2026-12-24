import { readEnvironment } from "@/lib/environment";
import { createPublicCatalogClient } from "@/lib/supabase/public";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  const file = (await context.params).file;
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp$/.test(file) || readEnvironment().mode !== "connected") return new Response(null, { status: 404, headers });
  try {
    // Fresh public projection prevents draft, disabled or ended imagery leaking.
    const rows = await createPublicCatalogClient().select("storefront_announcement", { select: "id", image_url: `eq./media/announcements/${file}`, limit: "1" });
    if (!rows.length) return new Response(null, { status: 404, headers });
    const image = await createSupabaseAdminClient().storage.from("announcement-media").download(file);
    if (image.error) return new Response(null, { status: 503, headers });
    return new Response(image.data, { headers: { ...headers, "Content-Type": "image/webp" } });
  } catch { return new Response(null, { status: 503, headers }); }
}
