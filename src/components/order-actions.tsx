"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createStatusPoller } from "@/lib/status-poller";
export function OrderActions({ id, state }: { id: string; state: string }) {
  const router = useRouter(); const [pending, setPending] = useState(false); const [message, setMessage] = useState("");
  const poller = useRef<ReturnType<typeof createStatusPoller> | null>(null);
  useEffect(() => {
    if (!["pending", "authorized"].includes(state)) return;
    const current = createStatusPoller<{ order: { paymentState: string } }>({
      read: async (signal, manual) => { const response = await fetch(`/api/checkout/orders/${id}${manual ? "" : "?snapshot=1"}`, { cache: "no-store", signal }); if (!response.ok) throw new Error("Status unavailable"); return response.json(); },
      receive: data => { setMessage(""); if (data.order.paymentState !== state) router.refresh(); return ["pending", "authorized"].includes(data.order.paymentState); },
      failure: () => setMessage("Connection interrupted. Your saved payment status has not changed. Refresh status before paying again."),
      exhausted: () => setMessage("Automatic status checks have paused. Refresh status or contact us with your order reference."),
    });
    poller.current = current;
    return () => { current.stop(); if (poller.current === current) poller.current = null; };
  }, [id, state, router]);
  return <div className="order-actions">{["pending", "authorized"].includes(state) && <><Link className="button" href={`/checkout?order=${id}`}>Continue this checkout</Link><button type="button" className="text-link" disabled={pending} onClick={async () => {
    setPending(true); setMessage("");
    try { const response = await fetch(`/api/checkout/orders/${id}`, { method: "DELETE" }); if (!response.ok) throw new Error(); setMessage("Checkout status updated."); router.refresh(); } catch { setMessage("This checkout could not be cancelled. Please retry."); } finally { setPending(false); }
  }}>Cancel unpaid checkout</button></>}<Link className="text-link" href="/collections">Continue exploring</Link><button type="button" className="text-link" disabled={pending} onClick={async () => { if (pending) return; setPending(true); try { if (poller.current) await poller.current.check(); else router.refresh(); } finally { setPending(false); } }}>Refresh status</button>{message && <p role="status">{message}</p>}</div>;
}
