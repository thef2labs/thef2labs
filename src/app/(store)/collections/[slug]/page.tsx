import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CollectionView } from "@/components/collection-view";
import { categories, sortChoices } from "@/lib/catalog";
import { loadCollections } from "@/lib/catalog-server";
import { readEnvironment } from "@/lib/environment";
export function generateStaticParams() { return [...categories.map(c => ({ slug: c.slug })), { slug: "workspace" }]; }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; return { title: (await loadCollections()).find(c => c.slug === slug)?.name ?? (slug === "workspace" ? "Workspace" : "Collection") }; }
async function Content({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ sort?: string }> }) { const { slug } = await params; const { sort } = await searchParams; const collections = await loadCollections(); if (!collections.some(c => c.slug === slug) && !(readEnvironment().mode === "fixture" && slug === "workspace")) notFound(); return <CollectionView collectionOptions={collections} category={slug} sort={sortChoices.some(c => c.value === sort) ? sort! : "newest"}/>; }
export default function Page(props: { params: Promise<{ slug: string }>; searchParams: Promise<{ sort?: string }> }) { return <Suspense fallback={<main className="wrap section">Loading collection…</main>}><Content {...props}/></Suspense>; }
