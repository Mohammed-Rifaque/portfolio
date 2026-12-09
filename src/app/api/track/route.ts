import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { BOT, recordEvent } from "@/lib/events";

// Only these events are stored; anything else is ignored.
const TYPES = new Set([
  "page_view",
  "resume_open",
  "resume_switch",
  "resume_download",
  "language_switch",
  "cta_click",
  "contact_click",
  "project_click",
  "project_preview",
  "share",
  "chat_open",
  "chat_message",
  "chat_voice",
  "contact_submit",
]);
export async function POST(req: NextRequest) {
  const sql = await db();
  const ua = req.headers.get("user-agent") || "";
  if (!sql || BOT.test(ua)) return new NextResponse(null, { status: 204 });

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const type = String(body.type || "");
  if (!TYPES.has(type)) return new NextResponse(null, { status: 400 });

  const clip = (v: unknown, n = 200) => (typeof v === "string" ? v.slice(0, n) : null);
  const meta: Record<string, string> = {};
  if (body.meta && typeof body.meta === "object") {
    for (const [k, v] of Object.entries(body.meta as Record<string, unknown>).slice(0, 8)) {
      if (typeof v === "string" || typeof v === "number") meta[k.slice(0, 40)] = String(v).slice(0, 120);
    }
  }

  await recordEvent(req, {
    type,
    path: clip(body.path),
    locale: clip(body.locale, 5),
    referrer: body.referrer,
    meta,
  });
  return new NextResponse(null, { status: 204 });
}
