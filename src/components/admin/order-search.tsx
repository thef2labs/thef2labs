"use client";
import { useState } from "react";
import { useHydrated } from "@/lib/use-hydrated";
export function OrderSearch({ initial, destination, compact = false }: { initial: string; destination: string; compact?: boolean }) {
  const hydrated = useHydrated(), [pending, setPending] = useState(false), [message, setMessage] = useState("");
  async function save(query: string) { setPending(true); setMessage(""); try { const result = await fetch("/api/admin/order-search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query }) }); if (!result.ok) throw new Error(); window.location.assign(new URL(destination, window.location.origin).href); } catch { setMessage("Search is unavailable. Please retry."); setPending(false); } }
  return <form method="post" className="op-order-search" onSubmit={event => { event.preventDefault(); void save(String(new FormData(event.currentTarget).get("query") ?? "")); }}><label>Find an order<input name="query" defaultValue={initial} maxLength={160} placeholder="Reference, customer name or email" disabled={!hydrated || pending}/></label><button className="admin-button" disabled={!hydrated || pending}>{pending ? "Searching…" : "Search"}</button>{initial && <button type="button" className="admin-button admin-button-secondary" disabled={!hydrated || pending} onClick={() => void save("")}>Clear search</button>}{!compact && <small>Private search; expires in 15 min.</small>}{message && <p role="alert">{message}</p>}</form>;
}
