"use client";
import Link from "next/link";
export default function AdminError({ retry }: { error: unknown; retry: () => void }) { return <main className="wrap section" style={{ maxWidth: 700 }}><p className="kicker">F2 Labs / Operations</p><h1>The workspace could not load.</h1><p>Your records have not been replaced with sample data. Retry the current view or return to the overview.</p><div className="actions"><button className="button" onClick={() => retry()}>Try again</button><Link className="text-link" href="/admin">Workspace overview</Link></div></main>; }
