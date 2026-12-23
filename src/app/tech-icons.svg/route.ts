import { BRANDS } from "@/components/TechIcon";

export const dynamic = "force-static";

/** Sprite of every brand logo TechIcon can show, one <symbol> each, referenced with <use href="#slug">. */
export function GET() {
  const seen = new Set<string>();
  const symbols = BRANDS.filter(([, b]) => (seen.has(b.slug) ? false : (seen.add(b.slug), true)))
    .map(([, b]) => `<symbol id="${b.slug}" viewBox="0 0 24 24"><path d="${b.path}"/></symbol>`)
    .join("");
  return new Response(`<svg xmlns="http://www.w3.org/2000/svg">${symbols}</svg>`, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
