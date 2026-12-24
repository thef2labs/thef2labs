"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ConnectedAdminActions({ kind, inquiry }: { kind: "product" | "inquiry"; inquiry?: { id: string; status: string; row_version: number } }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [requestId, setRequestId] = useState("");
  return <form className="form-grid" onSubmit={async event => {
    event.preventDefault(); if (pending) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const id = requestId || crypto.randomUUID(); setRequestId(id);
    setPending(true); setMessage("");
    try {
      const response = await fetch("/api/admin/operations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ...fields, id: inquiry?.id ?? id, version: inquiry?.row_version }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setMessage(kind === "product" ? "Draft saved." : "Status saved."); setRequestId("");
      if (kind === "product") form.reset();
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save. Please retry."); }
    finally { setPending(false); }
  }}>
    {kind === "product" ? <><h2>Create a product draft</h2><label className="field">Product name<input name="name" required maxLength={120}/></label><label className="field">URL slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} placeholder="your-product-name"/></label><label className="field">Collection<select name="category"><option value="gaming">Gaming</option><option value="home">Home</option><option value="lifestyle">Lifestyle</option><option value="workspace">Workspace</option></select></label><label className="field">Base price in INR<input name="price" required inputMode="decimal" pattern="[0-9]+(\.[0-9]{1,2})?" placeholder="999.00"/></label></> : <label className="field">Status<select name="status" defaultValue={inquiry?.status}><option value="new">New</option><option value="in_progress">In progress</option><option value="responded">Responded</option><option value="closed">Closed</option></select></label>}
    <button className="button" disabled={pending}>{pending ? "Saving…" : kind === "product" ? "Save private draft" : "Save status"}</button><p role="status">{message}</p>
  </form>;
}
