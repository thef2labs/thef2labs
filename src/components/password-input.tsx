"use client";
import { useId, useState } from "react";

export function PasswordInput({ label, value, onChange, autoComplete, minimum = false }: { label: string; value: string; onChange: (value: string) => void; autoComplete: "current-password" | "new-password"; minimum?: boolean }) {
  const [visible, setVisible] = useState(false), id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label><div className="signin-password"><input id={id} name={autoComplete === "current-password" ? "password" : label === "Confirm new password" ? "confirmation" : "new-password"} type={visible ? "text" : "password"} value={value} onChange={event => onChange(event.target.value)} autoComplete={autoComplete} minLength={minimum ? 12 : 1} maxLength={minimum ? 72 : 256} required spellCheck={false} autoCapitalize="none"/><button type="button" aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"}</button></div></div>;
}
