import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import type { PortfolioContent } from "@/lib/content";
import { LOCALE_INFO, type Locale } from "@/lib/i18n";

/**
 * Machine translation of CMS content for languages Contentful's free plan can't hold
 * (Hindi, Urdu, Tamil, Malayalam, Kannada).
 *
 * - One Gemini request per language translates every visible string at once.
 * - Results are cached (keyed by a hash of the English text), so Gemini is only called again
 *   when the content changes — normally once per language per edit.
 * - Overrides from the Contentful "Translation" entry for that language always win, so any
 *   phrase can be corrected by hand in the CMS.
 * - If Gemini is unavailable the page simply shows English; the hourly refresh retries.
 */

type Overrides = Record<string, string>;

/** Every string a visitor reads, in a stable order. */
function collect(c: PortfolioContent): string[] {
  const out: string[] = [];
  const add = (s?: string) => {
    if (s && s.trim() && !/^https?:\/\//.test(s)) out.push(s);
  };
  const p = c.profile;
  [p.title, p.tagline, p.about, p.location].forEach(add);
  c.skillGroups.forEach((g) => add(g.name));
  c.experiences.forEach((e) => {
    [e.role, e.location, e.period].forEach(add);
    e.highlights.forEach(add);
  });
  c.projects.forEach((pr) => [pr.client, pr.summary, pr.details].forEach(add));
  c.resumes.forEach((r) => add(r.title));
  return [...new Set(out)];
}

function apply(c: PortfolioContent, map: Map<string, string>): PortfolioContent {
  const tr = (s: string) => (s && map.get(s)) || s;
  return {
    ...c,
    profile: { ...c.profile, title: tr(c.profile.title), tagline: tr(c.profile.tagline), about: tr(c.profile.about), location: tr(c.profile.location) },
    skillGroups: c.skillGroups.map((g) => ({ ...g, name: tr(g.name) })),
    experiences: c.experiences.map((e) => ({
      ...e,
      role: tr(e.role),
      location: tr(e.location),
      period: tr(e.period),
      highlights: e.highlights.map(tr),
    })),
    projects: c.projects.map((pr) => ({ ...pr, client: tr(pr.client), summary: tr(pr.summary), details: tr(pr.details) })),
    resumes: c.resumes.map((r) => ({ ...r, title: tr(r.title) })),
  };
}

async function gemini(strings: string[], language: string): Promise<string[]> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY not set");
  const models = [process.env.GEMINI_MODEL || "gemini-flash-latest", process.env.GEMINI_FALLBACK_MODEL || "gemini-flash-lite-latest"];
  const prompt = `Translate each string in this JSON array from English into ${language}, for a software engineer's portfolio website.
Rules:
- Return ONLY a JSON array of strings, same length (${strings.length}) and same order.
- Natural, professional ${language}; not word-for-word.
- Do NOT translate: names of people, companies, organisations, products or projects (e.g. Qatar Foundation, Education City, Qatar Museums, National Archives of Qatar, Wāthīq, Supreme Committee), technology names (Next.js, React, Vue, Nuxt, Contentful, Redis, WebRTC, WebSocket, TypeScript…), URLs, emails, numbers or dates.
- Keep line breaks and any "## " or "- " at the start of lines exactly where they are.

${JSON.stringify(strings)}`;
  let lastErr: unknown;
  for (const model of [...new Set(models)]) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 60000,
              responseMimeType: "application/json",
              responseSchema: { type: "ARRAY", items: { type: "STRING" } },
            },
          }),
          signal: AbortSignal.timeout(90_000),
        });
        if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
        const json = await res.json();
        const text = (json.candidates?.[0]?.content?.parts ?? [])
          .filter((p: { thought?: boolean }) => !p.thought)
          .map((p: { text?: string }) => p.text ?? "")
          .join("");
        const arr = JSON.parse(text);
        if (!Array.isArray(arr) || arr.length !== strings.length || arr.some((x) => typeof x !== "string")) {
          throw new Error(`Gemini returned ${Array.isArray(arr) ? arr.length : typeof arr} items, expected ${strings.length}`);
        }
        return arr;
      } catch (err) {
        lastErr = err;
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

// Several pages render at once during a build; share one in-flight request per language.
const inflight = new Map<string, Promise<string[]>>();

/** English → translated text for every string on the site in one language (for saving into the CMS). */
export async function translationMap(content: PortfolioContent, locale: Locale, overrides: Overrides = {}) {
  // Wait for Gemini however long it takes (the route allows up to 5 minutes).
  const strings = collect(content);
  const out = await localize(content, locale, overrides, 280_000);
  const translated = collect(out);
  // collect() walks both in the same order; dedupe can shift indexes, so map by walking fields again.
  const map: Record<string, string> = {};
  const pairs: [string | undefined, string | undefined][] = [];
  const p = (a?: string, b?: string) => pairs.push([a, b]);
  p(content.profile.title, out.profile.title);
  p(content.profile.tagline, out.profile.tagline);
  p(content.profile.about, out.profile.about);
  p(content.profile.location, out.profile.location);
  content.skillGroups.forEach((g, i) => p(g.name, out.skillGroups[i]?.name));
  content.experiences.forEach((e, i) => {
    const o = out.experiences[i];
    p(e.role, o?.role);
    p(e.location, o?.location);
    p(e.period, o?.period);
    e.highlights.forEach((h, j) => p(h, o?.highlights[j]));
  });
  content.projects.forEach((pr, i) => {
    const o = out.projects[i];
    p(pr.client, o?.client);
    p(pr.summary, o?.summary);
    p(pr.details, o?.details);
  });
  content.resumes.forEach((r, i) => p(r.title, out.resumes[i]?.title));
  for (const [en, tr] of pairs) if (en && tr && en.trim()) map[en] = tr;
  return { total: strings.length, translated: translated.filter((t, i) => t !== strings[i]).length, map };
}

/**
 * Translates any list of English strings into one language: CMS overrides first, then Gemini
 * (cached) for whatever is missing. Returns English → translation for everything it could do.
 */
export async function translateStrings(
  input: string[],
  locale: Locale,
  overrides: Overrides = {},
  /** Max wait for Gemini; pages use 40 s, the admin export waits as long as it takes. */
  timeoutMs = 40_000,
): Promise<Map<string, string>> {
  const strings = [...new Set(input.filter((s) => s && s.trim() && !/^https?:\/\//.test(s)))];
  const map = new Map<string, string>();
  // Only text without a CMS translation goes to Gemini (none at all once the CMS is filled in).
  const missing = strings.filter((s) => !(typeof overrides[s] === "string" && overrides[s].trim()));
  if (missing.length) {
    const hash = createHash("sha256").update(JSON.stringify(missing)).digest("hex").slice(0, 16);
    const id = `${locale}:${hash}`;
    try {
      if (!inflight.has(id)) {
        const cached = unstable_cache(() => gemini(missing, LOCALE_INFO[locale].english), ["translate", locale, hash], {
          revalidate: 60 * 60 * 24 * 30,
          tags: ["translations"],
        });
        inflight.set(
          id,
          cached().finally(() => setTimeout(() => inflight.delete(id), 60_000)),
        );
      }
      // Never let a slow translation hold up a build or a page: after the timeout show English for
      // now; the next hourly refresh picks the translation up from the cache.
      const machine = await Promise.race([
        inflight.get(id)!,
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${timeoutMs / 1000} s`)), timeoutMs)),
      ]);
      missing.forEach((s, i) => machine[i] && map.set(s, machine[i]));
    } catch (err) {
      console.error(`[translate] ${locale} failed, showing English for now:`, err instanceof Error ? err.message : err);
    }
  }
  for (const [en, txt] of Object.entries(overrides)) if (typeof txt === "string" && txt.trim()) map.set(en, txt);
  return map;
}

export async function localize(
  content: PortfolioContent,
  locale: Locale,
  overrides: Overrides = {},
  timeoutMs = 40_000,
): Promise<PortfolioContent> {
  const strings = collect(content);
  if (!strings.length) return content;
  return apply(content, await translateStrings(strings, locale, overrides, timeoutMs));
}
