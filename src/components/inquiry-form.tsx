"use client";
import { useHydrated } from "@/lib/use-hydrated";
import { useEffect, useRef, useState } from "react";
import { useStore } from "./store-provider";
import { useSubmissionKey } from "@/lib/use-submission-key";
import { PrintModelUpload, type PrintAttachment, type ModelState } from "./print-model-upload";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
export const useCases = ["Corporate gifting", "Studio setup", "Reselling", "Event or activation"];
export function InquiryForm({ bulk = false, topic = "general", initialUseCase = "Corporate gifting", initialSubject = "" }: { bulk?: boolean; topic?: string; initialUseCase?: string; initialSubject?: string }) {
  const { mode } = useStore(); const submissionKey = useSubmissionKey(); const hydrated = useHydrated(); const [useCase, setUseCase] = useState(initialUseCase); const [status, setStatus] = useState(""); const [pending, setPending] = useState(false);
  const [today, setToday] = useState("");
  const busy = useRef(false);
  const [attachment, setAttachment] = useState<PrintAttachment | null>(null), [modelState, setModelState] = useState<ModelState>("empty"), [stage, setStage] = useState("");
  useEffect(() => { const frame = requestAnimationFrame(() => setToday(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()))); return () => cancelAnimationFrame(frame); }, []);
  return <form method="post" className="form-grid" onSubmit={async event => {
    event.preventDefault(); if (busy.current || modelState === "loading" || modelState === "invalid") return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (bulk && data.neededBy && String(data.neededBy) < today) { setStatus("Choose today or a future requested date."); return; }
    busy.current = true; setPending(true); setStatus(""); setStage("Submitting…");
    try {
      const payload = { ...data, type: bulk ? "bulk" : "contact", topic, useCase };
      const key = submissionKey(attachment ? { ...payload, model: attachment.metadata, selection: attachment.selectionId } : payload);
      let modelId: string | undefined;
      if (attachment && mode === "connected") {
        setStage("Preparing model…");
        const prepared = await fetch("/api/custom-print/models/prepare", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, model: attachment.metadata, submissionKey: key }) });
        const upload = await prepared.json(); if (!prepared.ok) throw Error(upload.error || "The model upload could not be prepared.");
        modelId = upload.id;
        if (!upload.uploaded) {
          setStage("Uploading model…");
          // On a lost response the immutable upload may already exist; completion
          // checks the actual stored bytes before allowing an inquiry attachment.
          await createBrowserSupabaseClient().storage.from("custom-print-models").uploadToSignedUrl(upload.path, upload.token, attachment.file, { contentType: "application/octet-stream", cacheControl: "0" });
          setStage("Checking model…");
          const complete = await fetch("/api/custom-print/models/complete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: modelId, submissionKey: key }) });
          const confirmed = await complete.json(); if (!complete.ok) throw Error(confirmed.error || "The uploaded model could not be verified.");
        }
      }
      setStage("Sending enquiry…");
      const response = await fetch(mode === "fixture" ? "/api/demo" : "/api/forms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, submissionKey: key, ...(modelId ? { modelId } : {}) }) });
      const result = await response.json(); if (!response.ok) throw Error(result.error); setStatus(result.message);
    } catch (error) { setStatus(error instanceof Error ? error.message : "Unable to submit. Your brief and model are still here; please retry."); }
    finally { busy.current = false; setPending(false); setStage(""); }
  }}>
    {(mode === "fixture" || topic !== "custom-print") && <div className="demo-panel">{mode === "fixture" ? "Preview form: no inquiry is sent or stored." : "Your inquiry will be saved for the F2 Labs team. Requested dates remain subject to review."}</div>}<div className="honeypot" aria-hidden="true"><label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
    <fieldset className="form-grid" disabled={pending} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
    <div className="form-grid two"><label className="field">Your name<input name="name" autoComplete="name" required maxLength={100}/></label>{bulk ? <label className="field">Company or organization<input name="company" autoComplete="organization" required maxLength={150}/></label> : <label className="field">Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>}</div>
    {bulk && <div className="form-grid two"><label className="field">Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label><label className="field">Phone <small>Optional</small><input name="phone" type="tel" autoComplete="tel" maxLength={30}/></label></div>}
    {bulk ? <><div><span className="field">What’s it for?</span><div className="option-buttons" role="group" aria-label="Inquiry use case">{useCases.map(u => <button type="button" key={u} className="option-button" aria-pressed={u === useCase} onClick={() => setUseCase(u)}>{u}</button>)}</div></div><div className="form-grid two"><label className="field">Quantity<input name="quantity" type="number" min={1} step={1} required placeholder="e.g. 150"/></label><label className="field">Requested date <small>Optional, subject to confirmation</small><input name="neededBy" type="date" min={today}/></label></div></> : <label className="field">Subject<input name="subject" key={`${topic}:${initialSubject}`} defaultValue={initialSubject || (topic === "custom-print" ? "A custom print idea" : "")} required maxLength={160}/></label>}
    <label className="field">{bulk ? "Your brief" : "Message"}{topic === "custom-print" && <small>Tell us the intended use, dimensions, preferred material, quantity, and timing if you know them.</small>}<textarea aria-label={bulk ? "Your brief" : "Message"} name="message" required maxLength={5000} rows={6}/></label>
    {topic === "custom-print" && !bulk && <PrintModelUpload disabled={pending || !hydrated} onChange={(value, state) => { setAttachment(value); setModelState(state); }}/>}</fieldset><button className="button orange full" disabled={pending || !hydrated || modelState === "loading" || modelState === "invalid"}>{pending ? stage : bulk ? "Send inquiry" : topic === "custom-print" ? "Request an estimate" : "Send message"}</button><p role="status" className="form-message">{status}</p>{topic !== "custom-print" && <p className="form-subtitle">Every idea starts with a conversation. Requested dates are not production commitments.</p>}
  </form>;
}
