import { readFile } from "node:fs/promises";
import { query } from "./supabase-management.mjs";
try {
  await query("begin; set local lock_timeout='5s';" + await readFile(new URL("../supabase/verify_shipping_threshold.sql", import.meta.url), "utf8") + ";rollback;", { readOnly: false });
  console.log("Shipping boundaries, quantities, server pricing, order snapshots, tax, legacy rules and invalid thresholds passed. All synthetic records rolled back; no provider calls.");
} catch (error) { console.error(error.message); process.exitCode = 1; }
