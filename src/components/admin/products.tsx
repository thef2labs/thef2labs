import Link from "next/link";
import { notFound } from "next/navigation";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { CatalogRecord } from "@/lib/admin/operations-types";
import { adminData } from "@/lib/admin/operations-server";
import { formatInr } from "@/lib/money";
import { Badge, Empty, Heading, Panel, Pagination, pageLink, when } from "./operations-ui";
import { CatalogEditor } from "./product-editor";
export async function OperationsProducts({ client, q = "", status = "", page = 1 }: { client: SupabaseClient<Database>; q?: string; status?: string; page?: number }) {
  let query = client.from("products").select("id,name,slug,is_active,ever_published,row_version,draft_data,base_price_paise,updated_at", { count: "exact" }).order("updated_at", { ascending: false }).order("id");
  if (q) query = query.ilike("name", `%${q.slice(0, 120)}%`);
  if (status === "published") query = query.eq("is_active", true);
  if (status === "draft") query = query.eq("is_active", false).eq("ever_published", false);
  if (status === "archived") query = query.eq("is_active", false).eq("ever_published", true);
  const response = await query.range((page - 1) * 20, page * 20 - 1), rows = adminData<NonNullable<typeof response.data>>(response);
  const returnTo = pageLink("/admin/products", { q, status }, page);
  return <><Heading title="Products" action={<Link className="admin-button" href="/admin/products/new">+ New product</Link>}/><Panel title="Products" action={<Link href="/admin/collections">Manage collections ↗</Link>}><form method="get" className="admin-filters"><label><span className="op-sr-only">Search products</span><input name="q" placeholder="Search product names…" defaultValue={q}/></label><label>Status<select name="status" defaultValue={status}><option value="">All products</option><option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select></label><button className="admin-button admin-button-secondary">Apply filters</button><Link className="admin-reset-filter" href="/admin/products">Reset</Link></form>{rows.length ? <div className="admin-table-scroll" role="region" aria-label="Product records" tabIndex={0}><table><thead><tr><th>Product</th><th>Status</th><th>Published base price</th><th>Updated · IST</th><th/></tr></thead><tbody>{rows.map(product => { const draft = product.draft_data as Record<string, unknown> | null; return <tr key={product.id}><td><Link className="admin-reference" href={`/admin/products/${product.id}?${new URLSearchParams({ returnTo })}`}>{typeof draft?.name === "string" ? draft.name : product.name}</Link><small>/{product.slug}</small></td><td><Badge value={product.is_active ? "published" : product.ever_published ? "archived" : "draft"}/>{product.draft_data && product.is_active && <small>Private changes pending</small>}</td><td className="admin-numeric">{formatInr(product.base_price_paise)}</td><td>{when(product.updated_at)}</td><td><Link className="admin-row-link" href={`/admin/products/${product.id}?${new URLSearchParams({ returnTo })}`}>Edit product ↗</Link></td></tr>; })}</tbody></table></div> : <Empty title="A new idea starts here.">Create a private draft, add complete specifications and upload approved product imagery.</Empty>}<Pagination page={page} total={response.count ?? 0} href={p => pageLink("/admin/products", { q, status }, p)}/></Panel></>;
}
export async function OperationsProductDetail({ client, id, returnTo }: { client: SupabaseClient<Database>; id: string; returnTo?: string }) {
  const collections = await client.from("collections").select("id,name,slug,is_active").order("display_order").order("name").limit(100);
  const categories = adminData<NonNullable<typeof collections.data>>(collections);
  let record: CatalogRecord;
  if (id === "new") record = { id: randomUUID(), version: 0, active: false, hasDraft: false, draft: { name: "", slug: "", collectionId: categories.find(collection => collection.is_active)?.id ?? "", summary: "", description: "", pricePaise: 10000, compareAtPaise: null, personalizationLimit: null, surchargePaise: 0, details: { material: "", dimensions: "", compatibility: "", contents: "", care: "" }, assetIds: [], variants: [] } };
  else { const value = adminData<CatalogRecord | null>(await client.rpc("admin_catalog_detail", { product_ref: id })); if (!value) notFound(); record = value; }
  const [assets, revisions] = id === "new" ? [{ data: [], error: null }, { data: [], error: null }] : await Promise.all([client.from("catalog_assets").select("id,alt_text,provenance,width,height,ready,approved_at,published_at").eq("product_id", id).order("created_at", { ascending: false }).limit(60), client.from("catalog_revisions").select("id,revision,action,created_at").eq("product_id", id).order("revision", { ascending: false }).limit(10)]);
  return <CatalogEditor key={record.id} record={record} collections={categories} assets={adminData(assets)} revisions={adminData(revisions)} returnTo={returnTo}/>;
}
