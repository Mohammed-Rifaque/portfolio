import type { MetadataRoute } from "next";
import { getContent } from "@/lib/content";
import { LOCALES } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

/** /sitemap.xml: home and every project page, in both languages, with hreflang alternates. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { projects } = await getContent("en", false);
  const now = new Date();
  const alt = (path: string) => ({ languages: Object.fromEntries(LOCALES.map((l) => [l, `${SITE_URL}/${l}${path}`])) });
  const paths = ["", ...projects.filter((p) => p.slug).map((p) => `/projects/${p.slug}`)];
  return LOCALES.flatMap((l) =>
    paths.map((path) => ({
      url: `${SITE_URL}/${l}${path}`,
      lastModified: now,
      changeFrequency: path ? ("monthly" as const) : ("weekly" as const),
      priority: path ? 0.7 : 1,
      alternates: alt(path),
    })),
  );
}
