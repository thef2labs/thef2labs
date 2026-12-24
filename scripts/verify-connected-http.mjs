import { randomUUID } from "node:crypto";
import { query, sqlLiteral } from "./supabase-management.mjs";

const origin = "http://127.0.0.1:3100";
const submissionKey = randomUUID();
let wrote = false;
const headers = { "Content-Type": "application/json", Origin: origin };
async function post(path, body, expected, extraHeaders = {}) {
  const response = await fetch(origin + path, { method: "POST", headers: { ...headers, ...extraHeaders }, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) });
  if (response.status !== expected) throw new Error(`Connected HTTP check failed: ${path} returned ${response.status}; expected ${expected}.`);
  return response;
}
try {
  const search = await fetch(origin + "/api/search?q=stand", { signal: AbortSignal.timeout(25000) });
  if (!search.ok || !Array.isArray((await search.json()).products)) throw new Error("Connected search failed.");
  for (const [path, status] of [["/api/account/addresses", 401], ["/api/admin-preview", 404]]) {
    const response = await fetch(origin + path, { signal: AbortSignal.timeout(15000) });
    if (response.status !== status) throw new Error(`Private endpoint boundary failed: ${path}.`);
  }
  await post("/api/admin/operations", { kind: "product", id: randomUUID() }, 401);
  await post("/api/forms", {}, 403, { Origin: "https://untrusted.invalid" });
  await post("/api/forms", { email: "check@f2labs.invalid", type: "newsletter", consent: true, website: "bot" }, 400);
  await post("/api/forms", { message: "x".repeat(13000) }, 413);
  if (process.argv.includes("--write-inquiry")) {
    const payload = { type: "contact", name: "Development verification", email: "integration-check@f2labs.invalid", subject: "Synthetic development check", message: "Synthetic check removed after verification.", submissionKey };
    wrote = true;
    await post("/api/forms", payload, 200);
    await post("/api/forms", payload, 200);
    const [result] = await query(`select count(*)::int as records from public.inquiries where submission_key=${sqlLiteral(submissionKey)}::uuid`);
    if (result.records !== 1) throw new Error("Committed form retry was not idempotent.");
    console.log("A real HTTP submission committed exactly one development inquiry across two identical requests.");
  }
  console.log("Connected search, anonymous denials, anti-forgery, honeypot and payload-size checks passed. No emails or payments were sent.");
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally {
  if (wrote) {
    try {
      await query(`begin; delete from public.inquiries where submission_key=${sqlLiteral(submissionKey)}::uuid; delete from private.form_submissions where id=${sqlLiteral(submissionKey)}::uuid; commit;`, { readOnly: false });
      console.log("Removed only this run's synthetic inquiry and submission receipt.");
    } catch { console.error("Synthetic inquiry cleanup failed; inspect the development verification entry before rerunning."); process.exitCode = 1; }
  }
}
