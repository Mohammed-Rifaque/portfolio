import { NextResponse, type NextRequest } from "next/server";
import { aiUser, safe } from "@/lib/ai";
import { db } from "@/lib/db";
import { sameOrigin } from "@/lib/gemini";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

/** Turn on a public, read-only link for this chat (the same link if it already has one). */
export const POST = safe(async function POST(req: NextRequest, { params }: Ctx) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const share = crypto.randomUUID().replace(/-/g, "");
  const rows = await sql`UPDATE ai_chats SET share_id = COALESCE(share_id, ${share}) WHERE id = ${(await params).id} AND owner = ${user.email} RETURNING share_id`;
  if (!rows[0]) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ shareId: rows[0].share_id });
});

/** Turn the link off: it stops working at once. */
export const DELETE = safe(async function DELETE(req: NextRequest, { params }: Ctx) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  await sql`UPDATE ai_chats SET share_id = NULL WHERE id = ${(await params).id} AND owner = ${user.email}`;
  return NextResponse.json({ ok: true });
});
