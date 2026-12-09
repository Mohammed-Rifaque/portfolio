import "server-only";
import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db";

/** Shared by /api/track (events from the page) and server routes that count things themselves. */
export const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|vercel-screenshot|facebookexternalhit|whatsapp/i;

export function device(ua: string) {
  if (/ipad|tablet/i.test(ua)) return "tablet";
  if (/mobi|iphone|android/i.test(ua)) return "mobile";
  return "desktop";
}
export function browser(ua: string) {
  if (/edg\//i.test(ua)) return "Edge";
  if (/chrome|crios/i.test(ua)) return "Chrome";
  if (/firefox|fxios/i.test(ua)) return "Firefox";
  if (/safari/i.test(ua)) return "Safari";
  return "Other";
}
/** Vercel sends the visitor's city URL-encoded (e.g. "Doha", "New%20York"); the IP itself is never stored. */
export function city(req: NextRequest) {
  const raw = req.headers.get("x-vercel-ip-city");
  if (!raw) return null;
  try {
    return decodeURIComponent(raw).slice(0, 80);
  } catch {
    return raw.slice(0, 80);
  }
}
export function referrerHost(ref: unknown, host: string | null) {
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
export function visitorId(req: NextRequest, ua: string) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "0.0.0.0";
  const day = new Date().toISOString().slice(0, 10);
  const salt = process.env.AUTH_SECRET || process.env.CONTENTFUL_REVALIDATE_SECRET || "portfolio";
  return createHash("sha256").update(`${salt}|${day}|${ip}|${ua}`).digest("hex").slice(0, 24);
}

/** Stores one event. Bots and a missing database are skipped silently. */
export async function recordEvent(
  req: NextRequest,
  e: { type: string; path?: string | null; locale?: string | null; referrer?: unknown; meta?: Record<string, string> },
) {
  const sql = await db();
  const ua = req.headers.get("user-agent") || "";
  if (!sql || BOT.test(ua)) return;
  await sql`
    INSERT INTO events (type, path, locale, referrer, country, city, device, browser, visitor, meta)
    VALUES (
      ${e.type},
      ${e.path ?? null},
      ${e.locale ?? null},
      ${referrerHost(e.referrer, req.nextUrl.hostname.replace(/^www\./, ""))},
      ${req.headers.get("x-vercel-ip-country")},
      ${city(req)},
      ${device(ua)},
      ${browser(ua)},
      ${visitorId(req, ua)},
      ${JSON.stringify(e.meta ?? {})}
    )`;
}
