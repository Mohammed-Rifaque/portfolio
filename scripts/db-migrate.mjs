// Creates (or updates) the dashboard database tables in Neon Postgres.
//
//   npm run db:migrate
//
// Needs DATABASE_URL in .env.local (Vercel adds it when you connect Neon; pull it with
// `vercel env pull .env.local` or copy it from the Neon dashboard). Safe to re-run.
import { neon } from "@neondatabase/serverless";

const { DATABASE_URL, OWNER_EMAIL } = process.env;
if (!DATABASE_URL) {
  console.error("Set DATABASE_URL in .env.local first.");
  process.exit(1);
}
const sql = neon(DATABASE_URL);

await sql`
  CREATE TABLE IF NOT EXISTS users (
    email       TEXT PRIMARY KEY,
    name        TEXT,
    image       TEXT,
    role        TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'viewer')),
    invited_by  TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_login  TIMESTAMPTZ
  )`;

await sql`
  CREATE TABLE IF NOT EXISTS events (
    id          BIGSERIAL PRIMARY KEY,
    ts          TIMESTAMPTZ NOT NULL DEFAULT now(),
    type        TEXT NOT NULL,
    path        TEXT,
    locale      TEXT,
    referrer    TEXT,
    country     TEXT,
    device      TEXT,
    browser     TEXT,
    visitor     TEXT NOT NULL,
    meta        JSONB NOT NULL DEFAULT '{}'::jsonb
  )`;
await sql`CREATE INDEX IF NOT EXISTS events_ts_idx ON events (ts DESC)`;
await sql`CREATE INDEX IF NOT EXISTS events_type_ts_idx ON events (type, ts DESC)`;

await sql`
  CREATE TABLE IF NOT EXISTS audit_log (
    id          BIGSERIAL PRIMARY KEY,
    ts          TIMESTAMPTZ NOT NULL DEFAULT now(),
    actor       TEXT NOT NULL,
    action      TEXT NOT NULL,
    target      TEXT,
    details     JSONB NOT NULL DEFAULT '{}'::jsonb
  )`;
await sql`CREATE INDEX IF NOT EXISTS audit_ts_idx ON audit_log (ts DESC)`;

if (OWNER_EMAIL) {
  await sql`
    INSERT INTO users (email, role, invited_by) VALUES (${OWNER_EMAIL.toLowerCase()}, 'owner', 'setup')
    ON CONFLICT (email) DO UPDATE SET role = 'owner'`;
  console.log(`✓ owner: ${OWNER_EMAIL}`);
}
console.log("✓ tables ready: users, events, audit_log");
