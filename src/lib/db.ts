import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let client: NeonQueryFunction<false, false> | null = null;

/** Neon SQL client, or null when DATABASE_URL isn't configured (the public site keeps working). */
export function db() {
  if (!process.env.DATABASE_URL) return null;
  client ??= neon(process.env.DATABASE_URL);
  return client;
}

export function requireDb() {
  const sql = db();
  if (!sql) throw new Error("DATABASE_URL is not set. Connect Neon in Vercel and run `npm run db:migrate`.");
  return sql;
}

export async function audit(actor: string, action: string, target?: string, details: Record<string, unknown> = {}) {
  const sql = db();
  if (!sql) return;
  await sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${actor}, ${action}, ${target ?? null}, ${JSON.stringify(details)})`;
}
