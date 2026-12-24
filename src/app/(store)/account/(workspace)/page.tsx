import { Suspense } from "react";
import { ConnectedAccount } from "@/components/connected-account";
import { readEnvironment } from "@/lib/environment";
import Link from "next/link";
import { AccountNavigation } from "@/components/demo-account";
export const metadata = { title: "Your account" };
function ModeContent() { if (readEnvironment().mode === "connected") return <Suspense fallback={<p aria-busy="true">Opening your profile…</p>}><ConnectedAccount view="overview"/></Suspense>; return <main className="wrap editorial"><div className="page-heading"><p className="kicker">F2 Labs / Sample account</p><h1>Make yourself at home.</h1></div><div className="demo-panel">Demonstration account · No authenticated session or customer records.</div><div className="account-grid"><AccountNavigation/><div><h2>A place for your pieces.</h2><p className="lede">Preview your order history and delivery details, or explore what comes next.</p><div className="actions"><Link href="/collections" className="button">Browse collections →</Link><Link href="/account/orders" className="text-link">View sample history</Link></div></div></div></main>; }

export default function Page() { return <Suspense fallback={<main className="wrap section">Loading...</main>}><ModeContent/></Suspense>; }
