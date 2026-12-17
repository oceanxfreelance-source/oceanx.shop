/**
 * Applies supabase/migrations/*.sql to the database before each Vercel build,
 * so a fresh Supabase project (e.g. from Vercel's Supabase integration) is set
 * up automatically. Each file runs once, in order, inside a transaction, and
 * is recorded in public._oceanx_migrations.
 *
 * Uses POSTGRES_URL_NON_POOLING (set by the Vercel Supabase integration) or
 * DATABASE_URL. With neither set (e.g. local builds) it does nothing.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const url = process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL;
if (!url) {
  console.log("[migrate] No POSTGRES_URL_NON_POOLING or DATABASE_URL set; skipping database migrations.");
  process.exit(0);
}

// node-pg treats sslmode=require as full verification, which Supabase's
// certificate chain doesn't satisfy by default; keep TLS on, without CA pinning.
const conn = new URL(url);
conn.searchParams.delete("sslmode");
conn.searchParams.delete("supa");
const isLocal = ["localhost", "127.0.0.1"].includes(conn.hostname);
const client = new pg.Client({ connectionString: conn.toString(), ssl: isLocal ? false : { rejectUnauthorized: false } });

const dir = path.join(process.cwd(), "supabase", "migrations");
const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

await client.connect();
try {
  const { rows: reg } = await client.query("select to_regclass('public._oceanx_migrations') is not null as present");
  let applied = new Set();
  if (reg[0].present) {
    const { rows } = await client.query("select name from public._oceanx_migrations");
    applied = new Set(rows.map((r) => r.name));
  }

  if (applied.size === 0) {
    const { rows: tables } = await client.query(
      "select table_name from information_schema.tables where table_schema = 'public' and table_name <> '_oceanx_migrations'",
    );
    const names = new Set(tables.map((t) => t.table_name));
    const ours = ["profiles", "products", "orders", "ai_employees", "product_categories"].every((t) => names.has(t));
    if (ours) {
      // OceanX schema set up by hand (SQL editor) before this script existed.
      await client.query("create table if not exists public._oceanx_migrations (name text primary key, applied_at timestamptz not null default now())");
      await client.query("alter table public._oceanx_migrations enable row level security");
      for (const f of files) await client.query("insert into public._oceanx_migrations (name) values ($1) on conflict do nothing", [f]);
      console.log(`[migrate] Existing OceanX schema found; recorded ${files.length} migrations as applied.`);
      process.exit(0);
    }
    if (names.size > 0) {
      // Safety: never install into a database that belongs to another app.
      throw new Error(
        `This database already has ${names.size} table(s) from another app (e.g. ${[...names].slice(0, 5).join(", ")}). ` +
          "OceanX needs its own, empty Supabase database. Create a new one in Vercel → Storage and connect it to this project.",
      );
    }
  }

  await client.query(`create table if not exists public._oceanx_migrations (
    name text primary key, applied_at timestamptz not null default now())`);
  await client.query("alter table public._oceanx_migrations enable row level security");

  let ran = 0;
  for (const f of files) {
    if (applied.has(f)) continue;
    const sql = await readFile(path.join(dir, f), "utf8");
    console.log(`[migrate] Applying ${f}`);
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("insert into public._oceanx_migrations (name) values ($1)", [f]);
      await client.query("commit");
      ran++;
    } catch (err) {
      await client.query("rollback");
      throw new Error(`Migration ${f} failed: ${err.message}`);
    }
  }
  console.log(ran ? `[migrate] Applied ${ran} migration(s).` : "[migrate] Database is up to date.");
} finally {
  await client.end();
}
