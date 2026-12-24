import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getProduct } from "@/lib/catalog";
import { loadCatalog } from "@/lib/catalog-server";
import { ProductDetail } from "@/components/product-detail";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { const p = getProduct((await params).slug, await loadCatalog()); return { title: p?.name ?? "Product not found", description: p?.summary }; }
async function Content({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ variant?: string }> }) { const p = getProduct((await params).slug, await loadCatalog()); if (!p) notFound(); const { variant } = await searchParams; return <ProductDetail key={`${p.id}:${variant ?? ""}`} product={p} initialVariant={variant}/>; }
export default function Page(props: { params: Promise<{ slug: string }>; searchParams: Promise<{ variant?: string }> }) { return <Suspense fallback={<main className="wrap section">Loading product…</main>}><Content {...props}/></Suspense>; }
