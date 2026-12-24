import { Suspense } from "react";
import { CollectionView } from "@/components/collection-view";
import { sortChoices } from "@/lib/catalog";
import { loadCollections } from "@/lib/catalog-server";
export const metadata = { title: "Collections" };
async function Content({ searchParams }: { searchParams: Promise<{ sort?: string }> }) { const { sort } = await searchParams; return <CollectionView collectionOptions={await loadCollections()} sort={sortChoices.some(c => c.value === sort) ? sort! : "newest"}/>; }
export default function Page(props: { searchParams: Promise<{ sort?: string }> }) { return <Suspense fallback={<main className="wrap section"><h1>Collections</h1><p>Loading products…</p></main>}><Content {...props}/></Suspense>; }
