import { connection } from "next/server";
import { Suspense } from "react";
import { readEnvironment } from "@/lib/environment";
import { ConnectedOrders } from "@/components/connected-orders";
import { DemoOrders } from "@/components/demo-orders";
export const metadata = { title: "Order status" };
async function ModeContent({ searchParams }: { searchParams: Promise<{ order?: string }> }) { await connection(); if (readEnvironment().mode === "connected") return <Suspense fallback={<main className="wrap section">Checking your account...</main>}><ConnectedOrders id={(await searchParams).order} confirmation/></Suspense>; return <main className="wrap article-page section"><DemoOrders confirmation/></main>; }

export default function Page(props: { searchParams: Promise<{ order?: string }> }) { return <Suspense fallback={<main className="wrap section">Loading...</main>}><ModeContent {...props}/></Suspense>; }
