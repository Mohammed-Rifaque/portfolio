import { NextResponse, type NextRequest } from "next/server";
import { aiUser, safe } from "@/lib/ai";
import { canStoreTokens, seal } from "@/lib/aiTools";
import { audit, db } from "@/lib/db";
import { sameOrigin } from "@/lib/gemini";

export const dynamic = "force-dynamic";

/** Save the user's own Gemini API key (checked with Google first, stored sealed, never returned). */
export const PUT = safe(async function PUT(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  if (!canStoreTokens()) return NextResponse.json({ error: "no_secret" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { key?: unknown };
  const key = typeof b.key === "string" ? b.key.trim() : "";
  if (!/^[\w-]{20,200}$/.test(key)) return NextResponse.json({ error: "bad_key" }, { status: 400 });
  const check = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": key }, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!check) return NextResponse.json({ error: "unreachable" }, { status: 502 });
  if (!check.ok) return NextResponse.json({ error: "bad_key" }, { status: 400 });
  await sql`INSERT INTO ai_profile (owner, api_key) VALUES (${user.email}, ${seal(key)})
    ON CONFLICT (owner) DO UPDATE SET api_key = EXCLUDED.api_key`;
  await audit(user.email, "ai.key.set");
  return NextResponse.json({ ok: true });
});

export const DELETE = safe(async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  await sql`UPDATE ai_profile SET api_key = '' WHERE owner = ${user.email}`;
  await audit(user.email, "ai.key.remove");
  return NextResponse.json({ ok: true });
});
