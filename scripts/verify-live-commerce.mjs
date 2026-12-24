import { readFile } from "node:fs/promises";
import { query } from "./supabase-management.mjs";
try {
  const pending = process.argv.includes("--pending") ? await readFile(new URL("../supabase/migrations/20261224010000_live_commerce.sql", import.meta.url), "utf8") : "";
  const checks = await readFile(new URL("../supabase/verify_live_commerce.sql", import.meta.url), "utf8");
  await query(`begin; set local lock_timeout='5s'; ${pending}\n${checks}\nrollback;`, { readOnly: false });
  console.log("Live/test database isolation, captures, stock, refund idempotency, reporting and permissions passed. All synthetic records rolled back; no provider requests.");
} catch (error) { console.error(error.message); process.exitCode = 1; }
