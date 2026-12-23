import "server-only";
import { createClient, type Asset, type Entry, type EntrySkeletonType } from "contentful";
import { draftMode } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import seed from "@/content/seed.json";
import { cmsLocale, isMachineTranslated, LOCALES, type Locale } from "@/lib/i18n";
import { localize } from "@/lib/translate";

export type Profile = {
  name: string;
  title: string;
  tagline: string;
  about: string;
  location: string;
  hometown: string;
  projectsShipped: number;
  /** Home-page design chosen in Contentful ("editorial" by default). */
  design: string;
  email: string;
  linkedin: string;
  github: string;
  /** Shown on the site with call and WhatsApp links. Empty = hidden. */
  phone: string;
  phone2: string;
  instagram: string;
  photoUrl: string;
  resumeUrl: string;
  /** Google Tag Manager container ID, managed in Contentful. Empty = no tracking. */
  gtmId: string;
};
export type Resume = { title: string; pdfUrl: string; docxUrl: string; isDefault: boolean; order: number };
export type SkillGroup = { name: string; icon: string; skills: string[]; order: number };
export type Experience = {
  role: string;
  company: string;
  location: string;
  period: string;
  highlights: string[];
  /** ISO dates from Contentful; endDate empty = current job. */
  startDate: string;
  endDate: string;
  technologies: string[];
  order: number;
  /** Company logo from Contentful (optional); the timeline shows initials without one. */
  logoUrl: string;
  parentCompany: string;
  /** Logo of the parent company, shown on the "Part of ..." chip (optional). */
  parentLogoUrl: string;
  /** Slugs of the projects done in this job, in the order set in Contentful (unpublished ones are left out). */
  projectSlugs: string[];
};
export type Project = {
  title: string;
  slug: string;
  /** Longer case-study text for the detail page; falls back to the summary. */
  details: string;
  client: string;
  summary: string;
  tags: string[];
  url: string;
  imageUrl: string;
  /** Cover first, then gallery images; the card auto-slides through them. */
  images: string[];
  order: number;
};
export const THEME_KEYS = [
  "lightBackground",
  "lightSurface",
  "lightText",
  "lightAccent",
  "darkBackground",
  "darkSurface",
  "darkText",
  "darkAccent",
] as const;
export type Theme = Record<(typeof THEME_KEYS)[number], string>;

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** Builds the CSS variable block from a theme, dropping anything that isn't a plain hex colour. */
export function themeCss(theme: Partial<Theme>): string {
  const ok = (v?: string) => (v && HEX.test(v) ? v : undefined);
  const block = (sel: string, mode: "light" | "dark") => {
    const vars = [
      ["--bg", ok(theme[`${mode}Background`])],
      ["--surface", ok(theme[`${mode}Surface`])],
      ["--text", ok(theme[`${mode}Text`])],
      ["--accent", ok(theme[`${mode}Accent`])],
    ].filter(([, v]) => v);
    return vars.length ? `${sel}{${vars.map(([k, v]) => `${k}:${v}`).join(";")}}` : "";
  };
  return block(":root", "light") + block(':root[data-theme="dark"]', "dark");
}

export type PortfolioContent = {
  theme: Partial<Theme>;
  profile: Profile;
  skillGroups: SkillGroup[];
  experiences: Experience[];
  projects: Project[];
  /** Default resume first. */
  resumes: Resume[];
  source: "contentful" | "seed";
  /** True when showing unpublished drafts. */
  preview: boolean;
};

const { CONTENTFUL_SPACE_ID, CONTENTFUL_ACCESS_TOKEN, CONTENTFUL_PREVIEW_TOKEN, CONTENTFUL_ENVIRONMENT } =
  process.env;

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

function assetUrl(asset: unknown): string {
  const url = (asset as Asset | undefined)?.fields?.file?.url;
  return typeof url === "string" ? (url.startsWith("//") ? `https:${url}` : url) : "";
}

type Fields = Record<string, unknown>;
const f = (e: Entry<EntrySkeletonType>) => e.fields as Fields;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const num = (v: unknown) => (typeof v === "number" ? v : 99);

/**
 * Loads all portfolio content. When Next.js draft mode is on (turned on by
 * /api/draft from Contentful's "Open preview" button), it reads unpublished
 * drafts from the Preview API instead of published content.
 * Wrapped in cache() so layout, metadata and page share one fetch per request.
 */
/** Built-in content from seed.json: used before Contentful is set up and whenever it's unreachable. */
function seedContent(): PortfolioContent {
  const s = seed as unknown as Omit<PortfolioContent, "source" | "preview" | "resumes">;
  return {
    ...s,
    profile: { ...s.profile, gtmId: "" },
    // seed.json can lag behind the CMS model: fill list fields the page expects, so the backup copy never crashes.
    experiences: (s.experiences ?? []).map((x) => ({
      ...x,
      highlights: x.highlights ?? [],
      technologies: x.technologies ?? [],
      projectSlugs: x.projectSlugs ?? [],
      logoUrl: x.logoUrl ?? "",
      parentCompany: x.parentCompany ?? "",
      parentLogoUrl: x.parentLogoUrl ?? "",
      startDate: x.startDate ?? "",
      endDate: x.endDate ?? "",
    })),
    skillGroups: (s.skillGroups ?? []).map((g) => ({ ...g, skills: g.skills ?? [] })),
    projects: s.projects.map((p, i) => ({
      ...p,
      slug: p.slug || `project-${i + 1}`,
      details: p.details || "",
      images: p.imageUrl ? [p.imageUrl] : [],
    })),
    resumes: s.profile.resumeUrl
      ? [{ title: "Resume", pdfUrl: s.profile.resumeUrl, docxUrl: "", isDefault: true, order: 1 }]
      : [],
    source: "seed",
    preview: false,
  };
}

/**
 * `withPreview: false` is for build-time callers (generateStaticParams, sitemap) that run
 * outside a request, where draft mode can't be read.
 */
export const getContent = cache(async (locale: Locale = "en", withPreview = true): Promise<PortfolioContent> => {
  if (isMachineTranslated(locale)) {
    // English content, translated (cached) — with any hand corrections from the CMS on top.
    const [base, settings] = await Promise.all([getContent("en", withPreview), getLanguageSettings()]);
    return localize(base, locale, settings.overrides[locale]);
  }
  if (!CONTENTFUL_SPACE_ID || !CONTENTFUL_ACCESS_TOKEN) return seedContent();
  try {
    return await fetchContent(locale, withPreview);
  } catch (err) {
    unstable_rethrow(err); // let Next.js handle its own control-flow errors (draft mode, redirects)
    // Never take the site down because the CMS is slow or offline: log it and serve the built-in copy.
    console.error("[content] Contentful request failed, serving built-in content:", err instanceof Error ? err.message : err);
    return seedContent();
  }
});

/**
 * Per-language settings from the Contentful "Translation" content type (one entry per language):
 * `enabled` hides a language from the menu, `overrides` maps an English phrase to a hand-written
 * translation. Missing content type or entries simply mean "all on, no overrides".
 */
export const getLanguageSettings = cache(async (): Promise<{ hidden: Locale[]; overrides: Partial<Record<Locale, Record<string, string>>> }> => {
  const empty = { hidden: [], overrides: {} };
  if (!CONTENTFUL_SPACE_ID || !CONTENTFUL_ACCESS_TOKEN) return empty;
  try {
    const client = createClient({ timeout: 8000, retryLimit: 1, space: CONTENTFUL_SPACE_ID, environment: CONTENTFUL_ENVIRONMENT || "master", accessToken: CONTENTFUL_ACCESS_TOKEN });
    const { items } = await client.getEntries({ content_type: "translation", limit: 50 });
    const hidden: Locale[] = [];
    const overrides: Partial<Record<Locale, Record<string, string>>> = {};
    for (const e of items) {
      const x = f(e);
      const code = str(x.language) as Locale;
      if (!(LOCALES as readonly string[]).includes(code) || code === "en") continue;
      if (x.enabled === false) hidden.push(code);
      if (x.overrides && typeof x.overrides === "object") overrides[code] = x.overrides as Record<string, string>;
    }
    return { hidden, overrides };
  } catch {
    return empty;
  }
});

async function fetchContent(locale: Locale, withPreview: boolean): Promise<PortfolioContent> {
  const preview = withPreview && Boolean(CONTENTFUL_PREVIEW_TOKEN) && (await draftMode()).isEnabled;

  const client = createClient({ timeout: 8000, retryLimit: 1,
    space: CONTENTFUL_SPACE_ID!,
    environment: CONTENTFUL_ENVIRONMENT || "master",
    accessToken: preview ? CONTENTFUL_PREVIEW_TOKEN! : CONTENTFUL_ACCESS_TOKEN!,
    host: preview ? "preview.contentful.com" : undefined,
  });

  const [themes, profiles, skills, experiences, projects] = await Promise.all([
    client.getEntries({ locale: cmsLocale(locale), content_type: "theme", limit: 1 }).catch(() => ({ items: [] })),
    // include: 2 resolves the linked active theme, resumes and their files in one request
    client.getEntries({ locale: cmsLocale(locale), content_type: "profile", limit: 1, include: 2 }),
    client.getEntries({ locale: cmsLocale(locale), content_type: "skillGroup", limit: 100 }),
    client.getEntries({ locale: cmsLocale(locale), content_type: "experience", limit: 100 }),
    client.getEntries({ locale: cmsLocale(locale), content_type: "project", limit: 100 }),
  ]);

  const p = profiles.items[0] ? f(profiles.items[0]) : {};
  // The theme picked in Profile → Active theme; otherwise the first theme entry.
  const active = (p.activeTheme as Entry<EntrySkeletonType> | undefined)?.fields as Fields | undefined;
  const t = active ?? (themes.items[0] ? f(themes.items[0] as Entry<EntrySkeletonType>) : {});
  const theme: Partial<Theme> = {};
  for (const k of THEME_KEYS) if (str(t[k])) theme[k] = str(t[k]);

  return {
    source: "contentful",
    preview,
    theme,
    profile: {
      name: str(p.name),
      title: str(p.title),
      tagline: str(p.tagline),
      about: str(p.about),
      location: str(p.location),
      hometown: str(p.hometown),
      projectsShipped: typeof p.projectsShipped === "number" ? p.projectsShipped : 0,
      design: str(p.design) || "editorial",
      email: str(p.email),
      linkedin: str(p.linkedin),
      github: str(p.github),
      phone: str(p.phone),
      phone2: str(p.phone2),
      instagram: str(p.instagram),
      photoUrl: assetUrl(p.photo),
      resumeUrl: assetUrl(p.resume),
      gtmId: /^GTM-[A-Z0-9]{4,12}$/.test(str(p.gtmId)) ? str(p.gtmId) : "",
    },
    resumes: (() => {
      const linked = (Array.isArray(p.resumes) ? p.resumes : [])
        .map((e: Entry<EntrySkeletonType>) => e?.fields as Fields | undefined)
        .filter((x): x is Fields => Boolean(x && assetUrl(x.pdf)))
        .map((x) => ({
          title: str(x.title),
          pdfUrl: assetUrl(x.pdf),
          docxUrl: assetUrl(x.docx),
          isDefault: x.isDefault === true,
          order: num(x.order),
        }))
        .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.order - b.order);
      if (linked.length) return linked;
      const legacy = assetUrl(p.resume);
      return legacy ? [{ title: "", pdfUrl: legacy, docxUrl: "", isDefault: true, order: 1 }] : [];
    })(),
    skillGroups: skills.items
      .map((e) => ({ name: str(f(e).name), icon: str(f(e).icon), skills: list(f(e).skills), order: num(f(e).order) }))
      .sort(byOrder),
    experiences: experiences.items
      .map((e) => {
        const x = f(e);
        return {
          role: str(x.role),
          company: str(x.company),
          location: str(x.location),
          period: str(x.period),
          highlights: list(x.highlights),
          startDate: str(x.startDate),
          endDate: str(x.endDate),
          technologies: list(x.technologies),
          order: num(x.order),
          logoUrl: assetUrl(x.logo),
          parentCompany: str(x.parentCompany),
          parentLogoUrl: assetUrl(x.parentLogo),
          projectSlugs: Array.isArray(x.projects)
            ? x.projects.map((p: unknown) => str((p as { fields?: { slug?: unknown } })?.fields?.slug)).filter(Boolean)
            : [],
        };
      })
      .sort(byOrder),
    projects: projects.items
      .map((e) => {
        const x = f(e);
        return {
          title: str(x.title),
          slug: str(x.slug),
          details: str(x.details),
          client: str(x.client),
          summary: str(x.summary),
          tags: list(x.tags),
          url: str(x.url),
          imageUrl: assetUrl(x.image),
          images: [assetUrl(x.image), ...(Array.isArray(x.gallery) ? x.gallery.map(assetUrl) : [])].filter(Boolean),
          order: num(x.order),
        };
      })
      .sort(byOrder),
  };
}

/** Every theme in Contentful, as ready-to-inject CSS (used by the Rifaq.ai theme picker). */
export const listThemes = cache(async (): Promise<{ name: string; css: string }[]> => {
  if (!CONTENTFUL_SPACE_ID || !CONTENTFUL_ACCESS_TOKEN) return [];
  try {
    const client = createClient({ timeout: 8000, retryLimit: 1, space: CONTENTFUL_SPACE_ID, environment: CONTENTFUL_ENVIRONMENT || "master", accessToken: CONTENTFUL_ACCESS_TOKEN });
    const res = await client.getEntries({ content_type: "theme", limit: 30 });
    return res.items
      .map((e) => {
        const x = f(e as Entry<EntrySkeletonType>);
        const theme: Partial<Theme> = {};
        for (const k of THEME_KEYS) if (str(x[k])) theme[k] = str(x[k]);
        return { name: str(x.name), css: themeCss(theme) };
      })
      .filter((x) => x.name && x.css)
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
});
