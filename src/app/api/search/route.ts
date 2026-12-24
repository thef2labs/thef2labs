import { browseProducts } from "@/lib/catalog";
import { loadCatalog } from "@/lib/catalog-server";
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.slice(0, 200) ?? "";
  try { return Response.json({ products: browseProducts(undefined, "newest", q, await loadCatalog()).slice(0, q.trim() ? 6 : 4) }); }
  catch { return Response.json({ error: "Search is temporarily unavailable." }, { status: 503 }); }
}
