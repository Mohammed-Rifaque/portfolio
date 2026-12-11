import { NextResponse, type NextRequest } from "next/server";
import { aiUser, safe } from "@/lib/ai";
import { db } from "@/lib/db";
import { sameOrigin } from "@/lib/gemini";

export const dynamic = "force-dynamic";

/** The user's standing instructions and what Rifaq.ai remembers about them. */
export const GET = safe(async function GET() {
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const [r, u] = await Promise.all([
    sql`SELECT instructions, memory, api_key <> '' AS has_key FROM ai_profile WHERE owner = ${user.email}`,
    sql`SELECT password_hash IS NOT NULL AS has_password FROM users WHERE email = ${user.email}`,
  ]);
  return NextResponse.json({ instructions: r[0]?.instructions ?? "", memory: r[0]?.memory ?? "", hasKey: Boolean(r[0]?.has_key), needsKey: user.role === "member", hasPassword: Boolean(u[0]?.has_password) });
});

export const PUT = safe(async function PUT(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { instructions?: unknown; memory?: unknown };
  const instructions = typeof b.instructions === "string" ? b.instructions.slice(0, 4000) : "";
  const memory = typeof b.memory === "string" ? b.memory.slice(0, 6000) : "";
  await sql`INSERT INTO ai_profile (owner, instructions, memory) VALUES (${user.email}, ${instructions}, ${memory})
    ON CONFLICT (owner) DO UPDATE SET instructions = EXCLUDED.instructions, memory = EXCLUDED.memory`;
  return NextResponse.json({ ok: true });
});
