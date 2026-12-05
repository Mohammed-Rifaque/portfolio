import "server-only";
import { createClient, type Asset, type Entry, type EntrySkeletonType } from "contentful";
import { draftMode } from "next/headers";
import { cache } from "react";
import seed from "@/content/seed.json";
import { cmsLocale, type Locale } from "@/lib/i18n";

export type Profile = {
  name: string;
  title: string;
  tagline: string;
  about: string;
  location: string;
  email: string;
  linkedin: string;
  github: string;
  photoUrl: string;
  resumeUrl: string;
};
export type SkillGroup = { name: string; skills: string[]; order: number };
export type Experience = {
  role: string;
  company: string;
  location: string;
  period: string;
  highlights: string[];
  order: number;
};
export type Project = {
  title: string;
  client: string;
  summary: string;
  tags: string[];
  url: string;
  imageUrl: string;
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
export const getContent = cache(async (locale: Locale = "en"): Promise<PortfolioContent> => {
  if (!CONTENTFUL_SPACE_ID || !CONTENTFUL_ACCESS_TOKEN) {
    return { ...(seed as Omit<PortfolioContent, "source" | "preview">), source: "seed", preview: false };
  }
  const preview = Boolean(CONTENTFUL_PREVIEW_TOKEN) && (await draftMode()).isEnabled;

  const client = createClient({
    space: CONTENTFUL_SPACE_ID,
    environment: CONTENTFUL_ENVIRONMENT || "master",
    accessToken: preview ? CONTENTFUL_PREVIEW_TOKEN! : CONTENTFUL_ACCESS_TOKEN,
    host: preview ? "preview.contentful.com" : undefined,
  });

  const [themes, profiles, skills, experiences, projects] = await Promise.all([
    client.getEntries({ locale: cmsLocale(locale), content_type: "theme", limit: 1 }).catch(() => ({ items: [] })),
    client.getEntries({ locale: cmsLocale(locale), content_type: "profile", limit: 1 }),
    client.getEntries({ locale: cmsLocale(locale), content_type: "skillGroup", limit: 100 }),
    client.getEntries({ locale: cmsLocale(locale), content_type: "experience", limit: 100 }),
    client.getEntries({ locale: cmsLocale(locale), content_type: "project", limit: 100 }),
  ]);

  const p = profiles.items[0] ? f(profiles.items[0]) : {};
  const t = themes.items[0] ? f(themes.items[0] as Entry<EntrySkeletonType>) : {};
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
      email: str(p.email),
      linkedin: str(p.linkedin),
      github: str(p.github),
      photoUrl: assetUrl(p.photo),
      resumeUrl: assetUrl(p.resume),
    },
    skillGroups: skills.items
      .map((e) => ({ name: str(f(e).name), skills: list(f(e).skills), order: num(f(e).order) }))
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
          order: num(x.order),
        };
      })
      .sort(byOrder),
    projects: projects.items
      .map((e) => {
        const x = f(e);
        return {
          title: str(x.title),
          client: str(x.client),
          summary: str(x.summary),
          tags: list(x.tags),
          url: str(x.url),
          imageUrl: assetUrl(x.image),
          order: num(x.order),
        };
      })
      .sort(byOrder),
  };
});
