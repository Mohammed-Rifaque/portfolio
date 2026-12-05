import { NextResponse, type NextRequest } from "next/server";
import { SITE_URL } from "@/lib/site";

/**
 * Cloud read-aloud for Rifaq.ai when the visitor's device has no voice for a language
 * (e.g. Malayalam or Urdu on most Macs). Uses Gemini's text-to-speech model with the same key
 * as the chat, and returns a WAV file the browser can play.
 *
 * Env: GEMINI_API_KEY; optional GEMINI_TTS_MODEL and GEMINI_TTS_VOICE.
 */

export const maxDuration = 60;

const MAX_CHARS = 1500;
const LIMIT = 15; // requests per visitor…
const WINDOW_MS = 10 * 60 * 1000; // …per 10 minutes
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
  if (!origin) return true;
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

/** Gemini returns raw 16-bit PCM; wrap it in a WAV header so <audio> can play it. */
function wav(pcm: Buffer, rate: number) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

const LANGS: Record<string, string> = {
  ar: "Arabic",
  hi: "Hindi",
  ur: "Urdu",
  ta: "Tamil",
  ml: "Malayalam",
  kn: "Kannada",
  te: "Telugu",
  bn: "Bengali",
  en: "English",
};

export async function POST(req: NextRequest) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  if (!sameOrigin(req))
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip))
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  let body: { text?: unknown; lang?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const text =
    typeof body.text === "string" ? body.text.trim().slice(0, MAX_CHARS) : "";
  const lang = typeof body.lang === "string" ? body.lang.slice(0, 5) : "en";
  if (!text)
    return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const models = [
    process.env.GEMINI_TTS_MODEL,
    "gemini-2.5-flash-preview-tts",
    "gemini-2.5-flash-tts",
    "gemini-2.5-pro-preview-tts",
  ].filter(Boolean) as string[];
  const voice = process.env.GEMINI_TTS_VOICE || "Charon"; // a calm, informative male voice
  const prompt = `Read this aloud in ${LANGS[lang] ?? "the language it is written in"}, in a warm, natural, professional tone:\n\n${text}`;

  let last = "";
  for (const model of [...new Set(models)]) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": key,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
              },
            },
          }),
          signal: AbortSignal.any([req.signal, AbortSignal.timeout(50_000)]),
        },
      );
      if (!res.ok) {
        last = `${model} ${res.status}: ${(await res.text()).slice(0, 200)}`;
        if (res.status === 429) break; // out of quota for now — don't burn the other models too
        continue;
      }
      const json = await res.json();
      const part = (json.candidates?.[0]?.content?.parts ?? []).find(
        (p: { inlineData?: { data?: string } }) => p.inlineData?.data,
      );
      if (!part) {
        last = `${model}: no audio`;
        continue;
      }
      const rate = Number(
        /rate=(\d+)/.exec(part.inlineData.mimeType ?? "")?.[1] ?? 24000,
      );
      const audio = wav(Buffer.from(part.inlineData.data, "base64"), rate);
      return new Response(new Uint8Array(audio), {
        headers: {
          "content-type": "audio/wav",
          "cache-control": "no-store",
          "content-length": String(audio.length),
        },
      });
    } catch (err) {
      if (req.signal.aborted) return new NextResponse(null, { status: 499 });
      last = `${model}: ${String(err)}`;
    }
  }
  console.error("[tts] failed", last);
  return NextResponse.json(
    { error: last.includes(" 429") ? "rate_limited" : "upstream" },
    { status: last.includes(" 429") ? 429 : 502 },
  );
}
