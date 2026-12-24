import { readFile } from "node:fs/promises";
import { query } from "./supabase-management.mjs";
try {
  await query("begin; set local lock_timeout='5s';" + await readFile(new URL("../supabase/verify_announcements.sql", import.meta.url), "utf8") + ";rollback;", { readOnly: false });
  console.log("Announcement permissions, MFA, revocation, replay, concurrency, safe links, images, schedules and public projection passed. All synthetic changes rolled back.");
} catch (error) { console.error(error.message); process.exitCode = 1; }
