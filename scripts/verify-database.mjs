import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { root, query } from "./supabase-management.mjs";

try {
  console.table(await query(await readFile(join(root, "supabase/verify_accounts.sql"), "utf8"), { readOnly: false }));
} catch (error) { console.error(error.message); process.exitCode = 1; }
