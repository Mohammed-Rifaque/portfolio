import { NextResponse, type NextRequest } from "next/server";
import { aiUser, safe } from "@/lib/ai";
import { guardedFetch } from "@/lib/aiTools";
import { MAX_BLOCKS, MAX_HTML, frameable, outline, type BrowsePage } from "@/lib/browse";
import { sameOrigin } from "@/lib/gemini";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

/**
 * The Rifaq.ai browser asks this before showing a page: can it be framed, and if not, a readable
 * text version. Signed-in users only; the address must be public (no private network, checked on
 * every redirect) and nothing of the user's (cookies, headers) is sent to it.
 */
export const POST = safe(async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!(await aiUser())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { url?: unknown } | null;
  const raw = typeof body?.url === "string" ? body.url.trim().slice(0, 2000) : "";
  if (!/^https?:\/\//i.test(raw)) return NextResponse.json({ error: "bad_url" }, { status: 400 });

  let res: Response;
  try {
    res = await guardedFetch(raw.replace(/^http:/i, "https:"), {
      headers: { "user-agent": "Mozilla/5.0 (compatible; RifaqAI-Browser/1.0)", accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5", "accept-language": "en" },
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(12_000)]),
    });
  } catch (e) {
    const blocked = e instanceof Error && /isn't allowed/.test(e.message);
    return NextResponse.json({ error: blocked ? "blocked" : "unreachable" }, { status: blocked ? 400 : 502 });
  }
  const url = new URL(res.url || raw);
  const type = res.headers.get("content-type") ?? "";
  const page: BrowsePage = { url: url.href, title: url.hostname, description: "", frameable: frameable(res.headers), blocks: [], links: [] };
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    return NextResponse.json({ ...page, frameable: false, blocks: [{ k: "p", t: `The site answered with an error (${res.status}).` }] });
  }
  if (!/html|xml|text\/plain/i.test(type)) {
    await res.body?.cancel().catch(() => {});
    return NextResponse.json(page);
  }
  // Read at most MAX_HTML characters.
  const reader = res.body?.getReader();
  const dec = new TextDecoder();
  let html = "";
  if (reader) {
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        html += dec.decode(value, { stream: true });
        if (html.length > MAX_HTML) break;
      }
    } finally {
      reader.cancel().catch(() => {});
    }
  }
  const o = /text\/plain/i.test(type) ? { title: "", description: "", links: [], blocks: html.split(/\n{2,}/).slice(0, MAX_BLOCKS).map((t) => ({ k: "p" as const, t: t.trim().slice(0, 1500) })).filter((b) => b.t) } : outline(html, url);
  return NextResponse.json({ ...page, ...o, title: o.title || url.hostname });
});
