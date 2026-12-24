import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { root, query } from "./supabase-management.mjs";
try {
  let pending = "";
  if (process.argv.includes("--pending")) {
    for (const name of (await readdir(join(root, "supabase/migrations"))).filter(name => /^202612230[3-6]0000_.*\.sql$/.test(name)).sort()) pending += await readFile(join(root, "supabase/migrations", name), "utf8") + "\n";
  }
  await query("begin;" + pending + await readFile(join(root, "supabase/verify_checkout.sql"), "utf8") + ";rollback;", { readOnly: false });
  console.log("Checkout database policies, snapshots, idempotency, stock and payment lifecycle checks passed. All synthetic records were rolled back.");
} catch (error) { console.error(error.message); process.exitCode = 1; }
