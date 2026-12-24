"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
export function OrderActions({ id, state }: { id: string; state: string }) {
  const router = useRouter(); const [pending, setPending] = useState(false); const [message, setMessage] = useState("");
  useEffect(() => {
    if (!["pending", "authorized"].includes(state)) return;
    let stopped = false, checks = 0;
    const timer = setInterval(async () => {
      if (checks++ >= 15) { clearInterval(timer); return; }
      try { const response = await fetch(`/api/checkout/orders/${id}`, { cache: "no-store" }); if (response.ok) { const data = await response.json(); if (!stopped && data.order.paymentState !== state) router.refresh(); } } catch { /* Keep a useful retry path during an outage. */ }
    }, 5000);
    return () => { stopped = true; clearInterval(timer); };
  }, [id, state, router]);
  return <div className="order-actions">{["pending", "authorized"].includes(state) && <><Link className="button" href={`/checkout?order=${id}`}>Continue this checkout</Link><button type="button" className="text-link" disabled={pending} onClick={async () => {
    setPending(true); setMessage("");
    try { const response = await fetch(`/api/checkout/orders/${id}`, { method: "DELETE" }); if (!response.ok) throw new Error(); setMessage("Checkout status updated."); router.refresh(); } catch { setMessage("This checkout could not be cancelled. Please retry."); } finally { setPending(false); }
  }}>Cancel unpaid checkout</button></>}<Link className="text-link" href="/collections">Continue exploring</Link><button type="button" className="text-link" onClick={() => router.refresh()}>Refresh status</button>{message && <p role="status">{message}</p>}</div>;
}
