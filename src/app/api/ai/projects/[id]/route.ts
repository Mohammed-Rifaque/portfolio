import { NextResponse, type NextRequest } from "next/server";
import { aiUser, safe } from "@/lib/ai";
import { db } from "@/lib/db";
import { sameOrigin } from "@/lib/gemini";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const PATCH = safe(async function PATCH(req: NextRequest, { params }: Ctx) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const id = (await params).id;
  const b = (await req.json().catch(() => ({}))) as { name?: unknown; instructions?: unknown };
  if (typeof b.name === "string" && b.name.trim()) await sql`UPDATE ai_projects SET name = ${b.name.trim().slice(0, 60)} WHERE id = ${id} AND owner = ${user.email}`;
  if (typeof b.instructions === "string") await sql`UPDATE ai_projects SET instructions = ${b.instructions.slice(0, 6000)} WHERE id = ${id} AND owner = ${user.email}`;
  return NextResponse.json({ ok: true });
});

/** Deleting a project keeps its chats; they just leave the folder. */
export const DELETE = safe(async function DELETE(req: NextRequest, { params }: Ctx) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const id = (await params).id;
  const del = await sql`DELETE FROM ai_projects WHERE id = ${id} AND owner = ${user.email} RETURNING id`;
  if (del[0]) await sql`UPDATE ai_chats SET project_id = NULL WHERE project_id = ${id} AND owner = ${user.email}`;
  return NextResponse.json({ ok: true });
});
