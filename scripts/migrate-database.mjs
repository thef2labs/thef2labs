import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { root, query, sqlLiteral } from "./supabase-management.mjs";
import { join } from "node:path";

try {
  const files = (await readdir(join(root, "supabase/migrations"))).filter(name => /^\d{14}_[a-z0-9_]+\.sql$/.test(name)).sort();
  const migrations = await Promise.all(files.map(async name => {
    const sql = await readFile(join(root, "supabase/migrations", name), "utf8");
    return { name, sql, checksum: createHash("sha256").update(sql).digest("hex") };
  }));
  const setup = `
    create schema if not exists private;
    revoke create on schema private from public, anon, authenticated;
    create table if not exists private.app_migrations (
      name text primary key, checksum text not null, applied_at timestamptz not null default now()
    );
    revoke all on private.app_migrations from public, anon, authenticated, service_role;
  `;
  const blocks = migrations.map(({ name, sql, checksum }, index) => `
    do $apply_${index}$
    begin
      if exists (select 1 from private.app_migrations where name = ${sqlLiteral(name)}) then
        if not exists (select 1 from private.app_migrations where name = ${sqlLiteral(name)} and checksum = ${sqlLiteral(checksum)}) then
          raise exception 'Applied migration checksum mismatch';
        end if;
      else
        execute ${sqlLiteral(sql)};
        insert into private.app_migrations(name, checksum) values (${sqlLiteral(name)}, ${sqlLiteral(checksum)});
      end if;
    end;
    $apply_${index}$;
  `).join("\n");
  if (process.argv.includes("--validate")) {
    await query(`begin; select pg_advisory_xact_lock(26221222); ${setup} ${blocks} rollback;`, { readOnly: false });
    console.log("All migration SQL validated in a rolled-back transaction. No schema changes retained.");
  } else if (!process.argv.includes("--apply")) {
    console.log("Development migrations (no writes; pass --apply to apply):");
    migrations.forEach(({ name }) => console.log(name));
  } else {
    // One request and transaction: lock, apply all missing migrations, record them.
    // A failed SQL statement rolls the transaction back; uncertain responses need inspection.
    await query(`begin; select pg_advisory_xact_lock(26221222); ${setup} ${blocks} commit;`, { readOnly: false });
    console.table(await query("select name, applied_at from private.app_migrations order by name"));
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
