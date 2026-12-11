import { NextResponse, type NextRequest } from "next/server";
import { aiKey, aiUser, dailyLimit, newId, safe, titleFrom } from "@/lib/ai";
import { db } from "@/lib/db";
import { sameOrigin } from "@/lib/gemini";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BASE = "https://generativelanguage.googleapis.com/v1beta";
let cached: { at: number; ids: string[] } | null = null;

/** Gemini models that can return pictures, newest naming first (read from the live list, cached 1 h). */
async function imageModels(key: string) {
  if (cached && Date.now() - cached.at < 3_600_000) return cached.ids;
  const r = await fetch(`${BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": key }, signal: AbortSignal.timeout(8000) }).catch(() => null);
  const j = r?.ok ? ((await r.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] }) : {};
  const ids = (j.models ?? [])
    .filter((m) => /image/i.test(m.name) && !/imagen|embedding/i.test(m.name) && m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => m.name.replace("models/", ""))
    .sort((a, b) => Number(/preview|exp/.test(a)) - Number(/preview|exp/.test(b)));
  if (ids.length) cached = { at: Date.now(), ids };
  return ids;
}

/** Make a picture from a prompt and save it as an answer in the chat. */
export const POST = safe(async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const k = await aiKey(sql, user);
  if ("error" in k) return NextResponse.json({ error: k.error }, { status: k.error === "need_key" ? 402 : 503 });
  const key = k.key;
  const body = (await req.json().catch(() => ({}))) as { prompt?: unknown; chatId?: unknown; projectId?: unknown };
  const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 2000) : "";
  if (!prompt) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const limit = dailyLimit(user.role, k.own);
  const used = await sql`SELECT count FROM ai_usage WHERE owner = ${user.email} AND day = (now() AT TIME ZONE 'utc')::date`;
  if (Number(used[0]?.count ?? 0) >= limit) return NextResponse.json({ error: "limit", limit }, { status: 429 });

  let chatId = typeof body.chatId === "string" ? body.chatId : "";
  if (chatId) {
    const own = await sql`SELECT id FROM ai_chats WHERE id = ${chatId} AND owner = ${user.email}`;
    if (!own[0]) return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const ids = await imageModels(key);
  if (!ids.length) return NextResponse.json({ error: "no_image_model" }, { status: 503 });
  let image: { type: string; data: string } | null = null;
  let note = "";
  let status = 502;
  for (const id of ids.slice(0, 3)) {
    const r = await fetch(`${BASE}/models/${id}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } }),
      signal: AbortSignal.timeout(50_000),
    }).catch(() => null);
    status = r?.status ?? 504;
    if (!r?.ok) {
      console.error("[ai] image", id, status, (await r?.text().catch(() => ""))?.slice(0, 200));
      continue;
    }
    const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string; inlineData?: { mimeType: string; data: string } }[] } }[] };
    for (const p of j.candidates?.[0]?.content?.parts ?? []) {
      if (p.inlineData?.data && !image) image = { type: p.inlineData.mimeType || "image/png", data: p.inlineData.data };
      else if (p.text) note += p.text;
    }
    if (image) break;
  }
  if (!image) return NextResponse.json({ error: status === 429 ? "image_quota" : "image_failed" }, { status: 502 });
  if (image.data.length > 6_000_000) return NextResponse.json({ error: "image_failed" }, { status: 502 });

  let created = false;
  if (!chatId) {
    chatId = newId();
    created = true;
    let pid: string | null = null;
    if (typeof body.projectId === "string" && body.projectId) {
      const p = await sql`SELECT id FROM ai_projects WHERE id = ${body.projectId} AND owner = ${user.email}`;
      pid = p[0] ? String(p[0].id) : null;
    }
    await sql`INSERT INTO ai_chats (id, owner, title, project_id) VALUES (${chatId}, ${user.email}, ${titleFrom(prompt)}, ${pid})`;
  }
  const file = { name: "image." + (image.type.split("/")[1] || "png"), type: image.type, size: Math.round(image.data.length * 0.75), data: image.data };
  const u = await sql`INSERT INTO ai_messages (chat_id, role, content) VALUES (${chatId}, 'user', ${prompt}) RETURNING id`;
  const a = await sql`INSERT INTO ai_messages (chat_id, role, content, attachments, model)
    VALUES (${chatId}, 'assistant', ${note.trim()}, ${JSON.stringify([file])}, 'Rifaq Image') RETURNING id`;
  await sql`UPDATE ai_chats SET updated_at = now() WHERE id = ${chatId}`;
  await sql`INSERT INTO ai_usage (owner, day, count) VALUES (${user.email}, (now() AT TIME ZONE 'utc')::date, 1)
    ON CONFLICT (owner, day) DO UPDATE SET count = ai_usage.count + 1`;
  return NextResponse.json({ chatId, created, userMessageId: String(u[0].id), assistantId: String(a[0].id), text: note.trim(), file });
});
