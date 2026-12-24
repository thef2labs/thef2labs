"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@/lib/admin/types";
import type { StaffDirectory, StaffMember, StaffInvitation } from "@/lib/admin/staff-types";
import { useHydrated } from "@/lib/use-hydrated";
import { Heading, Panel, when } from "./operations-ui";
import { RefreshOverview } from "./refresh-overview";

type Change = { action: "invite" | "role" | "revoke" | "cancel_invite"; id?: string; email?: string; role?: Role; version?: number };
type Mutate = (change: Change, message: string) => Promise<boolean>;
const roleNames: Record<Role, string> = { owner: "Owner", manager: "Manager", support: "Support" };
const roles = <><option value="support">Support</option><option value="manager">Manager</option><option value="owner">Owner</option></>;

function MemberCard({ member, self, disabled, mutate }: { member: StaffMember; self: boolean; disabled: boolean; mutate: Mutate }) {
  const [role, setRole] = useState(member.role), [confirming, setConfirming] = useState(false);
  return <article className="staff-card" aria-label={`Staff member ${member.email}`}>
    <div className="staff-identity"><strong>{member.name.trim() || member.email}</strong>{member.name.trim() && <span>{member.email}</span>}{self && <small>You · {roleNames[member.role]}</small>}</div>
    {!self && <form className="staff-member-controls" aria-label={`Manage ${member.email}`} onSubmit={event => { event.preventDefault(); void mutate({ action: "role", id: member.id, version: member.version, role }, "Role updated."); }}><fieldset disabled={disabled}>
      <label>Role<select aria-label={`Role for ${member.email}`} value={role} onChange={event => setRole(event.target.value as Role)}>{roles}</select></label>
      <div className="staff-actions"><button className="admin-button admin-button-secondary" disabled={role === member.role}>Save role</button><button type="button" className="admin-button staff-remove" onClick={() => setConfirming(true)}>Remove</button></div>
    </fieldset></form>}
    {confirming && <div className="staff-confirm" role="group" aria-label={`Remove ${member.email}`}><p>Remove staff access? Their customer account stays.</p><div className="staff-actions"><button type="button" className="admin-button staff-remove" disabled={disabled} onClick={() => void mutate({ action: "revoke", id: member.id, version: member.version }, "Staff access removed.")}>Remove access</button><button type="button" className="admin-button admin-button-secondary" disabled={disabled} onClick={() => setConfirming(false)}>Cancel</button></div></div>}
  </article>;
}

function InvitationCard({ invitation, disabled, mutate }: { invitation: StaffInvitation; disabled: boolean; mutate: Mutate }) {
  const [confirming, setConfirming] = useState(false);
  return <article className="staff-card" aria-label={`Invitation ${invitation.email}`}>
    <div className="staff-identity"><strong>{invitation.email}</strong><span>{roleNames[invitation.role]} · {invitation.expired ? "Expired" : `Expires ${when(invitation.expiresAt)} IST`}</span></div>
    <div className="staff-actions">{invitation.expired && <button type="button" className="admin-button admin-button-secondary" disabled={disabled} onClick={() => void mutate({ action: "invite", email: invitation.email, role: invitation.role }, "Invitation renewed for 7 days.")}>Renew</button>}<button type="button" className="admin-button admin-button-secondary" disabled={disabled} onClick={() => setConfirming(true)}>Cancel invitation</button></div>
    {confirming && <div className="staff-confirm" role="group" aria-label={`Cancel invitation ${invitation.email}`}><p>Cancel this invitation?</p><div className="staff-actions"><button type="button" className="admin-button staff-remove" disabled={disabled} onClick={() => void mutate({ action: "cancel_invite", id: invitation.id, version: invitation.version }, "Invitation cancelled.")}>Confirm cancellation</button><button type="button" className="admin-button admin-button-secondary" disabled={disabled} onClick={() => setConfirming(false)}>Keep invitation</button></div></div>}
  </article>;
}

export function StaffManager({ directory, currentUserId }: { directory: StaffDirectory; currentUserId: string }) {
  const router = useRouter(), hydrated = useHydrated(), busy = useRef(false);
  const [pending, setPending] = useState(false), [message, setMessage] = useState(""), [error, setError] = useState(false), [role, setRole] = useState<Role>("support");
  const request = useRef({ fingerprint: "", id: "" });
  const disabled = !hydrated || pending;
  const mutate: Mutate = async (change, success) => {
    if (!hydrated || busy.current) return false;
    busy.current = true; setPending(true); setMessage(""); setError(false);
    const fingerprint = JSON.stringify(change);
    if (request.current.fingerprint !== fingerprint) request.current = { fingerprint, id: crypto.randomUUID() };
    try {
      const response = await fetch("/api/admin/staff", { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", body: JSON.stringify({ ...change, requestId: request.current.id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "The change could not be saved. Try again.");
      request.current = { fingerprint: "", id: "" };
      setMessage(change.action === "invite" ? result.status === "active" ? "Staff added. They can sign in at /admin." : "Invitation saved. Ask them to sign up or sign in at /admin." : success);
      router.refresh(); return true;
    } catch (failure) { setError(true); setMessage(failure instanceof Error ? failure.message : "The change could not be saved. Try again."); return false; }
    finally { busy.current = false; setPending(false); }
  };
  return <div className="staff-manager">
    <Heading title="Staff & access" action={<RefreshOverview/>}/>
    {message && <p className={`staff-feedback ${error ? "is-error" : ""}`} role={error ? "alert" : "status"}>{message}</p>}
    <Panel title="Add staff"><form className="staff-add" aria-label="Add staff" method="post" onSubmit={async event => {
      event.preventDefault(); const form = event.currentTarget, fields = new FormData(form);
      if (await mutate({ action: "invite", email: String(fields.get("email") ?? ""), role }, "Staff added.")) { form.reset(); setRole("support"); }
    }}><fieldset disabled={disabled}><label>Email address<input name="email" type="email" required maxLength={254} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="name@example.com"/></label><label>Role<select value={role} onChange={event => setRole(event.target.value as Role)}>{roles}</select></label><button className="admin-button">{pending ? "Saving…" : "Add staff"}</button></fieldset><p className="staff-help">{role === "owner" ? "Owners have full access, including staff and refunds." : role === "manager" ? "Managers handle products, stock and orders." : "Support handles inquiries and order notes."}</p><p className="staff-help">They sign in at /admin with an authenticator. No invitation email is sent.</p></form></Panel>
    <Panel title={`Staff (${directory.members.length})`}><div className="staff-list">{directory.members.map(member => <MemberCard key={`${member.id}:${member.version}`} member={member} self={member.id === currentUserId} disabled={disabled} mutate={mutate}/>)}</div></Panel>
    {directory.invitations.length > 0 && <Panel title={`Pending invitations (${directory.invitations.length})`}><div className="staff-list">{directory.invitations.map(invitation => <InvitationCard key={`${invitation.id}:${invitation.version}`} invitation={invitation} disabled={disabled} mutate={mutate}/>)}</div></Panel>}
  </div>;
}
