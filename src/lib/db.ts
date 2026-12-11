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
  // Optional email + password sign-in (salted scrypt hash, set by the user from Account).
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT`;
  // Self sign-up: the 'member' role (Rifaq.ai only) and which sign-in method created the account.
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS provider TEXT`;
  const roleCheck = await sql`SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = 'users_role_check'`;
  if (!String(roleCheck[0]?.def ?? "").includes("member")) {
    await sql`ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check`;
    await sql`ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('owner','admin','viewer','member'))`;
  }
  // Sign-up requests: the email is confirmed by a link, then the owner approves or declines.
  await sql`CREATE TABLE IF NOT EXISTS access_requests (
    email TEXT PRIMARY KEY, name TEXT NOT NULL, password_hash TEXT NOT NULL,
    token_hash TEXT, token_expires TIMESTAMPTZ, verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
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
  // Contact form messages, shown in the dashboard inbox.
  await sql`CREATE TABLE IF NOT EXISTS messages (
    id BIGSERIAL PRIMARY KEY, ts TIMESTAMPTZ NOT NULL DEFAULT now(),
    name TEXT NOT NULL, email TEXT NOT NULL, message TEXT NOT NULL,
    locale TEXT, page TEXT, country TEXT, city TEXT,
    score REAL, status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','archived')))`;
  await sql`CREATE INDEX IF NOT EXISTS messages_ts_idx ON messages (ts DESC)`;
  // Rifaq.ai: saved chats ("sessions") per signed-in user, their messages, and a daily usage count.
  await sql`CREATE TABLE IF NOT EXISTS ai_chats (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL DEFAULT 'New chat',
    pinned BOOLEAN NOT NULL DEFAULT false, forked_from TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS ai_chats_owner_idx ON ai_chats (owner, updated_at DESC)`;
  await sql`CREATE TABLE IF NOT EXISTS ai_messages (
    id BIGSERIAL PRIMARY KEY, chat_id TEXT NOT NULL REFERENCES ai_chats(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user','assistant')), content TEXT NOT NULL,
    attachments JSONB NOT NULL DEFAULT '[]'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS ai_messages_chat_idx ON ai_messages (chat_id, id)`;
  await sql`ALTER TABLE ai_messages ADD COLUMN IF NOT EXISTS model TEXT`; // which model wrote an answer
  // Rifaq.ai: public share links, projects (folders with their own instructions), and per-user memory.
  await sql`ALTER TABLE ai_chats ADD COLUMN IF NOT EXISTS share_id TEXT UNIQUE`;
  await sql`ALTER TABLE ai_chats ADD COLUMN IF NOT EXISTS project_id TEXT`;
  await sql`CREATE TABLE IF NOT EXISTS ai_projects (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, instructions TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS ai_profile (
    owner TEXT PRIMARY KEY, instructions TEXT NOT NULL DEFAULT '', memory TEXT NOT NULL DEFAULT '')`;
  // Rifaq.ai tools: enabled built-in plugins, the user's MCP connectors (token sealed), and the
  // tool calls behind each answer.
  await sql`ALTER TABLE ai_profile ADD COLUMN IF NOT EXISTS plugins TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE ai_profile ADD COLUMN IF NOT EXISTS api_key TEXT NOT NULL DEFAULT ''`; // the user's own Gemini key, sealed
  await sql`ALTER TABLE ai_messages ADD COLUMN IF NOT EXISTS tools JSONB`;
  await sql`CREATE TABLE IF NOT EXISTS ai_connectors (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, url TEXT NOT NULL, token TEXT NOT NULL DEFAULT '',
    enabled BOOLEAN NOT NULL DEFAULT true, allow_actions BOOLEAN NOT NULL DEFAULT false,
    tools JSONB NOT NULL DEFAULT '[]'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS ai_connectors_owner_idx ON ai_connectors (owner)`;
  await sql`CREATE TABLE IF NOT EXISTS ai_usage (
    owner TEXT NOT NULL, day DATE NOT NULL, count INT NOT NULL DEFAULT 0, PRIMARY KEY (owner, day))`;
  // Extra details for spam handling (contact-form senders only; page visitors stay anonymous).
  await sql`ALTER TABLE messages ADD COLUMN IF NOT EXISTS ip TEXT`;
  await sql`ALTER TABLE messages ADD COLUMN IF NOT EXISTS region TEXT`;
  await sql`ALTER TABLE messages ADD COLUMN IF NOT EXISTS device TEXT`;
  await sql`ALTER TABLE messages ADD COLUMN IF NOT EXISTS browser TEXT`;
  await sql`ALTER TABLE messages ADD COLUMN IF NOT EXISTS referrer TEXT`;
  await sql`ALTER TABLE messages ADD COLUMN IF NOT EXISTS form_id TEXT`;
  await sql`ALTER TABLE messages ADD COLUMN IF NOT EXISTS data JSONB NOT NULL DEFAULT '[]'::jsonb`;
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
  // Two cold starts creating the same table at once can collide (duplicate pg_type); the second
  // attempt then finds the table and passes.
  ready ??= ensureSchema(client).catch(async (err) => {
    if (/duplicate key|already exists/i.test(String(err))) return ensureSchema(client!);
    throw err;
  }).catch((err) => {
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
