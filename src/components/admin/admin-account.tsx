"use client";
import { useState } from "react";
import Link from "next/link";
export function AdminAccount({ email, role }: { email: string; role: string }) {
  const [pending, setPending] = useState(false), [message, setMessage] = useState("");
  return <div className="op-account"><Link href="/account" className="op-avatar" aria-label="Your account">{email.slice(0, 2).toUpperCase()}</Link><div><strong>{role[0].toUpperCase() + role.slice(1)}</strong><small>{email}</small></div><Link href="/account" className="op-account-link">Account</Link><button type="button" disabled={pending} aria-label="Sign out of admin" title="Sign out" onClick={async () => { setPending(true); try { const result = await fetch("/api/auth/signout", { method: "POST" }); if (!result.ok) throw new Error(); window.location.assign(new URL("/account/login", window.location.origin).href); } catch { setMessage("Sign-out failed. Please retry."); setPending(false); } }}>{pending ? "…" : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4H4v16h5M14 8l4 4-4 4M8 12h10"/></svg>}</button>{message && <span role="alert">{message}</span>}</div>;
}
