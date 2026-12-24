"use client";
import { useEffect, useRef, useState } from "react";
import { AccountEntry } from "./account-entry";
import { PasswordInput } from "./password-input";
import { Icon } from "./icon";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { safeReturnPath } from "@/lib/auth-rules";
import { passwordAuthError, validateNewPassword } from "@/lib/password-rules";
import { useHydrated } from "@/lib/use-hydrated";

type Method = "password" | "signup" | "code" | "reset";
export function ConnectedLogin({ returnTo, enabled = false, initialMethod = "password" }: { returnTo: string; enabled?: boolean; initialMethod?: "password" | "code" | "reset" }) {
  const hydrated = useHydrated(), busy = useRef(false);
  const [method, setMethod] = useState<Method>(initialMethod), [email, setEmail] = useState(""), [password, setPassword] = useState(""), [confirmation, setConfirmation] = useState("");
  const [code, setCode] = useState(""), [sent, setSent] = useState(false), [pending, setPending] = useState(false), [cooldown, setCooldown] = useState(0), [error, setError] = useState("");
  const needsEmail = method !== "password", disabled = !hydrated || pending || needsEmail && !enabled;
  useEffect(() => { if (cooldown <= 0) return; const timer = setTimeout(() => setCooldown(n => n - 1), 1000); return () => clearTimeout(timer); }, [cooldown]);
  function changeMethod(next: Method) { if (busy.current) return; if (next !== method) setCooldown(0); setMethod(next); setSent(false); setCode(""); setPassword(""); setConfirmation(""); setError(""); }
  function enterAccount() { setPassword(""); setConfirmation(""); setCode(""); window.location.assign(method === "reset" ? "/account/security" : safeReturnPath(returnTo)); }
  async function submit(resend = false) {
    if (!hydrated || busy.current || needsEmail && !enabled || resend && cooldown > 0) return;
    busy.current = true; setPending(true); setError("");
    try {
      const auth = createBrowserSupabaseClient().auth, address = email.trim().toLowerCase();
      if (sent && !resend) {
        const result = await auth.verifyOtp({ email: address, token: code, type: method === "reset" ? "recovery" : method === "signup" ? "signup" : "email" });
        if (result.error || !result.data.session) { setError("That code is invalid or expired. Check it or request a new one."); return; }
        enterAccount(); return;
      }
      if (method === "password") {
        const result = await auth.signInWithPassword({ email: address, password });
        if (result.error || !result.data.session) { setError(result.error?.code === "invalid_credentials" ? "The email or password is incorrect. Try again or reset your password." : passwordAuthError(result.error?.code)); return; }
        enterAccount(); return;
      }
      if (cooldown > 0) { setError("Please wait for the resend countdown before requesting another email."); return; }
      let result;
      if (method === "signup") {
        if (resend) result = await auth.resend({ type: "signup", email: address });
        else result = await auth.signUp({ email: address, password: validateNewPassword(password, confirmation) });
      } else if (method === "reset") result = await auth.resetPasswordForEmail(address);
      else result = await auth.signInWithOtp({ email: address, options: { shouldCreateUser: true } });
      if (result.error) { setError(passwordAuthError(result.error.code)); return; }
      setSent(true); setCooldown(60); setPassword(""); setConfirmation("");
    } catch (failure) { setError(failure instanceof Error && (failure.message.startsWith("Use at least") || failure.message === "The passwords do not match.") ? failure.message : "Sign-in is temporarily unavailable. Your email address is still here."); }
    finally { busy.current = false; setPending(false); }
  }
  return <AccountEntry verifying={sent} method={method}>
    {!sent && <div className="signin-methods" role="group" aria-label="Sign-in options"><button type="button" disabled={pending} aria-pressed={method === "password"} onClick={() => changeMethod("password")}>Password</button><button type="button" disabled={pending} aria-pressed={method === "code"} onClick={() => changeMethod("code")}>Email code</button></div>}
    <form method="post" className="signin-form" aria-label={method === "code" ? "Email sign-in" : method === "signup" ? "Create account" : method === "reset" ? "Password recovery" : "Password sign-in"} onSubmit={event => { event.preventDefault(); if (!disabled) void submit(); }}>
      <fieldset disabled={disabled} className="signin-fields">
        <label className="field">Email address<span className="signin-input"><Icon name="mail" size={19}/><input name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} value={email} readOnly={sent} onChange={event => setEmail(event.target.value)}/></span></label>
        {!sent && (method === "password" || method === "signup") && <PasswordInput label="Password" value={password} onChange={setPassword} autoComplete={method === "signup" ? "new-password" : "current-password"} minimum={method === "signup"}/>}
        {!sent && method === "signup" && <><PasswordInput label="Confirm new password" value={confirmation} onChange={setConfirmation} autoComplete="new-password" minimum/><p className="signin-help">At least 12 characters.</p></>}
        {!sent && needsEmail && cooldown > 0 && <p className="signin-help" role="status">Please wait {cooldown}s before requesting another email.</p>}
        {sent && <label className="field">Six-digit code<input name="code" className="signin-code" value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" placeholder="000000" required autoFocus/></label>}
        <button className="button signin-submit" disabled={sent && code.length !== 6 || !sent && needsEmail && cooldown > 0}><span>{pending ? "Please wait…" : sent ? "Verify and continue" : method === "password" ? "Sign in" : method === "signup" ? "Create account" : method === "reset" ? "Send recovery code" : "Send sign-in code"}</span><Icon name="arrow" size={19}/></button>
      </fieldset>
      {needsEmail && !enabled && <p role="status" className="signin-preview">Email codes are temporarily unavailable. Password sign-in is still available.</p>}
      {sent && <div className="signin-actions"><button type="button" disabled={pending || cooldown > 0 || !enabled} onClick={() => void submit(true)}>{cooldown ? `Resend in ${cooldown}s` : "Resend code"}</button><button type="button" disabled={pending} onClick={() => { setSent(false); setCode(""); setError(""); }}>Change email</button></div>}
      {error && <p role="alert" className="error">{error}</p>}
    </form>
    <div className="signin-account-actions">{method !== "password" && <button type="button" disabled={pending} onClick={() => changeMethod("password")}>Sign in with password</button>}{method === "signup" && <button type="button" disabled={pending} onClick={() => changeMethod("code")}>Use email sign-in instead</button>}{method === "password" && <><button type="button" disabled={pending} onClick={() => changeMethod("reset")}>Forgot password?</button><button type="button" disabled={pending} onClick={() => changeMethod("signup")}>Create an account</button></>}</div>
    {returnTo.startsWith("/admin") && <p className="signin-staff-note"><Icon name="lock" size={15}/>Staff access also requires authenticator verification.</p>}
  </AccountEntry>;
}
