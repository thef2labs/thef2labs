import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { articles } from "@/lib/articles";
import { WideImage } from "@/components/editorial";
export function generateStaticParams() { return articles.map(a => ({ slug: a.slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; return { title: articles.find(a => a.slug === slug)?.title ?? "Article not found" }; }
async function Content({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const a = articles.find(a => a.slug === slug); if (!a) notFound(); return <main className="wrap article-page section"><Link href="/blog" className="text-link">← Back to the journal</Link><p className="kicker" style={{ marginTop: 48 }}>The F2 Labs journal · {a.dateLabel}</p><h1>{a.title}</h1><p className="lede">{a.summary}</p><WideImage src="/images/real-models/sculpture-stands-desk.jpg" alt="F2 Labs sculpture stands on a desk"/><div className="article-copy" style={{ paddingTop: 48 }}>{a.paragraphs.map(p => <p key={p}>{p}</p>)}</div><Link href="/collections" className="button">Explore the collection →</Link></main>; }

export default function Page({ params }: { params: Promise<{ slug: string }> }) { return <Suspense fallback={<main className="wrap editorial section" aria-busy="true"><p>Loading page…</p></main>}><Content params={params}/></Suspense>; }
