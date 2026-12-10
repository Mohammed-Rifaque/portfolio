import { NextResponse, type NextRequest } from "next/server";
import { aiUser, newId, safe } from "@/lib/ai";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Fork: a new chat holding this chat's messages up to and including `messageId`. */
export const POST = safe(async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const { id } = await params;
  const src = await sql`SELECT id, title FROM ai_chats WHERE id = ${id} AND owner = ${user.email}`;
  if (!src[0]) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { messageId?: unknown };
  const upTo = /^\d+$/.test(String(body.messageId ?? "")) ? String(body.messageId) : null;
  const fork = newId();
  await sql`INSERT INTO ai_chats (id, owner, title, forked_from) VALUES (${fork}, ${user.email}, ${`${src[0].title}`.slice(0, 70) + " (fork)"}, ${id})`;
  await sql`INSERT INTO ai_messages (chat_id, role, content, attachments, created_at)
    SELECT ${fork}, role, content, attachments, created_at FROM ai_messages
    WHERE chat_id = ${id} AND (${upTo}::bigint IS NULL OR id <= ${upTo}::bigint) ORDER BY id`;
  return NextResponse.json({ id: fork });
});
