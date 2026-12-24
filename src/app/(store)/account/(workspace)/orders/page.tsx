import { Suspense } from "react";
import { ConnectedOrders } from "@/components/connected-orders";
import { readEnvironment } from "@/lib/environment";
import { AccountNavigation } from "@/components/demo-account";
import { DemoOrders } from "@/components/demo-orders";
export const metadata = { title: "Order history" };
async function ModeContent({ searchParams }: { searchParams: Promise<{ page?: string }> }) { if (readEnvironment().mode === "connected") return <ConnectedOrders page={Number((await searchParams).page ?? 1)}/>; return <main className="wrap editorial section"><h1>Your pieces, together.</h1><div className="demo-panel">Demonstration order history · No connected account records.</div><div className="account-grid"><AccountNavigation/><div><DemoOrders/></div></div></main>; }

export default function Page(props: { searchParams: Promise<{ page?: string }> }) { return <Suspense fallback={<p aria-busy="true">Opening order history…</p>}><ModeContent {...props}/></Suspense>; }
