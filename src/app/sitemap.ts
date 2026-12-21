import type { MetadataRoute } from "next";
import { getContent } from "@/lib/content";
import { LOCALES } from "@/lib/i18n";
import { getPageLinks } from "@/lib/pages";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

/** /sitemap.xml: home, page-builder pages and project pages, in every language, with hreflang alternates. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ projects }, pages] = await Promise.all([getContent("en", false), getPageLinks("en", false)]);
  const now = new Date();
  const alt = (path: string) => ({ languages: Object.fromEntries(LOCALES.map((l) => [l, `${SITE_URL}/${l}${path}`])) });
  const paths = ["", "/experience", "/card", ...pages.map((p) => `/${p.slug}`), ...projects.filter((p) => p.slug).map((p) => `/projects/${p.slug}`)];
  const extra = ["/resume-builder", "/legal/privacy", "/legal/terms"].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: path === "/resume-builder" ? 0.8 : 0.3,
  }));
  const localized = LOCALES.flatMap((l) =>
    paths.map((path) => ({
      url: `${SITE_URL}/${l}${path}`,
      lastModified: now,
      changeFrequency: path ? ("monthly" as const) : ("weekly" as const),
      priority: path ? 0.7 : 1,
      alternates: alt(path),
    })),
  );
  return [...localized, ...extra];
}
