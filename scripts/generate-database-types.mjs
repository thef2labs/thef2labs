import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { root, managementConfig } from "./supabase-management.mjs";
try {
  const { ref, token } = managementConfig();
  const response = await fetch(`https://api.supabase.com/v1/projects/${ref}/types/typescript?included_schemas=public`, { headers: { Authorization: `Bearer ${token}` }, redirect: "error", signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Database type generation failed (HTTP ${response.status}).`);
  const result = await response.json();
  if (typeof result.types !== "string") throw new Error("Type generation returned an unexpected response.");
  await writeFile(join(root, "src/lib/supabase/database.types.ts"), result.types);
  console.log("Generated src/lib/supabase/database.types.ts from the development schema; no records or credentials included.");
} catch (error) { console.error(error.message); process.exitCode = 1; }
