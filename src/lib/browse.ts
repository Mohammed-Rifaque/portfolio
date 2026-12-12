/** Pure helpers behind the Rifaq.ai browser: can a page be framed, and its readable outline. */

export const MAX_HTML = 1_500_000;
export const MAX_BLOCKS = 400;
const MAX_LINKS = 120;

export type BrowseBlock = { k: "h" | "p" | "li"; t: string };
export type BrowsePage = {
  url: string;
  title: string;
  description: string;
  /** False when the site forbids being shown inside another page (X-Frame-Options / frame-ancestors). */
  frameable: boolean;
  blocks: BrowseBlock[];
  links: { t: string; u: string }[];
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", copy: "©", middot: "·", bull: "•", laquo: "«", raquo: "»" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : "";
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
// Inline tags vanish (so "<b>word</b>." stays "word."); every other tag separates words.
const INLINE = /<\/?(?:a|abbr|b|bdi|cite|code|em|i|kbd|mark|q|s|small|span|strong|sub|sup|u|var|wbr)\b[^>]*>/gi;
const plain = (s: string) => decode(s.replace(INLINE, "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

/** May this response be shown in a frame on another site? */
export function frameable(h: Headers) {
  if (h.get("x-frame-options")) return false;
  const fa = /frame-ancestors([^;]*)/i.exec(h.get("content-security-policy") ?? "")?.[1];
  return !fa || /(^|\s)\*(\s|$)/.test(fa);
}

/** A readable outline of a page: headings, paragraphs, list items and its links. Text only, no markup. */
export function outline(html: string, base: URL): Pick<BrowsePage, "title" | "description" | "blocks" | "links"> {
  const title = plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").slice(0, 200);
  const description = decode(
    /<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]*content=["']([^"']*)["']/i.exec(html)?.[1] ??
      /<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["'](?:description|og:description)["']/i.exec(html)?.[1] ??
      "",
  ).slice(0, 400);

  let body = /<body[^>]*>([\s\S]*)/i.exec(html)?.[1] ?? html;
  body = body.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|svg|template|iframe|select|form|button)\b[\s\S]*?<\/\1>/gi, " ");

  const links: BrowsePage["links"] = [];
  const seen = new Set<string>();
  for (const m of body.matchAll(/<a\b[^>]*href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    if (links.length >= MAX_LINKS) break;
    const t = plain(m[2]).slice(0, 120);
    let u: URL;
    try {
      u = new URL(decode(m[1]), base);
    } catch {
      continue;
    }
    if (!t || !/^https?:$/.test(u.protocol) || seen.has(u.href)) continue;
    seen.add(u.href);
    links.push({ t, u: u.href });
  }

  const blocks: BrowseBlock[] = [];
  const marked = body
    .replace(/<h[1-6]\b[^>]*>/gi, "\u0001h\u0002")
    .replace(/<li\b[^>]*>/gi, "\u0001li\u0002")
    .replace(/<(p|div|section|article|tr|blockquote|pre|dt|dd|figcaption|br|\/h[1-6]|\/li|\/p|\/div|\/tr)\b[^>]*>/gi, "\u0001p\u0002");
  let last = "";
  for (const part of marked.split("\u0001")) {
    if (blocks.length >= MAX_BLOCKS) break;
    const cut = part.indexOf("\u0002");
    const k = (cut > 0 ? part.slice(0, cut) : "p") as BrowseBlock["k"];
    const t = plain(cut >= 0 ? part.slice(cut + 1) : part).slice(0, 1500);
    if (t.length < 2 || t === last) continue;
    last = t;
    blocks.push({ k: k === "h" || k === "li" ? k : "p", t });
  }
  return { title, description, blocks, links };
}
