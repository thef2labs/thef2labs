"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatInr } from "@/lib/money";
import { modelSize, type ModelFormat, type ModelUnits, type PrintMesh } from "@/lib/print-model";
import type { Database } from "@/lib/supabase/database.types";
const Viewer = dynamic(() => import("../print-model-viewer"), { loading: () => <p>Opening model preview…</p> });
export type InquiryModel = Pick<Database["public"]["Tables"]["custom_print_models"]["Row"], "id" | "file_name" | "format" | "byte_size" | "units" | "dimensions" | "triangles">;
export type InquiryEstimate = Database["public"]["Tables"]["custom_print_estimates"]["Row"];

export function CustomPrintInquiry({ inquiryId, model, estimate, canManage }: { inquiryId: string; model: InquiryModel | null; estimate: InquiryEstimate | null; canManage: boolean }) {
  const [mesh, setMesh] = useState<PrintMesh | null>(null), [show, setShow] = useState(false), [loading, setLoading] = useState(false), [pending, setPending] = useState(false), [message, setMessage] = useState("");
  const [version, setVersion] = useState(estimate?.row_version ?? 0);
  const worker = useRef<Worker | null>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null), busy = useRef(false), router = useRouter();
  useEffect(() => () => { worker.current?.terminate(); if (timer.current) clearTimeout(timer.current); }, []);
  async function preview() {
    if (!model || loading) return;
    if (mesh) { setShow(!show); return; }
    setLoading(true); setMessage("");
    try {
      const response = await fetch(`/api/admin/inquiries/${inquiryId}/model`), result = await response.json();
      if (!response.ok) throw Error(result.error);
      const file = await fetch(result.url); if (!file.ok) throw Error("The private model link expired. Retry the preview.");
      const buffer = await file.arrayBuffer();
      const parser = new Worker(new URL("../../workers/print-model.worker.ts", import.meta.url), { type: "module" }); worker.current = parser;
      const fail = (message: string) => { parser.terminate(); if (timer.current) clearTimeout(timer.current); setMessage(message); setLoading(false); };
      timer.current = setTimeout(() => fail("The model preview timed out. Download it to review it locally."), 12000);
      parser.onerror = () => fail("The model could not be previewed. You can still download it.");
      parser.onmessage = (event: MessageEvent<{ mesh?: PrintMesh; error?: string }>) => { if (!event.data.mesh) { fail(event.data.error ?? "Model preview unavailable."); return; } parser.terminate(); if (timer.current) clearTimeout(timer.current); setMesh(event.data.mesh); setShow(true); setLoading(false); };
      parser.postMessage({ bytes: buffer, format: model.format as ModelFormat }, [buffer]);
    } catch (error) { setMessage(error instanceof Error ? error.message : "The model could not be opened."); setLoading(false); }
  }
  return <section className="print-inquiry-review" aria-label="Custom print review">
    <h3>Print model</h3>
    {model ? <><div className="print-inquiry-file"><div><strong>{model.file_name}</strong><small>{(model.byte_size / 1024 / 1024).toFixed(2)} MB · {model.triangles?.toLocaleString("en-IN")} triangles · Source units: {model.units}</small>{Array.isArray(model.dimensions) && <small>{modelSize(model.dimensions as number[], model.units as ModelUnits)}</small>}</div><div className="actions"><button type="button" className="admin-button admin-button-secondary" disabled={loading} onClick={() => void preview()}>{loading ? "Opening…" : show ? "Hide model preview" : "Preview model"}</button><a className="admin-row-link" href={`/api/admin/inquiries/${inquiryId}/model?download=1`}>Download {model.format.toUpperCase()}</a></div></div>{show && mesh && <Viewer key={model.id} mesh={mesh}/>}<p className="admin-footnote">Geometry preview only. Review scale, wall thickness and printability before quoting.</p></> : <p>No model attached. The customer can still receive an estimate from their brief.</p>}
    <h3>Estimate</h3>
    {canManage ? <form className="admin-form" aria-label="Custom print estimate" onSubmit={async event => {
      event.preventDefault(); if (busy.current) return; busy.current = true; setPending(true); setMessage("");
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      try {
        const response = await fetch(`/api/admin/inquiries/${inquiryId}/estimate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fields, version }) });
        const result = await response.json(); if (!response.ok) throw Error(result.error);
        setVersion(result.estimate.row_version); setMessage("Estimate saved. Contact the customer to share it."); router.refresh();
      } catch (error) { setMessage(error instanceof Error ? error.message : "The estimate could not be saved. Your values are still here."); }
      finally { busy.current = false; setPending(false); }
    }}><fieldset disabled={pending}><div className="admin-form-row"><label>Estimate · INR<input name="amount" inputMode="decimal" required pattern="[0-9]+(\.[0-9]{1,2})?" defaultValue={estimate ? (estimate.amount_paise / 100).toFixed(2) : ""} placeholder="e.g. 850.00"/></label><label>Estimated lead time<input name="leadTime" required maxLength={200} defaultValue={estimate?.lead_time ?? ""} placeholder="e.g. 3–5 working days"/></label></div><label>Estimate notes<textarea name="notes" maxLength={2000} rows={3} defaultValue={estimate?.notes ?? ""} placeholder="Material, quantity, finishing, delivery or tax assumptions"/></label><button className="admin-button">{pending ? "Saving…" : "Save estimate"}</button></fieldset><small>Saved for your team. Contact the customer directly to share the estimate.</small></form> : estimate ? <div className="print-estimate-summary"><strong>{formatInr(estimate.amount_paise)}</strong><p>{estimate.lead_time}</p><p>{estimate.notes}</p></div> : <p>An Owner or Manager can save the estimate after review.</p>}
    {message && <p role="status" className="op-feedback">{message}</p>}
  </section>;
}
