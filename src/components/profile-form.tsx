"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function ProfileForm({ name, phone }: { name: string; phone: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  return <form className="form-grid profile-form" onSubmit={async event => {
    event.preventDefault(); if (pending) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true); setMessage("");
    try {
      const response = await fetch("/api/account/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error);
      setMessage("Profile saved."); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Your profile could not be saved. Please retry."); }
    finally { setPending(false); }
  }}><label className="field">Full name<input name="full_name" defaultValue={name} maxLength={120} autoComplete="name"/></label><label className="field">Phone (optional)<input name="phone" type="tel" defaultValue={phone} maxLength={32} autoComplete="tel"/></label><button className="button" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button><p role="status">{message}</p></form>;
}
