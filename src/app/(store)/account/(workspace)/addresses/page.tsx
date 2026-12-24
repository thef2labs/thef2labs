import { Suspense } from "react";
import { ConnectedAccount } from "@/components/connected-account";
import { readEnvironment } from "@/lib/environment";
import { AccountNavigation, DemoAddresses } from "@/components/demo-account";
export const metadata = { title: "Saved addresses" };
function ModeContent() { if (readEnvironment().mode === "connected") return <Suspense fallback={<p aria-busy="true">Opening saved addresses…</p>}><ConnectedAccount view="addresses"/></Suspense>; return <main className="wrap editorial section"><h1>Your details.</h1><div className="demo-panel">Sample account · Address submissions are not stored.</div><div className="account-grid"><AccountNavigation/><div><DemoAddresses/></div></div></main>; }

export default function Page() { return <Suspense fallback={<main className="wrap section">Loading...</main>}><ModeContent/></Suspense>; }
