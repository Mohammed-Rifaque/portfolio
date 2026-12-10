import { NextResponse, type NextRequest } from "next/server";
import { aiUser, safe } from "@/lib/ai";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

async function owned(id: string) {
  const user = await aiUser();
  if (!user) return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  const sql = await db();
  if (!sql) return { error: NextResponse.json({ error: "no_database" }, { status: 503 }) };
  const rows = await sql`SELECT id, title, pinned, forked_from, project_id, share_id FROM ai_chats WHERE id = ${id} AND owner = ${user.email}`;
  if (!rows[0]) return { error: NextResponse.json({ error: "not_found" }, { status: 404 }) };
  return { sql, chat: rows[0], user };
}

/** One chat with all its messages. */
export const GET = safe(async function GET(_req: NextRequest, { params }: Ctx) {
  const r = await owned((await params).id);
  if (r.error) return r.error;
  const messages = await r.sql`SELECT id, role, content, attachments, model, tools, created_at FROM ai_messages
    WHERE chat_id = ${r.chat.id} ORDER BY id`;
  return NextResponse.json({ chat: r.chat, messages: messages.map((m) => ({ ...m, id: String(m.id) })) });
});

/** Rename or pin. */
export const PATCH = safe(async function PATCH(req: NextRequest, { params }: Ctx) {
  const r = await owned((await params).id);
  if (r.error) return r.error;
  const body = (await req.json().catch(() => ({}))) as { title?: unknown; pinned?: unknown; projectId?: unknown };
  if (typeof body.title === "string" && body.title.trim())
    await r.sql`UPDATE ai_chats SET title = ${body.title.trim().slice(0, 80)} WHERE id = ${r.chat.id}`;
  if (typeof body.pinned === "boolean") await r.sql`UPDATE ai_chats SET pinned = ${body.pinned} WHERE id = ${r.chat.id}`;
  if (body.projectId === null) await r.sql`UPDATE ai_chats SET project_id = NULL WHERE id = ${r.chat.id}`;
  else if (typeof body.projectId === "string") {
    const p = await r.sql`SELECT id FROM ai_projects WHERE id = ${body.projectId} AND owner = ${r.user.email}`;
    if (p[0]) await r.sql`UPDATE ai_chats SET project_id = ${body.projectId} WHERE id = ${r.chat.id}`;
  }
  return NextResponse.json({ ok: true });
});

export const DELETE = safe(async function DELETE(_req: NextRequest, { params }: Ctx) {
  const r = await owned((await params).id);
  if (r.error) return r.error;
  await r.sql`DELETE FROM ai_chats WHERE id = ${r.chat.id}`;
  return NextResponse.json({ ok: true });
});
