"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { announcementState, fromIstField, istField, parseAnnouncement, type AnnouncementRecord, type AnnouncementSettings } from "@/lib/announcements";
import { useHydrated } from "@/lib/use-hydrated";
import { Heading, Panel } from "./operations-ui";
import styles from "./announcements-editor.module.css";

export function AnnouncementsEditor({ record }: { record: AnnouncementRecord }) {
  const hydrated = useHydrated();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0), timer = setInterval(tick, 60000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, []);
  const [draft, setDraft] = useState<AnnouncementSettings>(record), [version, setVersion] = useState(record.row_version);
  const [savedEnabled, setSavedEnabled] = useState(record.enabled);
  const [start, setStart] = useState(istField(record.starts_at)), [end, setEnd] = useState(istField(record.ends_at));
  const [pending, setPending] = useState(false), [uploading, setUploading] = useState(false), [message, setMessage] = useState(""), [error, setError] = useState(false), [dirty, setDirty] = useState(false);
  const request = useRef({ fingerprint: "", id: "" }), busy = useRef(false);
  const saved = useRef<AnnouncementSettings>(record);
  const [file, setFile] = useState<File | null>(null), upload = useRef({ file: null as File | null, id: "" });
  function change(fields: Partial<AnnouncementSettings>) { setDraft(current => ({ ...current, ...fields })); setDirty(true); }
  async function save(override?: Partial<AnnouncementSettings>) {
    if (busy.current || !hydrated || uploading) return;
    busy.current = true; setPending(true); setMessage(""); setError(false);
    try {
      const settings = parseAnnouncement(override?.enabled === false ? { ...saved.current, enabled: false } : { ...draft, starts_at: fromIstField(start), ends_at: fromIstField(end), ...override });
      const fingerprint = JSON.stringify({ settings, version });
      if (request.current.fingerprint !== fingerprint) request.current = { fingerprint, id: crypto.randomUUID() };
      const response = await fetch("/api/admin/announcements", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings, version, requestId: request.current.id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Announcement could not be saved.");
      saved.current = settings; setSavedEnabled(settings.enabled); setVersion(result.data.row_version); setDraft(settings); setStart(istField(settings.starts_at)); setEnd(istField(settings.ends_at)); setDirty(false); request.current = { fingerprint: "", id: "" };
      setMessage(settings.enabled ? "Saved. The schedule controls when it appears." : "Announcement switched off.");
    } catch (failure) { setError(true); setMessage(failure instanceof Error ? failure.message : "Saving failed. Your edits are still here."); }
    finally { busy.current = false; setPending(false); }
  }
  async function uploadImage() {
    if (!file || uploading || busy.current || !hydrated) return;
    busy.current = true; setUploading(true); setError(false); setMessage("");
    if (upload.current.file !== file) upload.current = { file, id: crypto.randomUUID() };
    try {
      const form = new FormData(); form.set("file", file); form.set("id", upload.current.id);
      const response = await fetch("/api/admin/announcements/image", { method: "POST", body: form, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Image upload failed.");
      change({ image_id: result.id }); setFile(null); setMessage("Image uploaded. Save the announcement to use it.");
    } catch (failure) { setError(true); setMessage(failure instanceof Error ? failure.message : "Image upload failed."); }
    finally { busy.current = false; setUploading(false); }
  }
  const disabled = !hydrated || pending || uploading;
  const state = now === null ? draft.enabled ? "enabled" : "disabled" : announcementState({ ...draft, starts_at: fromIstField(start), ends_at: fromIstField(end) }, now);
  return <><Heading title="Offers & announcements" action={<span className={styles.status}>{dirty ? "Unsaved changes" : state[0].toUpperCase() + state.slice(1)}</span>}/>
    {message && <p className="op-alert" role={error ? "alert" : "status"}>{message}</p>}
    <div className={styles.grid}><Panel title="Announcement"><form className="admin-form" method="post" onSubmit={event => { event.preventDefault(); void save(); }}><fieldset disabled={disabled}>
      <label>Message<textarea aria-label="Message" value={draft.message} onChange={event => change({ message: event.target.value })} maxLength={160} rows={3} required={draft.enabled} placeholder="A festive note from F2 Labs"/><small>{draft.message.length}/160 characters</small></label>
      <div className="admin-form-row"><label>Link text (optional)<input value={draft.link_label} maxLength={40} placeholder="Shop the collection" onChange={event => change({ link_label: event.target.value })}/></label><label>Link destination<input value={draft.link_path} maxLength={200} placeholder="/collections" onChange={event => change({ link_path: event.target.value })}/></label></div>
      <label>Display as<select value={draft.placement} onChange={event => change({ placement: event.target.value as "bar" | "popup" })}><option value="bar">Announcement bar — recommended</option><option value="popup">Popup — once per campaign</option></select></label>
      <div><strong className={styles.fieldHeading}>Schedule · India time (IST)</strong><div className="admin-form-row"><label>Starts (optional)<input type="datetime-local" value={start} onChange={event => { setStart(event.target.value); setDirty(true); }}/></label><label>Ends (optional)<input type="datetime-local" value={end} onChange={event => { setEnd(event.target.value); setDirty(true); }}/></label></div><small>Leave both empty to show whenever enabled.</small></div>
      <label className="op-inline-check"><input type="checkbox" checked={draft.enabled} onChange={event => change({ enabled: event.target.checked })}/>Enable announcement</label>
      <div className={styles.actions}><button className="admin-button">{pending ? "Saving..." : "Save announcement"}</button><button type="button" className="admin-button admin-button-secondary" disabled={!savedEnabled && !draft.enabled} onClick={() => void save({ enabled: false })}>Turn off</button></div>
    </fieldset><p className="admin-footnote">One campaign at a time. Announcements do not apply discounts to checkout.</p></form>
      <div className={styles.imageEditor}><label className={styles.fieldHeading} htmlFor="announcement-image">Image (optional)</label><input id="announcement-image" type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={event => { setFile(event.target.files?.[0] ?? null); }}/><small>JPEG, PNG or WebP · up to 10 MB. Use imagery you own or have permission to publish.</small><div className={styles.actions}><button type="button" className="admin-button admin-button-secondary" disabled={disabled || !file} onClick={() => void uploadImage()}>{uploading ? "Uploading..." : "Upload image"}</button>{draft.image_id && <button type="button" className="op-text-button" disabled={disabled} onClick={() => change({ image_id: null, image_alt: "" })}>Remove image</button>}</div>{draft.image_id && <label>Image description<input value={draft.image_alt} maxLength={160} disabled={disabled} onChange={event => change({ image_alt: event.target.value })} placeholder="Describe the festive artwork"/></label>}</div>
    </Panel><aside><Panel title="Preview"><div className={styles.preview} data-placement={draft.placement}>{draft.image_id && <Image src={`/api/admin/announcements/image/${draft.image_id}`} alt={draft.image_alt || "Announcement preview"} width={640} height={420} unoptimized/>}<div><p>{draft.message || "Your announcement will appear here."}</p>{draft.link_label && <span className={styles.previewLink}>{draft.link_label} ↗</span>}</div><span aria-hidden="true" className={styles.previewClose}>×</span></div><p className={styles.previewNote}>{draft.placement === "bar" ? "A compact, dismissible strip above the navigation." : "Shown after a short delay, once per browser for each saved campaign."}</p></Panel><p className={styles.note}>Shown on browsing pages. Account, cart and checkout stay focused. Changes reach open pages within about a minute.</p></aside></div>
  </>;
}
