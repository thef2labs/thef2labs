"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PasswordInput } from "./password-input";
import { useHydrated } from "@/lib/use-hydrated";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { passwordAuthError, passwordHelp, validateNewPassword } from "@/lib/password-rules";
import "./account-entry.css";

export function PasswordSettings({ userId, email, emailEnabled }: { userId: string; email: string; emailEnabled: boolean }) {
  const hydrated = useHydrated(), busy = useRef(false);
  const [password, setPassword] = useState(""), [confirmation, setConfirmation] = useState(""), [nonce, setNonce] = useState("");
  const [pending, setPending] = useState(false), [needsNonce, setNeedsNonce] = useState(false), [cooldown, setCooldown] = useState(0), [done, setDone] = useState(false), [message, setMessage] = useState("");
  useEffect(() => { if (cooldown <= 0) return; const timer = setTimeout(() => setCooldown(n => n - 1), 1000); return () => clearTimeout(timer); }, [cooldown]);
  async function changePassword(sendCode = false) {
    if (!hydrated || busy.current || sendCode && (!emailEnabled || cooldown > 0)) return;
    busy.current = true; setPending(true); setMessage("");
    try {
      if (!sendCode) validateNewPassword(password, confirmation);
      const auth = createBrowserSupabaseClient().auth, current = await auth.getUser();
      if (current.error || current.data.user?.id !== userId) { setMessage("Your session changed or expired. Reload this page and sign in again."); return; }
      if (sendCode) {
        const result = await auth.reauthenticate();
        if (result.error) { setMessage(passwordAuthError(result.error.code)); return; }
        setCooldown(60); setMessage("Check your email for the confirmation code, then save your password."); return;
      }
      const result = await auth.updateUser({ password, ...(needsNonce ? { nonce } : {}) });
      if (result.error) {
        if (["reauthentication_needed", "reauthentication_not_valid"].includes(result.error.code ?? "")) { setNeedsNonce(true); setMessage("Confirm your identity once more. Request an email confirmation code below, then save again."); }
        else setMessage(passwordAuthError(result.error.code));
        return;
      }
      setPassword(""); setConfirmation(""); setNonce(""); setDone(true);
    } catch (failure) { setMessage(failure instanceof Error && (failure.message.startsWith("Use at least") || failure.message === "The passwords do not match.") ? failure.message : "Your password could not be saved. Please retry."); }
    finally { busy.current = false; setPending(false); }
  }
  return <section className="password-settings"><h2>Password & security</h2><p>Signed in as <strong>{email}</strong></p>{done ? <div role="status" className="password-success"><h3>Your password is saved.</h3><p>Use your email and password next time you sign in. Staff authenticator checks remain enabled.</p><Link href="/account" className="button">Back to your account</Link></div> : <><p>Set a password for your existing account, or choose a new one.</p><form method="post" className="signin-form" aria-label="Set or change password" onSubmit={event => { event.preventDefault(); void changePassword(); }}><fieldset className="signin-fields" disabled={!hydrated || pending}><PasswordInput label="New password" value={password} onChange={setPassword} autoComplete="new-password" minimum/><PasswordInput label="Confirm new password" value={confirmation} onChange={setConfirmation} autoComplete="new-password" minimum/><p className="signin-help">{passwordHelp} A password manager can help you keep it safe.</p>{needsNonce && <div className="password-reauth"><label className="field">Email confirmation code<input name="nonce" value={nonce} onChange={event => setNonce(event.target.value.replace(/\D/g, "").slice(0, 6))} autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required/></label><button type="button" className="text-link" disabled={!emailEnabled || cooldown > 0} onClick={() => void changePassword(true)}>{cooldown ? `Resend in ${cooldown}s` : "Send confirmation code"}</button>{!emailEnabled && <p>Email confirmation is unavailable. Sign out and sign in again before changing your password.</p>}</div>}<button className="button signin-submit" disabled={needsNonce && nonce.length !== 6}>{pending ? "Saving…" : "Save password"}</button></fieldset>{message && <p role="alert" className="error">{message}</p>}</form></>}</section>;
}
