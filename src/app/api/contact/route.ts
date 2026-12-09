import { after, NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { validateForm } from "@/lib/form-schema";
import { getForm } from "@/lib/forms";
import { isLocale } from "@/lib/i18n";
import { sendContactMail } from "@/lib/mail";
import { SITE_URL } from "@/lib/site";

/**
 * Contact form endpoint. Layers of spam protection, cheapest first:
 *  1. same-site requests only        2. per-visitor rate limit (5 per hour)
 *  3. hidden honeypot field          4. "filled in too fast" check (under 3 s = bot)
 *  5. Google reCAPTCHA v3 score (when RECAPTCHA_SECRET_KEY is set)
 * Messages are stored in Postgres and shown in the dashboard (Messages), with the sender's IP,
 * approximate location, device and browser to help spot spam (the form tells senders this).
 * Each saved message is also emailed via Gmail (see lib/mail.ts), after the response is sent.
 */

const LIMIT = 5;
const WINDOW_MS = 60 * 60 * 1000;
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > LIMIT;
}

function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return false; // browsers always send Origin on POST from a page
  try {
    const o = new URL(origin).host;
    return (
      o === req.nextUrl.host ||
      o === new URL(SITE_URL).host ||
      /^localhost(:\d+)?$|^127\.0\.0\.1(:\d+)?$/.test(o)
    );
  } catch {
    return false;
  }
}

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

const clean = (v: unknown, max: number) =>
  typeof v === "string"
    ? v
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "") // control characters
        .trim()
        .slice(0, max)
    : "";

async function verifyCaptcha(
  token: string,
  ip: string,
): Promise<{ ok: boolean; score?: number }> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) return { ok: true }; // not configured yet: rely on the other checks
  if (!token) return { ok: false };
  try {
    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(8000),
    });
    const j = (await res.json()) as {
      success?: boolean;
      score?: number;
      action?: string;
    };
    const ok =
      Boolean(j.success) &&
      j.action === "contact" &&
      (j.score ?? 0) >= Number(process.env.RECAPTCHA_MIN_SCORE || 0.5);
    return { ok, score: j.score };
  } catch {
    // Google unreachable: don't lose a real message; it's still rate-limited and honeypotted.
    return { ok: true };
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req))
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (Number(req.headers.get("content-length") || 0) > 20_000)
    return NextResponse.json({ error: "too_long" }, { status: 413 });
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip))
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  // Bots fill every field and submit instantly; pretend success so they don't retry.
  const elapsed = Date.now() - Number(body.startedAt || 0);
  if (clean(body.website, 200) || !Number.isFinite(elapsed) || elapsed < 3000)
    return NextResponse.json({ ok: true });

  // Validate against the form as defined in the CMS (same rules the browser showed).
  const locale =
    typeof body.locale === "string" && isLocale(body.locale)
      ? body.locale
      : "en";
  const formId =
    typeof body.formId === "string" && /^[a-z0-9-]{1,40}$/.test(body.formId)
      ? body.formId
      : "contact";
  const def = await getForm(formId, locale);
  const input =
    body.values && typeof body.values === "object"
      ? (body.values as Record<string, unknown>)
      : {};
  const { values, errors } = validateForm(def, input);
  if (Object.keys(errors).length)
    return NextResponse.json({ error: "invalid", errors }, { status: 422 });

  // Pull out name / email / message for the inbox list; every answer is also kept in `data`.
  const pick = (pred: (f: (typeof def.fields)[number]) => boolean) =>
    values[def.fields.find(pred)?.key ?? ""] ?? "";
  const email = (values.email || pick((f) => f.type === "email")).toLowerCase();
  const name = values.name || pick((f) => f.type === "text");
  const message = values.message || pick((f) => f.type === "textarea");
  const answers = def.fields.map((f) => ({
    key: f.key,
    label: f.label,
    value: values[f.key],
  }));

  const captcha = await verifyCaptcha(clean(body.token, 4000), ip);
  if (!captcha.ok)
    return NextResponse.json({ error: "captcha" }, { status: 400 });

  const sql = await db();
  if (!sql) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  let city = req.headers.get("x-vercel-ip-city");
  try {
    city = city ? decodeURIComponent(city) : null;
  } catch {
    /* keep raw */
  }
  try {
    const ua = req.headers.get("user-agent") || "";
    let region = req.headers.get("x-vercel-ip-country-region");
    try {
      region = region ? decodeURIComponent(region) : null;
    } catch {
      /* keep raw */
    }
    await sql`
      INSERT INTO messages (name, email, message, form_id, data, locale, page, country, region, city, score, ip, device, browser, referrer)
      VALUES (${name}, ${email}, ${message}, ${formId}, ${JSON.stringify(answers)}, ${locale}, ${clean(body.page, 200) || null},
              ${req.headers.get("x-vercel-ip-country")}, ${region}, ${city}, ${captcha.score ?? null},
              ${ip === "local" ? null : ip}, ${device(ua)}, ${browser(ua)}, ${clean(body.referrer, 300) || null})`;
  } catch (err) {
    console.error("[contact] could not save message", err);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
  // Email a copy once the visitor has their answer; a mail failure never loses the message.
  const ua = req.headers.get("user-agent") || "";
  const country = req.headers.get("x-vercel-ip-country");
  after(() =>
    sendContactMail({
      name,
      email,
      answers,
      page: clean(body.page, 200) || null,
      place: [city, country].filter(Boolean).join(", ") || null,
      device: `${device(ua)}, ${browser(ua)}`,
      adminUrl: `${SITE_URL}/admin/messages`,
    }).catch((err) => console.error("[contact] email failed", err)),
  );
  return NextResponse.json({ ok: true });
}
