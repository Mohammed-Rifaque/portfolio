import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let client: NeonQueryFunction<false, false> | null = null;
let ready: Promise<void> | null = null;

/**
 * Creates the dashboard tables if they don't exist yet (safe to run repeatedly).
 * Runs once per server instance, so no manual migration step is needed after connecting Neon.
 */
async function ensureSchema(sql: NeonQueryFunction<false, false>) {
  await sql`CREATE TABLE IF NOT EXISTS users (
    email TEXT PRIMARY KEY, name TEXT, image TEXT,
    role TEXT NOT NULL CHECK (role IN ('owner','admin','viewer')),
    invited_by TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_login TIMESTAMPTZ)`;
  await sql`CREATE TABLE IF NOT EXISTS events (
    id BIGSERIAL PRIMARY KEY, ts TIMESTAMPTZ NOT NULL DEFAULT now(), type TEXT NOT NULL,
    path TEXT, locale TEXT, referrer TEXT, country TEXT, device TEXT, browser TEXT,
    visitor TEXT NOT NULL, meta JSONB NOT NULL DEFAULT '{}'::jsonb)`;
  // City-level location from Vercel's edge headers (never the raw IP).
  await sql`ALTER TABLE events ADD COLUMN IF NOT EXISTS city TEXT`;
  await sql`CREATE INDEX IF NOT EXISTS events_ts_idx ON events (ts DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS events_type_ts_idx ON events (type, ts DESC)`;
  await sql`CREATE TABLE IF NOT EXISTS audit_log (
    id BIGSERIAL PRIMARY KEY, ts TIMESTAMPTZ NOT NULL DEFAULT now(), actor TEXT NOT NULL,
    action TEXT NOT NULL, target TEXT, details JSONB NOT NULL DEFAULT '{}'::jsonb)`;
  await sql`CREATE INDEX IF NOT EXISTS audit_ts_idx ON audit_log (ts DESC)`;
  const owner = process.env.OWNER_EMAIL?.toLowerCase();
  if (owner) {
    await sql`INSERT INTO users (email, role, invited_by) VALUES (${owner}, 'owner', 'setup')
              ON CONFLICT (email) DO UPDATE SET role = 'owner'`;
  }
}

/** Neon SQL client (tables guaranteed), or null when no database is configured — the public site keeps working. */
export async function db() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) return null;
  client ??= neon(url);
  ready ??= ensureSchema(client).catch((err) => {
    ready = null; // retry on the next request
    throw err;
  });
  await ready;
  return client;
}

export async function requireDb() {
  const sql = await db();
  if (!sql) throw new Error("No database configured. Connect Neon in Vercel (Storage → Neon).");
  return sql;
}

export async function audit(actor: string, action: string, target?: string, details: Record<string, unknown> = {}) {
  const sql = await db();
  if (!sql) return;
  await sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${actor}, ${action}, ${target ?? null}, ${JSON.stringify(details)})`;
}
