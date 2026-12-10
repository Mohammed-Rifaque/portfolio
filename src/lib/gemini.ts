import "server-only";
import type { NextRequest } from "next/server";
import { SITE_URL } from "@/lib/site";

/** Time allowed for Gemini to start answering before retrying or switching model. */
const FIRST_BYTE_MS = 12_000;
const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Same-site requests only, so other websites can't spend this key's free quota. */
export function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // same-origin fetches from some browsers omit it; rate limiting still applies
  try {
    const o = new URL(origin).host;
    return o === req.nextUrl.host || o === new URL(SITE_URL).host || /^localhost(:\d+)?$|^127\.0\.0\.1(:\d+)?$/.test(o);
  } catch {
    return false;
  }
}

/**
 * Calls Gemini with streaming. Thinking is kept low: the default (medium/high) made Gemini sit
 * silent for 12–45 s before the first token, which ran past the widget's 30 s first-byte limit.
 * Retries a brief overload (429/5xx/slow start) once, then falls back to the lighter model, so a
 * busy moment on Google's side rarely reaches the visitor. A model that rejects the thinking
 * setting (400) is asked again with the older form, then without it.
 */
export async function callGemini(
  payload: Record<string, unknown>,
  key: string,
  signal: AbortSignal,
  models: string[] = [process.env.GEMINI_MODEL || "gemini-flash-latest", process.env.GEMINI_FALLBACK_MODEL || "gemini-flash-lite-latest"],
) {
  let last: { status: number; detail: string } = { status: 502, detail: "" };
  for (const model of [...new Set(models)]) {
    // Gemini 3+ takes thinkingLevel; 2.5 models reject it (400) but take thinkingBudget 0; else none.
    const thinkingConfigs = [{ thinkingLevel: "LOW" }, { thinkingBudget: 0 }, null];
    let t = 0;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (signal.aborted) throw signal.reason;
      // Time-to-first-byte guard only: cleared once headers arrive, so it never cuts a reply mid-stream.
      const ttfb = new AbortController();
      const timer = setTimeout(() => ttfb.abort(new Error("first byte timeout")), FIRST_BYTE_MS);
      const gen = payload.generationConfig as Record<string, unknown>;
      const body = JSON.stringify({
        ...payload,
        generationConfig: thinkingConfigs[t] ? { ...gen, thinkingConfig: thinkingConfigs[t] } : gen,
      });
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
          {
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": key },
            body,
            signal: AbortSignal.any([signal, ttfb.signal]),
          },
        );
        clearTimeout(timer);
        if (res.ok && res.body) return res;
        last = { status: res.status, detail: (await res.text().catch(() => "")).slice(0, 300) };
        if (res.status === 400 && /thinking/i.test(last.detail) && t < thinkingConfigs.length - 1) {
          t++; // this model rejected the thinking setting: try the next form (doesn't count as a retry)
          attempt--;
          continue;
        }
        if (!RETRYABLE.has(res.status)) break; // e.g. bad model name → try the fallback model
      } catch (err) {
        clearTimeout(timer);
        if (signal.aborted) throw err; // visitor closed the chat or left the page
        last = { status: 504, detail: String(err) };
        break; // slow start: go straight to the lighter model rather than waiting again
      }
      await sleep(400 * (attempt + 1) + Math.random() * 300);
    }
  }
  console.error("[chat] Gemini unavailable", last.status, last.detail);
  return { failed: last.status };
}

