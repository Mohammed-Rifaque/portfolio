import { NextResponse, type NextRequest } from "next/server";
import { aiUser, newId, safe } from "@/lib/ai";
import { BUILTINS, canStoreTokens, isBuiltin, mcpListTools, publicUrl, seal, type ToolInfo } from "@/lib/aiTools";
import { db } from "@/lib/db";
import { sameOrigin } from "@/lib/gemini";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const MAX_CONNECTORS = 10;

const publicTools = (tools: unknown) => ((Array.isArray(tools) ? tools : []) as ToolInfo[]).map((t) => ({ name: t.name, description: t.description, readOnly: t.readOnly }));

/** Built-in plugins (on/off) and the user's MCP connectors. Tokens are never returned. */
export const GET = safe(async function GET() {
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const [profile, rows] = await Promise.all([
    sql`SELECT plugins FROM ai_profile WHERE owner = ${user.email}`,
    sql`SELECT id, name, url, token <> '' AS has_token, enabled, allow_actions, tools FROM ai_connectors WHERE owner = ${user.email} ORDER BY created_at`,
  ]);
  const on = new Set(String(profile[0]?.plugins ?? "").split(",").filter(Boolean));
  return NextResponse.json({
    builtins: Object.entries(BUILTINS).map(([id, b]) => ({ id, label: b.label, hint: b.hint, on: on.has(id) })),
    connectors: rows.map((r) => ({ id: r.id, name: r.name, url: r.url, hasToken: r.has_token, enabled: r.enabled, allowActions: r.allow_actions, tools: publicTools(r.tools) })),
    canAdd: user.role === "owner",
  });
});

/** Which built-in plugins are on. */
export const PUT = safe(async function PUT(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { plugins?: unknown };
  const plugins = [...new Set((Array.isArray(b.plugins) ? b.plugins : []).filter(isBuiltin))].join(",");
  await sql`INSERT INTO ai_profile (owner, plugins) VALUES (${user.email}, ${plugins})
    ON CONFLICT (owner) DO UPDATE SET plugins = EXCLUDED.plugins`;
  return NextResponse.json({ ok: true });
});

/** Add an MCP connector: the server is contacted first, and only saved if its tools can be read. */
export const POST = safe(async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (user.role !== "owner") return NextResponse.json({ error: "owner_only" }, { status: 403 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { name?: unknown; url?: unknown; token?: unknown };
  const url = typeof b.url === "string" ? b.url.trim().slice(0, 500) : "";
  const token = typeof b.token === "string" ? b.token.trim().slice(0, 4000) : "";
  if (!(await publicUrl(url))) return NextResponse.json({ error: "bad_url" }, { status: 400 });
  if (token && !canStoreTokens()) return NextResponse.json({ error: "no_secret" }, { status: 503 });
  const count = await sql`SELECT count(*)::int AS n FROM ai_connectors WHERE owner = ${user.email}`;
  if (Number(count[0]?.n ?? 0) >= MAX_CONNECTORS) return NextResponse.json({ error: "limit" }, { status: 400 });
  let found;
  try {
    found = await mcpListTools({ url, token }, AbortSignal.any([req.signal, AbortSignal.timeout(20_000)]));
  } catch (err) {
    return NextResponse.json({ error: "unreachable", detail: err instanceof Error ? err.message.slice(0, 200) : "" }, { status: 502 });
  }
  const name = (typeof b.name === "string" && b.name.trim() ? b.name.trim() : found.serverName || new URL(url).hostname).slice(0, 60);
  const id = newId();
  await sql`INSERT INTO ai_connectors (id, owner, name, url, token, tools)
    VALUES (${id}, ${user.email}, ${name}, ${url}, ${token ? seal(token) : ""}, ${JSON.stringify(found.tools)})`;
  return NextResponse.json({ id, name, tools: found.tools.length });
});
