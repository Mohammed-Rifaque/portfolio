import { NextResponse, type NextRequest } from "next/server";
import { aiUser, newId, safe } from "@/lib/ai";
import { db } from "@/lib/db";
import { sameOrigin } from "@/lib/gemini";

export const dynamic = "force-dynamic";

/** Projects: folders of chats that share a name and a set of instructions. */
export const GET = safe(async function GET() {
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const rows = await sql`SELECT id, name, instructions FROM ai_projects WHERE owner = ${user.email} ORDER BY created_at`;
  return NextResponse.json({ projects: rows });
});

export const POST = safe(async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { name?: unknown; instructions?: unknown };
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 60) : "";
  if (!name) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const count = await sql`SELECT count(*)::int AS n FROM ai_projects WHERE owner = ${user.email}`;
  if (Number(count[0].n) >= 30) return NextResponse.json({ error: "too_many" }, { status: 400 });
  const id = newId();
  await sql`INSERT INTO ai_projects (id, owner, name, instructions) VALUES (${id}, ${user.email}, ${name}, ${typeof b.instructions === "string" ? b.instructions.slice(0, 6000) : ""})`;
  return NextResponse.json({ id });
});
