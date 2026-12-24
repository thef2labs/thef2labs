"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./icon";
import styles from "./saved-addresses.module.css";

export type Address = { id: string; label: string; recipient_name: string; phone: string; address_line_1: string; address_line_2: string | null; city: string; region: string; postal_code: string };

const fields = [
  { name: "recipient_name", label: "Recipient name", complete: "name", placeholder: "Full name", max: 120 },
  { name: "phone", label: "Mobile number", complete: "tel-national", placeholder: "10-digit Indian number", max: 10 },
  { name: "address_line_1", label: "Street address", complete: "address-line1", placeholder: "House / flat number, building and street", max: 200, wide: true },
  { name: "address_line_2", label: "Area or landmark (optional)", complete: "address-line2", placeholder: "Apartment, locality or nearby landmark", max: 200, wide: true },
  { name: "city", label: "City", complete: "address-level2", placeholder: "City or town", max: 100 },
  { name: "postal_code", label: "PIN code", complete: "postal-code", placeholder: "6-digit PIN code", max: 6 },
  { name: "region", label: "State", complete: "address-level1", placeholder: "State or union territory", max: 100 },
  { name: "label", label: "Address label", complete: "off", placeholder: "e.g. Home or Work", max: 60 },
] as const;

export function SavedAddresses({ addresses }: { addresses: Address[] }) {
  const [editing, setEditing] = useState<Address | null>(null);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  const formOpen = creating || editing !== null;
  const router = useRouter();

  useEffect(() => { if (formOpen) formHeading.current?.focus(); }, [formOpen, editing?.id]);
  useEffect(() => { if (failed && message) feedback.current?.focus(); }, [failed, message]);

  function openForm(address: Address | null = null) {
    setEditing(address); setCreating(!address); setRemoving(null); setMessage(""); setFailed(false);
  }
  function closeForm() {
    setEditing(null); setCreating(false); setMessage(""); setFailed(false);
    requestAnimationFrame(() => addButton.current?.focus());
  }
  async function send(method: string, data: object) {
    if (busy.current) return false;
    busy.current = true; setPending(true); setMessage(""); setFailed(false);
    try {
      const response = await fetch("/api/account/addresses", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The address could not be saved. Please retry.");
      setMessage(method === "DELETE" ? "Address removed." : "Address saved.");
      setEditing(null); setCreating(false); setRemoving(null);
      pageHeading.current?.focus(); router.refresh(); return true;
    } catch (error) {
      setFailed(true); setMessage(error instanceof Error ? error.message : "The address could not be saved. Please retry."); return false;
    } finally { busy.current = false; setPending(false); }
  }

  const addAction = <button ref={addButton} type="button" className="button" onClick={() => openForm()}><span aria-hidden="true">＋</span>Add an address</button>;

  return <section className={styles.root} aria-labelledby="saved-addresses-title">
    <header className={styles.header}>
      <div><h2 id="saved-addresses-title" ref={pageHeading} tabIndex={-1}>Saved addresses</h2><p>Delivery details, ready for next time.</p></div>
      {addresses.length > 0 && !formOpen && addAction}
    </header>

    {message && <p ref={feedback} tabIndex={-1} role={failed ? "alert" : "status"} className={`${styles.feedback} ${failed ? styles.failure : styles.success}`}>{message}</p>}

    {formOpen ? <form key={editing?.id ?? "new"} className={styles.form} aria-label={editing ? "Edit address" : "Add an address"} onSubmit={async event => {
      event.preventDefault();
      if (busy.current) return;
      await send(editing ? "PATCH" : "POST", { ...Object.fromEntries(new FormData(event.currentTarget)), ...(editing ? { id: editing.id } : {}) });
    }}>
      <h3 className={styles.formTitle} ref={formHeading} tabIndex={-1}>{editing ? "Edit address" : "Add an address"}</h3>
      <p className={styles.formHint}>Delivering within India. Only the landmark is optional.</p>
      <fieldset className={styles.fields} disabled={pending}>
        {fields.map(field => <label key={field.name} className={`field ${styles.field} ${"wide" in field ? styles.wide : ""}`}>
          {field.label}
          <input name={field.name} defaultValue={editing?.[field.name] ?? (field.name === "label" ? "Home" : "")} autoComplete={field.complete} placeholder={field.placeholder}
            required={field.name !== "address_line_2"} maxLength={field.max} type={field.name === "phone" ? "tel" : "text"}
            inputMode={field.name === "phone" ? "tel" : field.name === "postal_code" ? "numeric" : undefined}
            pattern={field.name === "phone" ? "[6-9][0-9]{9}" : field.name === "postal_code" ? "[1-9][0-9]{5}" : undefined}
            title={field.name === "phone" ? "Enter a 10-digit Indian mobile number without +91." : field.name === "postal_code" ? "Enter a valid six-digit Indian PIN code." : undefined}/>
        </label>)}
        <div className={styles.formActions}><button className="button" type="submit">{pending ? "Saving…" : "Save address"}</button><button type="button" className={styles.secondary} onClick={closeForm}>Cancel</button></div>
      </fieldset>
    </form> : addresses.length ? <div className={styles.cards}>{addresses.map(address => <article className={styles.card} key={address.id} aria-label={`${address.label} address`}>
      <div className={styles.cardHeading}><span className={styles.cardIcon}><Icon name="pin" size={19}/></span><h3>{address.label}</h3></div>
      <address><strong>{address.recipient_name}</strong><span>{address.address_line_1}</span>{address.address_line_2 && <span>{address.address_line_2}</span>}<span>{address.city}, {address.region} {address.postal_code}</span><span className={styles.phone}>+91 {address.phone}</span></address>
      <div className={styles.cardActions}><button type="button" disabled={pending} onClick={() => openForm(address)}>Edit address</button><button type="button" id={`remove-${address.id}`} disabled={pending} aria-expanded={removing === address.id} aria-controls={`confirm-${address.id}`} onClick={() => { setRemoving(removing === address.id ? null : address.id); setMessage(""); }}>Remove address</button></div>
      {removing === address.id && <div id={`confirm-${address.id}`} className={styles.confirmation} role="group" aria-label={`Remove ${address.label} address`}><p>Remove this saved address?</p><div><button type="button" disabled={pending} onClick={() => { setRemoving(null); document.getElementById(`remove-${address.id}`)?.focus(); }}>Keep address</button><button type="button" disabled={pending} onClick={() => void send("DELETE", { id: address.id })}>{pending ? "Removing…" : "Yes, remove"}</button></div></div>}
    </article>)}</div> : <div className={styles.empty}>
      <span className={styles.emptyIcon}><Icon name="pin" size={28}/></span><h3>No saved addresses yet</h3><p>Add one now for an easier checkout.</p>{addAction}
    </div>}
  </section>;
}
