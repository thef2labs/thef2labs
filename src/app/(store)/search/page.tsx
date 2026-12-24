import { Suspense } from "react";
import Link from "next/link";
import { browseProducts } from "@/lib/catalog";
import { loadCatalog } from "@/lib/catalog-server";
import { ProductCard } from "@/components/product-card";
export const metadata = { title: "Search" };
async function Content({ searchParams }: { searchParams: Promise<{ q?: string }> }) { const q = ((await searchParams).q ?? "").trim().slice(0, 200); const results = q ? browseProducts(undefined, "newest", q, await loadCatalog()) : []; return <main className="wrap section search-page"><p className="kicker">Find your next favorite</p><h1>Search</h1><form className="search-field" role="search" action="/search"><input name="q" defaultValue={q} aria-label="Search products" placeholder="Search products" inputMode="search" enterKeyHint="search" maxLength={200}/><button className="button">Search</button></form><p className="muted">{q ? `${results.length} results for “${q}”` : "Enter a search term to discover your next piece."}</p><div className="product-grid">{results.map(p => <ProductCard key={p.id} product={p}/>)}</div>{q && !results.length && <div className="empty-state"><h2>Nothing here just yet.</h2><p>Try another term, or take a look around.</p><Link className="button" href="/collections">Explore collections</Link></div>}</main>; }
export default function Page(props: { searchParams: Promise<{ q?: string }> }) { return <Suspense fallback={<main className="wrap section">Loading search…</main>}><Content {...props}/></Suspense>; }
