"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { MAX_MODEL_BYTES, modelFormat, modelSize, type ModelMetadata, type ModelUnits, type PrintMesh } from "@/lib/print-model";
import styles from "./print-model.module.css";
const Viewer = dynamic(() => import("./print-model-viewer"), { loading: () => <p>Opening model preview…</p> });
export type PrintAttachment = { file: File; metadata: ModelMetadata; mesh: PrintMesh; selectionId: string };
export type ModelState = "empty" | "loading" | "invalid" | "ready";

export function PrintModelUpload({ disabled, onChange }: { disabled: boolean; onChange: (value: PrintAttachment | null, state: ModelState) => void }) {
  const input = useRef<HTMLInputElement>(null), worker = useRef<Worker | null>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null), generation = useRef(0);
  const [attachment, setAttachment] = useState<PrintAttachment | null>(null), [message, setMessage] = useState(""), [hasFile, setHasFile] = useState(false);
  function stop() { worker.current?.terminate(); worker.current = null; if (timer.current) clearTimeout(timer.current); }
  useEffect(() => () => { generation.current++; worker.current?.terminate(); if (timer.current) clearTimeout(timer.current); }, []);
  async function choose(file?: File) {
    stop(); const id = ++generation.current; setAttachment(null); setHasFile(!!file); setMessage(""); onChange(null, file ? "loading" : "empty");
    if (!file) return;
    setMessage("Reading your model…");
    try {
      const format = modelFormat(file.name);
      if (!file.size || file.size > MAX_MODEL_BYTES) throw Error("Choose a model up to 20 MB.");
      const buffer = await file.arrayBuffer(), hash = await crypto.subtle.digest("SHA-256", buffer);
      if (id !== generation.current) return;
      const sha256 = [...new Uint8Array(hash)].map(value => value.toString(16).padStart(2, "0")).join("");
      const parser = new Worker(new URL("../workers/print-model.worker.ts", import.meta.url), { type: "module" }); worker.current = parser;
      const fail = (text: string) => { if (id !== generation.current) return; stop(); setMessage(text); onChange(null, "invalid"); };
      timer.current = setTimeout(() => fail("This model is taking too long to read. Export a simpler mesh and try again."), 12000);
      parser.onerror = () => fail("The model preview could not be opened. Try exporting the file again.");
      parser.onmessage = (event: MessageEvent<{ mesh?: PrintMesh; error?: string }>) => {
        if (id !== generation.current) return;
        if (!event.data.mesh) { fail(event.data.error ?? "This model could not be read."); return; }
        stop(); const value: PrintAttachment = { file, metadata: { name: file.name, format, bytes: file.size, sha256, units: "mm" }, mesh: event.data.mesh, selectionId: crypto.randomUUID() };
        setAttachment(value); setMessage(""); onChange(value, "ready");
      };
      parser.postMessage({ bytes: buffer, format }, [buffer]);
    } catch (error) { if (id === generation.current) { setMessage(error instanceof Error ? error.message : "Choose the model file again."); onChange(null, "invalid"); } }
  }
  return <section className={styles.upload} aria-label="Optional print model">
    <div className={styles.uploadHeading}><strong>Model file <span>Optional</span></strong><p>STL or OBJ · Up to 20 MB · 150,000 triangles</p></div>
    <input ref={input} aria-label="Model file (optional)" type="file" accept=".stl,.obj" disabled={disabled} onChange={event => void choose(event.target.files?.[0])}/>
    {message && <p role="status" className={styles.fileMessage}>{message}</p>}
    {hasFile && <button type="button" className={styles.remove} disabled={disabled} onClick={() => { if (input.current) input.current.value = ""; void choose(); }}>Remove file</button>}
    {attachment && <><div className={styles.fileInfo}><div><strong>{attachment.metadata.name}</strong><span>{(attachment.file.size / 1024 / 1024).toFixed(2)} MB · {attachment.mesh.triangles.toLocaleString("en-IN")} triangles</span></div><label>Model units<select aria-label="Model units" disabled={disabled} value={attachment.metadata.units} onChange={event => { const value = { ...attachment, metadata: { ...attachment.metadata, units: event.target.value as ModelUnits } }; setAttachment(value); onChange(value, "ready"); }}><option value="mm">Millimetres (mm)</option><option value="cm">Centimetres (cm)</option><option value="in">Inches (in)</option></select></label></div><Viewer mesh={attachment.mesh}/><p className={styles.dimensions}>{modelSize(attachment.mesh.dimensions, attachment.metadata.units)} <span>· Confirm the model units before sending.</span></p></>}
    <p className={styles.privacy}>Your file is shared privately with F2 Labs. Geometry preview only; printability and price are reviewed by the team.</p>
  </section>;
}
