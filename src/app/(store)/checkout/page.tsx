import { connection } from "next/server";
import { Suspense } from "react";
import { readEnvironment } from "@/lib/environment";
import { ConnectedCheckout } from "@/components/connected-checkout";
import { DemoCheckout } from "@/components/demo-checkout";
export const metadata = { title: "Checkout" };
async function ModeContent({ searchParams }: { searchParams: Promise<{ order?: string }> }) { await connection(); if (readEnvironment().mode === "connected") return <Suspense fallback={<main className="wrap section">Checking your account...</main>}><ConnectedCheckout resumeId={(await searchParams).order}/></Suspense>; return <DemoCheckout/>; }

export default function Page(props: { searchParams: Promise<{ order?: string }> }) { return <Suspense fallback={<main className="wrap section">Loading...</main>}><ModeContent {...props}/></Suspense>; }
