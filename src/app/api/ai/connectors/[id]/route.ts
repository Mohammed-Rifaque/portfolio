import { NextResponse, type NextRequest } from "next/server";
import { aiUser, safe } from "@/lib/ai";
import { mcpListTools, unseal } from "@/lib/aiTools";
import { db } from "@/lib/db";
import { sameOrigin } from "@/lib/gemini";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
type Ctx = { params: Promise<{ id: string }> };

/** Turn a connector on or off, allow its actions without asking, or re-read its tool list. */
export const PATCH = safe(async function PATCH(req: NextRequest, { params }: Ctx) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const { id } = await params;
  const rows = await sql`SELECT url, token FROM ai_connectors WHERE id = ${id} AND owner = ${user.email}`;
  if (!rows[0]) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { enabled?: unknown; allowActions?: unknown; refresh?: unknown };
  if (typeof b.enabled === "boolean") await sql`UPDATE ai_connectors SET enabled = ${b.enabled} WHERE id = ${id}`;
  if (typeof b.allowActions === "boolean") await sql`UPDATE ai_connectors SET allow_actions = ${b.allowActions} WHERE id = ${id}`;
  if (b.refresh === true) {
    try {
      const found = await mcpListTools({ url: String(rows[0].url), token: unseal(String(rows[0].token)) }, AbortSignal.any([req.signal, AbortSignal.timeout(20_000)]));
      await sql`UPDATE ai_connectors SET tools = ${JSON.stringify(found.tools)} WHERE id = ${id}`;
    } catch (err) {
      return NextResponse.json({ error: "unreachable", detail: err instanceof Error ? err.message.slice(0, 200) : "" }, { status: 502 });
    }
  }
  return NextResponse.json({ ok: true });
});

export const DELETE = safe(async function DELETE(req: NextRequest, { params }: Ctx) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const { id } = await params;
  await sql`DELETE FROM ai_connectors WHERE id = ${id} AND owner = ${user.email}`;
  return NextResponse.json({ ok: true });
});
