import nextEnv from "@next/env";
import pg from "pg";
import { fileURLToPath } from "node:url";

nextEnv.loadEnvConfig(fileURLToPath(new URL("../", import.meta.url)), true, {
  info() {},
  error() {},
});

let client;
try {
  const ref = process.env.SUPABASE_PROJECT_REF;
  if (!ref || !/^[a-z0-9-]+$/.test(ref)) {
    throw new Error("Set the approved development SUPABASE_PROJECT_REF first.");
  }
  if (!["local", "preview"].includes(process.env.APP_ENV ?? "local") ||
      ref === process.env.PRODUCTION_SUPABASE_PROJECT_REF) {
    throw new Error("This inspection command is restricted to development projects.");
  }
  const schemaQuery = `
    select schemaname, tablename, rowsecurity
    from pg_tables
    where schemaname in ('public', 'supabase_migrations')
    order by schemaname, tablename
  `;
  const token = process.env.SUPABASE_ACCESS_TOKEN?.trim();
  if (token && !/replace-with/i.test(token)) {
    const response = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: schemaQuery, read_only: true }),
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Management API inspection failed (HTTP ${response.status}). Check the token's project scope and Database permission.`);
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error("Management API returned an unexpected schema response.");
    console.log("Development schema inspected through the HTTPS Management API. No records changed.");
    console.table(rows.map(({ schemaname, tablename, rowsecurity }) => ({ schemaname, tablename, rowsecurity })));
  } else {
  const value = process.env.DATABASE_URL;
  if (!value || /\[YOUR|YOUR_PASSWORD|replace-with/i.test(value)) {
    throw new Error("DATABASE_URL is missing or still contains a placeholder.");
  }
  let url;
  try { url = new URL(value); }
  catch { throw new Error("DATABASE_URL must be a valid PostgreSQL URI."); }
  const user = decodeURIComponent(url.username);
  const password = decodeURIComponent(url.password);
  const direct = url.hostname === `db.${ref}.supabase.co` && user === "postgres";
  const pooled = url.hostname.endsWith(".pooler.supabase.com") && user === `postgres.${ref}`;
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      (!direct && !pooled) || url.pathname !== "/postgres" ||
      (url.port && url.port !== "5432") || !password) {
    throw new Error("Use the approved project's direct or Session pooler URI on port 5432, including its password.");
  }
  client = new pg.Client({
    host: url.hostname,
    port: 5432,
    user,
    password,
    database: "postgres",
    ssl: { rejectUnauthorized: true, ...(process.env.SUPABASE_DB_CA_CERT ? { ca: process.env.SUPABASE_DB_CA_CERT } : {}) },
    connectionTimeoutMillis: 10000,
    query_timeout: 10000,
    application_name: "f2labs-development-schema-check",
  });
  await client.connect();
  await client.query("begin read only");
  const { rows } = await client.query(schemaQuery);
  await client.query("rollback");
  console.log("Development database connected over verified TLS. No records changed.");
  console.table(rows);
  }
} catch (error) {
  if (error.code) {
    // Driver messages can include connection details; only log the error code.
    const code = /^[A-Z0-9_]+$/.test(error.code) ? error.code : "DATABASE_ERROR";
    console.error(`Database inspection failed (${code}).`);
    if (["ENOTFOUND", "ENETUNREACH", "ENODATA"].includes(code)) {
      console.error("For an IPv4 network, use Connect > Session pooler and copy its exact hostname and username.");
    }
    if (code === "ECONNRESET") console.error("The connection was reset. If PostgreSQL connections are unavailable, configure a project-scoped SUPABASE_ACCESS_TOKEN for HTTPS inspection.");
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
} finally {
  if (client) await client.end().catch(() => {});
}
