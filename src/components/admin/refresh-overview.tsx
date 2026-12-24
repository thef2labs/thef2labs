"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useHydrated } from "@/lib/use-hydrated";

export function RefreshOverview() {
  const router = useRouter(), hydrated = useHydrated();
  const [pending, startTransition] = useTransition();
  return <button type="button" className="admin-button admin-button-secondary" disabled={!hydrated || pending} aria-busy={pending} onClick={() => startTransition(() => router.refresh())}>{pending ? "Refreshing…" : "Refresh"}</button>;
}
