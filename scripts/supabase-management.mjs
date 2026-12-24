import nextEnv from "@next/env";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../", import.meta.url));
nextEnv.loadEnvConfig(root, true, { info() {}, error() {} });

export function managementConfig() {
  const ref = process.env.SUPABASE_PROJECT_REF;
  const token = process.env.SUPABASE_ACCESS_TOKEN?.trim();
  if (!ref || !/^[a-z0-9-]+$/.test(ref) || !token || /replace-with/i.test(token)) throw new Error("Configure the development project reference and Management API token.");
  if (!["local", "preview"].includes(process.env.APP_ENV ?? "local") || ref === process.env.PRODUCTION_SUPABASE_PROJECT_REF ||
      process.env.NEXT_PUBLIC_SUPABASE_URL !== `https://${ref}.supabase.co`) throw new Error("Development database identity checks failed.");
  return { ref, token };
}

export async function query(sql, { readOnly = true } = {}) {
  const { ref, token } = managementConfig();
  let response;
  try {
    response = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: sql, read_only: readOnly }),
      redirect: "error", signal: AbortSignal.timeout(45000),
    });
  } catch { throw new Error("Management API connection failed; inspect database state before retrying a write."); }
  if (!response.ok) {
    // Do not print SQL/API error bodies: they can contain customer values.
    throw new Error(`Management API request failed (HTTP ${response.status}); no automatic write retry was attempted.`);
  }
  return response.json();
}

export const sqlLiteral = value => `'${String(value).replaceAll("'", "''")}'`;
