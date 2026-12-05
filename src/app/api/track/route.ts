import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";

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
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|vercel-screenshot|facebookexternalhit|whatsapp/i;

function device(ua: string) {
  if (/ipad|tablet/i.test(ua)) return "tablet";
  if (/mobi|iphone|android/i.test(ua)) return "mobile";
  return "desktop";
}
function browser(ua: string) {
  if (/edg\//i.test(ua)) return "Edge";
  if (/chrome|crios/i.test(ua)) return "Chrome";
  if (/firefox|fxios/i.test(ua)) return "Firefox";
  if (/safari/i.test(ua)) return "Safari";
  return "Other";
}
/** Vercel sends the visitor's city URL-encoded (e.g. "Doha", "New%20York"); the IP itself is never stored. */
function city(req: NextRequest) {
  const raw = req.headers.get("x-vercel-ip-city");
  if (!raw) return null;
  try {
    return decodeURIComponent(raw).slice(0, 80);
  } catch {
    return raw.slice(0, 80);
  }
}
function referrerHost(ref: unknown, host: string | null) {
  if (typeof ref !== "string" || !ref) return null;
  try {
    const h = new URL(ref).hostname.replace(/^www\./, "");
    return h === host ? null : h; // internal navigation isn't a referrer
  } catch {
    return null;
  }
}

/**
 * Privacy-friendly visitor counting: no cookies and no stored IPs. A visitor is a one-way
 * hash of (daily salt + IP + user agent), so the same person counts once per day and the
 * value can't be traced back or linked across days.
 */
function visitorId(req: NextRequest, ua: string) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "0.0.0.0";
  const day = new Date().toISOString().slice(0, 10);
  const salt = process.env.AUTH_SECRET || process.env.CONTENTFUL_REVALIDATE_SECRET || "portfolio";
  return createHash("sha256").update(`${salt}|${day}|${ip}|${ua}`).digest("hex").slice(0, 24);
}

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

  await sql`
    INSERT INTO events (type, path, locale, referrer, country, city, device, browser, visitor, meta)
    VALUES (
      ${type},
      ${clip(body.path)},
      ${clip(body.locale, 5)},
      ${referrerHost(body.referrer, req.nextUrl.hostname.replace(/^www\./, ""))},
      ${req.headers.get("x-vercel-ip-country")},
      ${city(req)},
      ${device(ua)},
      ${browser(ua)},
      ${visitorId(req, ua)},
      ${JSON.stringify(meta)}
    )`;
  return new NextResponse(null, { status: 204 });
}
