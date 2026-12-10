import { NextResponse, type NextRequest } from "next/server";
import { aiUser, dailyLimit, safe } from "@/lib/ai";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** The user's saved chats, pinned first then most recent; `?q=` searches titles and messages. */
export const GET = safe(async function GET(req: NextRequest) {
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const q = (req.nextUrl.searchParams.get("q") || "").trim().slice(0, 100);
  const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const rows = q
    ? await sql`SELECT c.id, c.title, c.pinned, c.updated_at, c.project_id, c.share_id FROM ai_chats c
        WHERE c.owner = ${user.email} AND (c.title ILIKE ${like} OR EXISTS (
          SELECT 1 FROM ai_messages m WHERE m.chat_id = c.id AND m.content ILIKE ${like}))
        ORDER BY c.pinned DESC, c.updated_at DESC LIMIT 100`
    : await sql`SELECT id, title, pinned, updated_at, project_id, share_id FROM ai_chats WHERE owner = ${user.email}
        ORDER BY pinned DESC, updated_at DESC LIMIT 200`;
  const used = await sql`SELECT count FROM ai_usage WHERE owner = ${user.email} AND day = (now() AT TIME ZONE 'utc')::date`;
  return NextResponse.json({
    chats: rows,
    usage: { used: Number(used[0]?.count ?? 0), limit: dailyLimit(user.role) },
  });
});
