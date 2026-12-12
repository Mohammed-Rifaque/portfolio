import "server-only";
import {
  createClient,
  type Asset,
  type Entry,
  type EntrySkeletonType,
} from "contentful";
import { draftMode } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { getLanguageSettings } from "@/lib/content";
import { cmsLocale, isMachineTranslated, type Locale } from "@/lib/i18n";
import { translateStrings } from "@/lib/translate";

/**
 * Page builder: pages composed in Contentful from modules (Page → ordered list of module entries).
 * Every module becomes a plain, typed object here; the renderer maps `type` to a component.
 */

export type Img = { url: string; width: number; height: number; alt: string };
type Link = { label: string; url: string };

export type Module =
  | {
      type: "hero";
      id: string;
      eyebrow: string;
      heading: string;
      subheading: string;
      image?: Img;
      primary?: Link;
      secondary?: Link;
      align: "left" | "center";
    }
  | {
      type: "text";
      id: string;
      heading: string;
      body: string;
      width: "narrow" | "wide";
    }
  | {
      type: "gallery";
      id: string;
      heading: string;
      images: Img[];
      layout: "grid" | "carousel";
    }
  | {
      type: "projects";
      id: string;
      heading: string;
      intro: string;
      slugs: string[];
      limit: number;
    }
  | { type: "skills"; id: string; heading: string; intro: string }
  | { type: "experience"; id: string; heading: string; intro: string }
  | {
      type: "stats";
      id: string;
      heading: string;
      items: { value: string; label: string }[];
    }
  | {
      type: "faq";
      id: string;
      heading: string;
      items: { q: string; a: string }[];
    }
  | {
      type: "cta";
      id: string;
      heading: string;
      text: string;
      button?: Link;
      style: "accent" | "subtle";
    }
  | { type: "video"; id: string; heading: string; url: string; caption: string }
  | {
      type: "map";
      id: string;
      heading: string;
      lat?: number;
      lon?: number;
      address: string;
      zoom: number;
    }
  | { type: "contact"; id: string; heading: string; text: string; showForm: boolean; formId: string };

export type ModuleType = Module["type"];

export type Page = {
  title: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  seoImage?: Img;
  showInMenu: boolean;
  menuLabel: string;
  menuOrder: number;
  modules: Module[];
};
export type PageLink = Pick<
  Page,
  "title" | "slug" | "menuLabel" | "showInMenu" | "menuOrder"
>;

const {
  CONTENTFUL_SPACE_ID,
  CONTENTFUL_ACCESS_TOKEN,
  CONTENTFUL_PREVIEW_TOKEN,
  CONTENTFUL_ENVIRONMENT,
} = process.env;

type Fields = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown, d: number) =>
  typeof v === "number" && Number.isFinite(v) ? v : d;

function img(a: unknown): Img | undefined {
  const asset = a as Asset | undefined;
  const file = asset?.fields?.file as
    | {
        url?: string;
        details?: { image?: { width?: number; height?: number } };
      }
    | undefined;
  if (!file?.url) return undefined;
  return {
    url: file.url.startsWith("//") ? `https:${file.url}` : file.url,
    width: file.details?.image?.width ?? 1600,
    height: file.details?.image?.height ?? 900,
    alt: str(asset?.fields?.description) || str(asset?.fields?.title),
  };
}
const link = (label: unknown, url: unknown): Link | undefined =>
  str(label) && str(url) ? { label: str(label), url: str(url) } : undefined;

/** "5+ | Years of experience" lines → stats. */
const parseStats = (s: string) =>
  s
    .split("\n")
    .map((l) => l.split("|").map((x) => x.trim()))
    .filter(([v, l]) => v && l)
    .map(([value, label]) => ({ value, label }));

/** Blocks separated by a blank line: first line = question, the rest = answer. */
const parseFaq = (s: string) =>
  s
    .split(/\n\s*\n/)
    .map((b) => b.trim().split("\n"))
    .filter((lines) => lines.length >= 2 && lines[0].trim())
    .map(([q, ...a]) => ({
      q: q.replace(/^Q:\s*/i, "").trim(),
      a: a
        .join("\n")
        .replace(/^A:\s*/i, "")
        .trim(),
    }));

function toModule(e: Entry<EntrySkeletonType>): Module | null {
  const ct = e.sys.contentType?.sys.id;
  const x = e.fields as Fields;
  const id = e.sys.id;
  const heading = str(x.heading);
  switch (ct) {
    case "moduleHero":
      return {
        type: "hero",
        id,
        eyebrow: str(x.eyebrow),
        heading,
        subheading: str(x.subheading),
        image: img(x.image),
        primary: link(x.primaryLabel, x.primaryUrl),
        secondary: link(x.secondaryLabel, x.secondaryUrl),
        align: x.align === "center" ? "center" : "left",
      };
    case "moduleText":
      return {
        type: "text",
        id,
        heading,
        body: str(x.body),
        width: x.width === "wide" ? "wide" : "narrow",
      };
    case "moduleGallery":
      return {
        type: "gallery",
        id,
        heading,
        images: (Array.isArray(x.images) ? x.images : [])
          .map(img)
          .filter((i): i is Img => Boolean(i)),
        layout: x.layout === "carousel" ? "carousel" : "grid",
      };
    case "moduleProjects":
      return {
        type: "projects",
        id,
        heading,
        intro: str(x.intro),
        slugs: (Array.isArray(x.projects) ? x.projects : [])
          .map((p: Entry<EntrySkeletonType>) =>
            str((p?.fields as Fields)?.slug),
          )
          .filter(Boolean),
        limit: num(x.limit, 0),
      };
    case "moduleSkills":
      return { type: "skills", id, heading, intro: str(x.intro) };
    case "moduleExperience":
      return { type: "experience", id, heading, intro: str(x.intro) };
    case "moduleStats":
      return { type: "stats", id, heading, items: parseStats(str(x.items)) };
    case "moduleFaq":
      return { type: "faq", id, heading, items: parseFaq(str(x.items)) };
    case "moduleCta":
      return {
        type: "cta",
        id,
        heading,
        text: str(x.text),
        button: link(x.buttonLabel, x.buttonUrl),
        style: x.style === "subtle" ? "subtle" : "accent",
      };
    case "moduleVideo":
      return str(x.url)
        ? {
            type: "video",
            id,
            heading,
            url: str(x.url),
            caption: str(x.caption),
          }
        : null;
    case "moduleMap": {
      const loc = x.location as { lat?: number; lon?: number } | undefined;
      return {
        type: "map",
        id,
        heading,
        lat: loc?.lat,
        lon: loc?.lon,
        address: str(x.address),
        zoom: Math.min(18, Math.max(3, num(x.zoom, 12))),
      };
    }
    case "moduleContact":
      return {
        type: "contact",
        id,
        heading,
        text: str(x.text),
        showForm: x.showForm !== false,
        formId: str(((x.form as Entry<EntrySkeletonType> | undefined)?.fields as Fields | undefined)?.formId) || "contact",
      };
    default:
      // Unknown or unpublished module type: skipped safely (the page still renders).
      if (process.env.NODE_ENV !== "production")
        console.warn(`[pages] no renderer for module type "${ct}"`);
      return null;
  }
}

function toPage(e: Entry<EntrySkeletonType>): Page {
  const x = e.fields as Fields;
  return {
    title: str(x.title),
    slug: str(x.slug),
    seoTitle: str(x.seoTitle),
    seoDescription: str(x.seoDescription),
    seoImage: img(x.seoImage),
    showInMenu: x.showInMenu === true,
    menuLabel: str(x.menuLabel),
    menuOrder: num(x.menuOrder, 99),
    modules: (Array.isArray(x.modules) ? x.modules : [])
      // Links to deleted/unpublished entries come back without fields.
      .filter((m: Entry<EntrySkeletonType>) => m?.fields && m.sys?.contentType)
      .map(toModule)
      .filter((m): m is Module => m !== null),
  };
}

async function client(withPreview: boolean) {
  const preview =
    withPreview &&
    Boolean(CONTENTFUL_PREVIEW_TOKEN) &&
    (await draftMode()).isEnabled;
  return createClient({ timeout: 8000, retryLimit: 1,
    space: CONTENTFUL_SPACE_ID!,
    environment: CONTENTFUL_ENVIRONMENT || "master",
    accessToken: preview ? CONTENTFUL_PREVIEW_TOKEN! : CONTENTFUL_ACCESS_TOKEN!,
    host: preview ? "preview.contentful.com" : undefined,
  });
}

// ── Translation for Hindi, Urdu, Tamil, Malayalam, Kannada ───────────────
function pageStrings(p: Page): string[] {
  const out = [
    p.title,
    p.seoTitle,
    p.seoDescription,
    p.menuLabel,
    p.seoImage?.alt ?? "",
  ];
  for (const m of p.modules) {
    out.push(m.heading);
    switch (m.type) {
      case "hero":
        out.push(
          m.eyebrow,
          m.subheading,
          m.primary?.label ?? "",
          m.secondary?.label ?? "",
          m.image?.alt ?? "",
        );
        break;
      case "text":
        out.push(m.body);
        break;
      case "gallery":
        m.images.forEach((i) => out.push(i.alt));
        break;
      case "projects":
      case "skills":
      case "experience":
        out.push(m.intro);
        break;
      case "stats":
        m.items.forEach((i) => out.push(i.label));
        break;
      case "faq":
        m.items.forEach((i) => out.push(i.q, i.a));
        break;
      case "cta":
        out.push(m.text, m.button?.label ?? "");
        break;
      case "video":
        out.push(m.caption);
        break;
      case "map":
        out.push(m.address);
        break;
      case "contact":
        out.push(m.text);
        break;
    }
  }
  return out.filter(Boolean);
}

function applyPage(p: Page, map: Map<string, string>): Page {
  const t = (s: string) => (s && map.get(s)) || s;
  const ti = (i?: Img) => (i ? { ...i, alt: t(i.alt) } : i);
  const tl = (l?: Link) => (l ? { ...l, label: t(l.label) } : l);
  return {
    ...p,
    title: t(p.title),
    seoTitle: t(p.seoTitle),
    seoDescription: t(p.seoDescription),
    menuLabel: t(p.menuLabel),
    seoImage: ti(p.seoImage),
    modules: p.modules.map((m): Module => {
      const heading = t(m.heading);
      switch (m.type) {
        case "hero":
          return {
            ...m,
            heading,
            eyebrow: t(m.eyebrow),
            subheading: t(m.subheading),
            primary: tl(m.primary),
            secondary: tl(m.secondary),
            image: ti(m.image),
          };
        case "text":
          return { ...m, heading, body: t(m.body) };
        case "gallery":
          return { ...m, heading, images: m.images.map((i) => ti(i)!) };
        case "projects":
        case "skills":
        case "experience":
          return { ...m, heading, intro: t(m.intro) };
        case "stats":
          return {
            ...m,
            heading,
            items: m.items.map((i) => ({ ...i, label: t(i.label) })),
          };
        case "faq":
          return {
            ...m,
            heading,
            items: m.items.map((i) => ({ q: t(i.q), a: t(i.a) })),
          };
        case "cta":
          return { ...m, heading, text: t(m.text), button: tl(m.button) };
        case "video":
          return { ...m, heading, caption: t(m.caption) };
        case "map":
          return { ...m, heading, address: t(m.address) };
        case "contact":
          return { ...m, heading, text: t(m.text) };
      }
    }),
  };
}

// ── Public API ───────────────────────────────────────────────────────────

/** One page with its modules, or null if it doesn't exist (or the CMS is unreachable). */
export const getPage = cache(
  async (
    slug: string,
    locale: Locale,
    withPreview = true,
  ): Promise<Page | null> => {
    if (
      !CONTENTFUL_SPACE_ID ||
      !CONTENTFUL_ACCESS_TOKEN ||
      !/^[a-z0-9-]{1,80}$/.test(slug)
    )
      return null;
    try {
      const c = await client(withPreview);
      const { items } = await c.getEntries({
        content_type: "page",
        "fields.slug": slug,
        include: 3,
        limit: 1,
        locale: cmsLocale(locale),
      });
      if (!items[0]) return null;
      const page = toPage(items[0] as Entry<EntrySkeletonType>);
      if (!isMachineTranslated(locale)) return page;
      const { overrides } = await getLanguageSettings();
      return applyPage(
        page,
        await translateStrings(pageStrings(page), locale, overrides[locale]),
      );
    } catch (err) {
      unstable_rethrow(err);
      console.error(
        "[pages] could not load page",
        slug,
        err instanceof Error ? err.message : err,
      );
      return null;
    }
  },
);

/** All pages (title, slug, menu settings) for menus and the sitemap. */
export const getPageLinks = cache(
  async (locale: Locale = "en", withPreview = true): Promise<PageLink[]> => {
    if (!CONTENTFUL_SPACE_ID || !CONTENTFUL_ACCESS_TOKEN) return [];
    try {
      const c = await client(withPreview);
      const { items } = await c.getEntries({
        content_type: "page",
        select: [
          "fields.title",
          "fields.slug",
          "fields.menuLabel",
          "fields.showInMenu",
          "fields.menuOrder",
        ],
        limit: 200,
        locale: cmsLocale(locale),
      });
      let links: PageLink[] = items
        .map((e) => {
          const x = e.fields as Fields;
          return {
            title: str(x.title),
            slug: str(x.slug),
            menuLabel: str(x.menuLabel),
            showInMenu: x.showInMenu === true,
            menuOrder: num(x.menuOrder, 99),
          };
        })
        .filter((p) => p.slug)
        .sort(
          (a, b) => a.menuOrder - b.menuOrder || a.title.localeCompare(b.title),
        );
      if (isMachineTranslated(locale)) {
        const { overrides } = await getLanguageSettings();
        const map = await translateStrings(
          links.flatMap((l) => [l.title, l.menuLabel]),
          locale,
          overrides[locale],
        );
        links = links.map((l) => ({
          ...l,
          title: map.get(l.title) || l.title,
          menuLabel: (l.menuLabel && map.get(l.menuLabel)) || l.menuLabel,
        }));
      }
      return links;
    } catch (err) {
      unstable_rethrow(err);
      console.error(
        "[pages] could not list pages",
        err instanceof Error ? err.message : err,
      );
      return [];
    }
  },
);
