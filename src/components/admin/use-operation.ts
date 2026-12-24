"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useHydrated } from "@/lib/use-hydrated";
export function useOperation() {
  const router = useRouter(), hydrated = useHydrated();
  const [pending, setPending] = useState(false), [message, setMessage] = useState(""), [error, setError] = useState(false);
  const request = useRef({ fingerprint: "", id: "" });
  async function mutate<T = Record<string, unknown>>(body: Record<string, unknown>, success = "Saved.", refresh = true): Promise<T | null> {
    if (!hydrated || pending) return null;
    const fingerprint = JSON.stringify(body);
    if (request.current.fingerprint !== fingerprint) request.current = { fingerprint, id: crypto.randomUUID() };
    setPending(true); setMessage(""); setError(false);
    try {
      const response = await fetch("/api/admin/operations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, requestId: request.current.id }), cache: "no-store" });
      const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "The operation could not be completed.");
      request.current = { fingerprint: "", id: "" }; setMessage(success); if (refresh) router.refresh(); return result.data as T;
    } catch (failure) { setError(true); setMessage(failure instanceof Error ? failure.message : "The request could not be completed. Please retry."); return null; }
    finally { setPending(false); }
  }
  return { mutate, pending, hydrated, message, error, setMessage };
}
