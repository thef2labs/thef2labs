import { connection } from "next/server";
import { ConnectedOrders } from "@/components/connected-orders";
import { readEnvironment } from "@/lib/environment";
import { Suspense } from "react";
import { DemoOrders } from "@/components/demo-orders";
export const metadata = { title: "Order details" };
async function Content({ params }: { params: Promise<{ id: string }> }) { return <DemoOrders id={(await params).id}/>; }
async function ModeContent(props: { params: Promise<{ id: string }> }) { await connection(); if (readEnvironment().mode === "connected") return <Suspense fallback={<p>Loading your order...</p>}><ConnectedOrders id={(await props.params).id}/></Suspense>; return <main className="wrap article-page section"><h1>Sample order.</h1><Suspense fallback={<p>Loading sample…</p>}><Content {...props}/></Suspense></main>; }

export default function Page(props: { params: Promise<{ id: string }> }) { return <Suspense fallback={<p>Loading order...</p>}><ModeContent {...props}/></Suspense>; }
