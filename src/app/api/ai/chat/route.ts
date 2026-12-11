import { AI_LANGS } from "@/lib/aiI18n";
import { NextResponse, type NextRequest } from "next/server";
import { aiKey, aiSystemPrompt, aiUser, dailyLimit, isStyle, MODELS, newId, titleFrom, type ModelKey, safe } from "@/lib/ai";
import { findModel, listModels, type ModelOption } from "@/lib/aiModels";
import { buildToolset, planAndRun, replayCalls, runTool, toolContext, type ConnectorRow, type ToolCall } from "@/lib/aiTools";
import { db } from "@/lib/db";
import { callGemini, sameOrigin } from "@/lib/gemini";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const END = "\u001E"; // trailer marker, as in the portfolio chat
const MAX_TEXT = 20_000;
const MAX_FILES = 5;
const MAX_INLINE_BYTES = 4_000_000; // base64 total for images/PDFs in one message (Vercel caps bodies at ~4.5 MB)
const MAX_FILE_TEXT = 150_000;
const HISTORY = 40;
const INLINE_TYPES = /^(image\/(png|jpe?g|webp|gif|heic|heif)|application\/pdf)$/;

type Attachment = { name: string; type: string; size: number; text?: string; data?: string };
type Stored = { name: string; type: string; size: number; text?: string };

function parseAttachments(v: unknown): Attachment[] | null {
  if (v == null) return [];
  if (!Array.isArray(v) || v.length > MAX_FILES) return null;
  let inline = 0;
  const out: Attachment[] = [];
  for (const a of v as Record<string, unknown>[]) {
    const name = String(a?.name ?? "file").slice(0, 120);
    const type = String(a?.type ?? "").slice(0, 80);
    const size = Number(a?.size) || 0;
    if (typeof a?.text === "string") out.push({ name, type: type || "text/plain", size, text: a.text.slice(0, MAX_FILE_TEXT) });
    else if (typeof a?.data === "string" && INLINE_TYPES.test(type)) {
      inline += a.data.length;
      if (inline > MAX_INLINE_BYTES || !/^[A-Za-z0-9+/=]+$/.test(a.data)) return null;
      out.push({ name, type, size, data: a.data });
    } else return null;
  }
  return out;
}

/** What the model sees for a stored message: its text plus any text files, and notes for images. */
function partsFor(content: string, files: Stored[]) {
  const extra = files
    .map((f) =>
      f.text != null
        ? `\n\n[Attached file: ${f.name}]\n\`\`\`\n${f.text}\n\`\`\``
        : `\n\n[Attached earlier: ${f.name} (${f.type}), no longer visible]`,
    )
    .join("");
  return [{ text: (content || "(no text)") + extra }];
}

export const POST = safe(async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await aiUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "no_database" }, { status: 503 });
  const k = await aiKey(sql, user);
  if ("error" in k) return NextResponse.json({ error: k.error }, { status: k.error === "need_key" ? 402 : 503 });
  const key = k.key;

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const regenerate = body.regenerate === true;
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const files = parseAttachments(body.attachments);
  if (!files) return NextResponse.json({ error: "bad_files" }, { status: 400 });
  if (!regenerate && body.compare !== true && !text && !files.length) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  if (text.length > MAX_TEXT) return NextResponse.json({ error: "too_long" }, { status: 400 });
  // Only models from the live list (presets, Gemini, and Groq/OpenRouter when their keys exist).
  const model = (await findModel(body.model)) ?? (await findModel("rifaq:balanced"))!;
  const style = isStyle(body.style) ? body.style : "normal";
  const lang = AI_LANGS.find((l) => l.code === body.lang && l.code !== "en")?.name ?? "";
  const research = body.research === true;
  const web = (body.web === true || research) && model.web;
  const compare = body.compare === true;


  // Daily allowance.
  const limit = dailyLimit(user.role, k.own);
  const used = await sql`SELECT count FROM ai_usage WHERE owner = ${user.email} AND day = (now() AT TIME ZONE 'utc')::date`;
  if (Number(used[0]?.count ?? 0) >= limit) return NextResponse.json({ error: "limit", limit }, { status: 429 });

  // The chat: an existing one of this user's, or a new one titled from the first message.
  let chatId = typeof body.chatId === "string" ? body.chatId : "";
  let created = false;
  if (chatId) {
    const own = await sql`SELECT id FROM ai_chats WHERE id = ${chatId} AND owner = ${user.email}`;
    if (!own[0]) return NextResponse.json({ error: "not_found" }, { status: 404 });
  } else {
    if (regenerate || compare) return NextResponse.json({ error: "bad_request" }, { status: 400 });
    chatId = newId();
    created = true;
    let pid: string | null = null;
    if (typeof body.projectId === "string" && body.projectId) {
      const p = await sql`SELECT id FROM ai_projects WHERE id = ${body.projectId} AND owner = ${user.email}`;
      pid = p[0] ? String(p[0].id) : null;
    }
    await sql`INSERT INTO ai_chats (id, owner, title, project_id) VALUES (${chatId}, ${user.email}, ${titleFrom(text || files[0]?.name || "New chat")}, ${pid})`;
  }
  // Standing instructions, memory and the chat's project shape every answer.
  const [profile, project] = await Promise.all([
    sql`SELECT instructions, memory, plugins FROM ai_profile WHERE owner = ${user.email}`,
    sql`SELECT p.name, p.instructions FROM ai_projects p JOIN ai_chats c ON c.project_id = p.id WHERE c.id = ${chatId} AND p.owner = ${user.email}`,
  ]);
  const ctx = {
    instructions: String(profile[0]?.instructions ?? ""),
    memory: String(profile[0]?.memory ?? ""),
    project: project[0] ? { name: String(project[0].name), instructions: String(project[0].instructions) } : null,
    research,
    tools: false,
  };
  // Built-in plugins the user switched on, plus their enabled MCP connectors.
  const connectors = await sql`SELECT id, name, url, token, enabled, allow_actions, tools FROM ai_connectors WHERE owner = ${user.email} AND enabled ORDER BY created_at`;
  const toolset = buildToolset(String(profile[0]?.plugins ?? "").split(",").filter(Boolean), connectors as ConnectorRow[]);
  ctx.tools = toolset.length > 0;
  // "Approve" on a pending action: the call is taken from the saved answer, not from the browser.
  let approved: { fn: string; args: Record<string, unknown> } | null = null;
  if (regenerate && body.approve != null) {
    const last = await sql`SELECT tools FROM ai_messages WHERE chat_id = ${chatId} AND role = 'assistant' ORDER BY id DESC LIMIT 1`;
    const call = ((last[0]?.tools ?? []) as ToolCall[])[Number(body.approve)];
    if (!call?.pending || !call.fn) return NextResponse.json({ error: "bad_request" }, { status: 400 });
    approved = { fn: call.fn, args: call.args ?? {} };
  }

  // Edit: drop the edited message and everything after it, then send the new text in its place.
  const editFrom = /^\d+$/.test(String(body.editFrom ?? "")) ? String(body.editFrom) : null;
  if (editFrom && !compare) await sql`DELETE FROM ai_messages WHERE chat_id = ${chatId} AND id >= ${editFrom}::bigint`;

  let userMessageId = "";
  if (compare) {
    // Compare: answer the last question again with another model; nothing is changed or saved.
  } else if (regenerate) {
    // Regenerate: remove the answers after the last question and answer it again.
    await sql`DELETE FROM ai_messages WHERE chat_id = ${chatId} AND role = 'assistant'
      AND id > COALESCE((SELECT max(id) FROM ai_messages WHERE chat_id = ${chatId} AND role = 'user'), 0)`;
  } else {
    const stored: Stored[] = files.map(({ name, type, size, text: t }) => ({ name, type, size, ...(t != null ? { text: t } : {}) }));
    const ins = await sql`INSERT INTO ai_messages (chat_id, role, content, attachments)
      VALUES (${chatId}, 'user', ${text}, ${JSON.stringify(stored)}) RETURNING id`;
    userMessageId = String(ins[0].id);
  }

  const rows = (await sql`SELECT id, role, content, attachments, tools FROM ai_messages WHERE chat_id = ${chatId}
    ORDER BY id DESC LIMIT ${HISTORY}`).reverse();
  // Compare answers the last question again: it gets the tool results the first answer had.
  let previousCalls: ToolCall[] = [];
  if (compare)
    while (rows.length && rows[rows.length - 1].role === "assistant") previousCalls = [...((rows.pop()!.tools ?? []) as ToolCall[]), ...previousCalls];
  if (!rows.length || rows[rows.length - 1].role !== "user") return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const contents = rows.map((m, i) => {
    const parts: Record<string, unknown>[] = partsFor(m.content, (m.attachments ?? []) as Stored[]);
    // Images and PDFs travel with the message they were sent in (not stored).
    if (i === rows.length - 1 && !regenerate && !compare)
      for (const f of files)
        if (f.data)
          parts.push(model.vision ? { inline_data: { mime_type: f.type, data: f.data } } : { text: `\n[${f.name} is attached, but this model can't read images or PDFs. Say so briefly and suggest switching to a Gemini model.]` });
    return { role: m.role === "assistant" ? "model" : "user", parts };
  });

  // Tools run before the answer is written: an approved action as-is, otherwise a quick planning
  // call picks what to run. Their output joins the last message as data for the answering model.
  const toolStart = Date.now();
  let toolCalls: ToolCall[] = [];
  let toolsOff = false;
  if (toolset.length) {
    let context = "";
    try {
      if (approved) {
        const tool = toolset.find((t) => t.fn === approved.fn);
        if (!tool) return NextResponse.json({ error: "bad_request" }, { status: 400 });
        const r = await runTool(tool, approved.args, req.signal);
        toolCalls = [r.call];
        context = toolContext([`${tool.label} · ${tool.name}(${JSON.stringify(approved.args).slice(0, 400)}) was approved by the user, ran, and returned:\n${r.output}`]);
      } else if (compare) {
        const r = await replayCalls(toolset, previousCalls, req.signal);
        toolCalls = r.calls;
        context = r.context;
      } else {
        const r = await planAndRun(toolset, contents, key, req.signal, web);
        toolCalls = r.calls;
        context = r.context;
        toolsOff = r.failed;
      }
    } catch {
      return new NextResponse(null, { status: 499 });
    }
    if (context) contents[contents.length - 1].parts.push({ text: context });
  }

  const payload: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: aiSystemPrompt(user, style, lang, ctx) }] },
    contents,
    generationConfig: { temperature: style === "creative" ? 1 : 0.7, maxOutputTokens: research ? 16384 : 8192 },
    ...(web ? { tools: [{ google_search: {} }] } : {}),
  };
  const noWeb = { ...payload, tools: undefined };

  const ctrl = new AbortController();
  const signal = AbortSignal.any([ctrl.signal, AbortSignal.timeout(Math.max(15_000, 58_000 - (Date.now() - toolStart)))]);
  /** One attempt on one model. Groq and OpenRouter speak the OpenAI chat format. */
  const attempt = async (m: ModelOption, useWeb: boolean): Promise<Response | { failed: number }> => {
    if (m.provider === "rifaq") return callGemini(m.web && useWeb ? payload : noWeb, key, signal, [...MODELS[m.key.slice(6) as ModelKey].ids]);
    if (m.provider === "gemini") return callGemini(m.web && useWeb ? payload : noWeb, key, signal, [m.key.slice(7)]);
    const pk = m.provider === "groq" ? process.env.GROQ_API_KEY : process.env.OPENROUTER_API_KEY;
    // The site's Groq and OpenRouter keys are for the owner's team, not self sign-up members.
    if (!pk || user.role === "member") return { failed: 503 };
    const url = m.provider === "groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
    const messages = [
      { role: "system", content: aiSystemPrompt(user, style, lang, ctx) },
      ...contents.map((c) => ({ role: c.role === "model" ? "assistant" : "user", content: c.parts.map((p) => (p as { text?: string }).text ?? "").join("") })),
    ];
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${pk}`,
        ...(m.provider === "openrouter" ? { "http-referer": new URL(req.url).origin, "x-title": "Rifaq.ai" } : {}),
      },
      body: JSON.stringify({ model: m.key.slice(m.provider.length + 1), messages, stream: true, temperature: style === "creative" ? 1 : 0.7, max_tokens: 8192 }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
    }).catch((e) => {
      if (ctrl.signal.aborted) throw e;
      return null;
    });
    if (res?.ok && res.body) return res;
    console.error("[ai]", m.key, res?.status, (await res?.text().catch(() => ""))?.slice(0, 300));
    return { failed: res?.status ?? 504 };
  };

  // If the chosen model is out of quota or down, the same conversation (same context) goes to the
  // next free model automatically: the Rifaq presets, then Groq and OpenRouter when their keys exist.
  const all = await listModels();
  const chain = [model, ...["rifaq:balanced", "rifaq:fast"].map((k) => all.find((m) => m.key === k)), all.find((m) => m.provider === "groq"), all.find((m) => m.provider === "openrouter")]
    .filter((m, i, arr): m is ModelOption => Boolean(m) && arr.findIndex((x) => x?.key === m!.key) === i);
  let upstream: Response | { failed: number } = { failed: 502 };
  let usedModel = model;
  let webOff = false;
  try {
    // With web search first; if every model refuses (the free search quota runs out before the
    // chat quota does), answer without it rather than not at all.
    for (const useWeb of web ? [true, false] : [false]) {
      for (const m of chain) {
        if (signal.aborted) break;
        upstream = await attempt(m, useWeb);
        usedModel = m;
        if (upstream instanceof Response) break;
      }
      if (upstream instanceof Response || signal.aborted) {
        webOff = web && !useWeb;
        break;
      }
    }
  } catch {
    return new NextResponse(null, { status: 499 });
  }
  if (!(upstream instanceof Response))
    return NextResponse.json({ error: upstream.failed === 429 ? "busy" : "unavailable", chatId, created }, { status: 502 });
  const switched = usedModel.key !== model.key;
  await sql`INSERT INTO ai_usage (owner, day, count) VALUES (${user.email}, (now() AT TIME ZONE 'utc')::date, 1)
    ON CONFLICT (owner, day) DO UPDATE SET count = ai_usage.count + 1`.catch((err) => console.error("[ai] usage count failed", err));

  const reader = upstream.body!.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let full = "";
  let finish = "";
  let blocked = "";
  let gone = false;
  const sources = new Map<string, string>();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (s: string) => {
        if (gone || !s) return;
        try {
          controller.enqueue(encoder.encode(s));
        } catch {
          gone = true;
        }
      };
      const handle = (ev: string) => {
        const data = ev.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("");
        if (!data || data === "[DONE]") return;
        try {
          const json = JSON.parse(data);
          if (json.choices) {
            // OpenAI-format chunk (Groq / OpenRouter).
            const c = json.choices[0];
            if (c?.finish_reason) finish = c.finish_reason === "length" ? "MAX_TOKENS" : c.finish_reason === "content_filter" ? "SAFETY" : "STOP";
            const t = String(c?.delta?.content ?? "").replaceAll(END, "");
            if (t) {
              full += t;
              send(t);
            }
            return;
          }
          if (json.error) {
            console.error("[ai] stream error", JSON.stringify(json.error).slice(0, 300));
            return;
          }
          if (json.promptFeedback?.blockReason) blocked = json.promptFeedback.blockReason;
          const cand = json.candidates?.[0];
          if (cand?.finishReason) finish = cand.finishReason;
          for (const ch of cand?.groundingMetadata?.groundingChunks ?? [])
            if (ch?.web?.uri && /^https?:\/\//.test(ch.web.uri)) sources.set(ch.web.uri, String(ch.web.title || new URL(ch.web.uri).hostname));
          const t = (cand?.content?.parts ?? [])
            .map((p: { text?: string; thought?: boolean }) => (p.thought ? "" : (p.text ?? "")))
            .join("")
            .replaceAll(END, "");
          if (t) {
            full += t;
            send(t);
          }
        } catch {
          /* partial line */
        }
      };
      let buf = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const events = buf.split(/\r?\n\r?\n/);
          buf = events.pop() ?? "";
          for (const ev of events) handle(ev);
          if (gone) break;
        }
        if (buf.trim()) handle(buf);
      } catch {
        /* upstream dropped: keep what arrived */
      }
      if (sources.size) {
        const list = `\n\n**Sources**\n${[...sources].slice(0, 8).map(([u, t]) => `- [${t.replace(/[[\]]/g, "")}](${u})`).join("\n")}`;
        full += list;
        send(list);
      }
      const status = blocked || ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII"].includes(finish)
        ? "blocked"
        : finish === "MAX_TOKENS" || (signal.aborted && !gone)
          ? "cut"
          : gone
            ? "stopped"
            : full
              ? "ok"
              : "empty";
      let assistantId = "";
      let saved = true;
      // "Remember this": facts the model marked go to the user's memory, and the marker is dropped.
      const facts = [...full.matchAll(/\[\[remember:\s*([^\]\n]{2,300})\]\]/gi)].map((m) => m[1].trim());
      if (facts.length) full = full.replace(/\n?\[\[remember:[^\]\n]*\]\]/gi, "").trimEnd();
      try {
        if (facts.length && !compare)
          await sql`INSERT INTO ai_profile (owner, memory) VALUES (${user.email}, ${facts.map((f) => `- ${f}`).join("\n")})
            ON CONFLICT (owner) DO UPDATE SET memory = left(trim(both E'\n' from ai_profile.memory || E'\n' || EXCLUDED.memory), 6000)`;
        if (compare) {
          /* not saved */
        } else if (full.trim()) {
          const ins = await sql`INSERT INTO ai_messages (chat_id, role, content, model, tools)
            VALUES (${chatId}, 'assistant', ${full}, ${usedModel.label}, ${toolCalls.length ? JSON.stringify(toolCalls) : null}) RETURNING id`;
          assistantId = String(ins[0].id);
        }
        if (!compare) await sql`UPDATE ai_chats SET updated_at = now() WHERE id = ${chatId}`;
      } catch (err) {
        // The answer was shown; tell the client it wasn't saved rather than failing silently.
        console.error("[ai] saving answer failed", err);
        saved = false;
      }
      send(END + JSON.stringify({ status, assistantId, userMessageId, chatId, saved, model: usedModel.label, switched, remembered: facts.length, webOff, tools: toolCalls, toolsOff }));
      if (!gone) controller.close();
    },
    cancel() {
      // The user pressed Stop or left: stop reading, still save the partial answer above.
      gone = true;
      ctrl.abort();
      reader.cancel().catch(() => {});
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "x-chat-id": chatId,
      "x-user-message-id": userMessageId,
      "x-chat-created": created ? "1" : "0",
      "x-model": encodeURIComponent(usedModel.label),
      "x-model-switched": switched ? "1" : "0",
    },
  });
});
