"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { authenticatorQrSource } from "@/lib/mfa-qr";
import styles from "./staff-mfa.module.css";

export function StaffMfa({ purpose = "staff" }: { purpose?: "staff" | "password" }) {
  const [factorId, setFactorId] = useState("");
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    createBrowserSupabaseClient().auth.mfa.listFactors().then(({ data, error }) => {
      if (!active) return;
      if (error) setMessage("Could not load verification methods. Reload to retry.");
      else setFactorId(data.totp.find(factor => factor.status === "verified")?.id ?? "");
      setLoading(false);
    }).catch(() => { if (active) { setMessage("Verification is unavailable. Reload to retry."); setLoading(false); } });
    return () => { active = false; };
  }, []);
  async function enroll() {
    setPending(true); setMessage("");
    try {
      const client = createBrowserSupabaseClient();
      const factors = await client.auth.mfa.listFactors();
      if (factors.error) throw new Error();
      // Only clear unfinished setup methods; never remove a verified factor.
      for (const factor of factors.data.all.filter(item => item.status === "unverified" && item.factor_type === "totp")) {
        const removed = await client.auth.mfa.unenroll({ factorId: factor.id });
        if (removed.error) throw new Error();
      }
      const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: "F2 Labs staff authenticator" });
      if (error) throw new Error();
      const qrSource = authenticatorQrSource(data.totp.qr_code);
      setFactorId(data.id); setQr(qrSource); setSecret(data.totp.secret);
    } catch { setMessage("Authenticator setup failed. Please retry."); }
    finally { setPending(false); }
  }
  async function verify() {
    setPending(true); setMessage("");
    try {
      const { error } = await createBrowserSupabaseClient().auth.mfa.challengeAndVerify({ factorId, code });
      if (error) { setMessage("That code could not be verified. Try the current code from your authenticator."); return; }
      window.location.reload();
    } catch { setMessage("Verification is unavailable. Please retry."); }
    finally { setPending(false); }
  }
  return <section className={`${styles.panel} ${purpose === "password" ? styles.embedded : styles.standalone}`}><p className="kicker">F2 Labs / {purpose === "password" ? "Account security" : "Staff security"}</p>{purpose === "password" ? <h2>One more check.</h2> : <h1>One more check.</h1>}<p>{purpose === "password" ? "Verify your authenticator before setting or changing your password." : "Staff access requires an authenticator app and an active staff membership."}</p>
    {loading ? <p aria-busy="true">Checking verification methods…</p> : !factorId ? <button className="button" disabled={pending} onClick={() => void enroll()}>Set up authenticator</button> : <>
      {qr && <div className="form-grid"><p>Scan this code in your authenticator app.</p><Image unoptimized src={qr} alt="Authenticator setup QR code" width={220} height={220}/><details><summary>Enter a setup key manually</summary><code style={{ overflowWrap: "anywhere" }}>{secret}</code></details></div>}
      <form className="form-grid" onSubmit={event => { event.preventDefault(); void verify(); }}><label className="field">Authenticator code<input value={code} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}/></label><button className="button" disabled={pending || code.length !== 6}>{pending ? "Verifying…" : purpose === "password" ? "Verify authenticator" : "Verify staff session"}</button></form>
    </>}{message && <p role="alert">{message}</p>}
  </section>;
}
