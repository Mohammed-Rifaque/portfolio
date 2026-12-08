import { Fragment, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowIcon,
  GitHubIcon,
  LinkedInIcon,
  MailIcon,
} from "@/components/icons";
import { CarbonIcon } from "@/components/CarbonIcon";
import { ContactForm } from "@/components/ContactForm";
import { getForm } from "@/lib/forms";
import { ProjectGallery } from "@/components/ProjectGallery";
import { ProjectSlider } from "@/components/ProjectSlider";
import { QuickPreview } from "@/components/QuickPreview";
import { ShimmerImage } from "@/components/ShimmerImage";
import { TechIcon } from "@/components/TechIcon";
import { ModuleBoundary } from "@/components/modules/ModuleBoundary";
import type { PortfolioContent } from "@/lib/content";
import { formatDuration, formatMonth, ui, type Locale } from "@/lib/i18n";
import type { Module, ModuleType } from "@/lib/pages";

/**
 * Page-builder renderer. Each Contentful module type maps to one component in REGISTRY; the
 * page simply renders the modules in the order the editor arranged them. Adding a module type =
 * one content type in Contentful + one entry here (TypeScript flags any type left unmapped).
 */

export type ModuleContext = { locale: Locale; content: PortfolioContent };
type Props<T extends ModuleType> = {
  m: Extract<Module, { type: T }>;
  ctx: ModuleContext;
};

// ── Shared bits ──────────────────────────────────────────────────────────

function Section({
  id,
  heading,
  intro,
  children,
  className = "",
}: {
  id: string;
  heading?: string;
  intro?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={`m-${id}`}
      className={`border-t border-line py-16 first:border-t-0 sm:py-20 ${className}`}
    >
      {heading && (
        <h2
          data-reveal
          className="font-display mb-3 text-3xl font-semibold tracking-tight sm:text-4xl"
        >
          {heading}
        </h2>
      )}
      {intro && (
        <p
          data-reveal
          className="mb-8 max-w-3xl text-lg leading-relaxed text-muted"
        >
          {intro}
        </p>
      )}
      {!intro && heading && <div className="mb-7" />}
      {children}
    </section>
  );
}

/** Internal links get the page language and client-side navigation; external ones open in a new tab. */
function SmartLink({
  href,
  locale,
  className,
  children,
  track,
}: {
  href: string;
  locale: Locale;
  className: string;
  children: ReactNode;
  track: string;
}) {
  if (href.startsWith("#"))
    return (
      <a
        href={href}
        className={className}
        data-track="cta_click"
        data-track-label={track}
      >
        {children}
      </a>
    );
  if (href.startsWith("/")) {
    const localized = /^\/(en|ar|hi|ur|ta|ml|kn)(\/|$|#)/.test(href)
      ? href
      : `/${locale}${href === "/" ? "" : href}`;
    return (
      <Link
        href={localized}
        className={className}
        data-track="cta_click"
        data-track-label={track}
      >
        {children}
      </Link>
    );
  }
  if (href.startsWith("mailto:"))
    return (
      <a
        href={href}
        className={className}
        data-track="contact_click"
        data-track-method="email_page"
      >
        {children}
      </a>
    );
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      data-track="cta_click"
      data-track-label={track}
    >
      {children}
    </a>
  );
}

/** Same light text format as project case studies: "## " headings, "- " bullets, blank line = paragraph. */
function RichText({ text }: { text: string }) {
  const blocks = text
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  return (
    <div className="space-y-5 text-lg leading-relaxed text-muted">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        const out: ReactNode[] = [];
        let bullets: string[] = [];
        const flush = () => {
          if (bullets.length)
            out.push(
              <ul key={`u${out.length}`} className="space-y-2">
                {bullets.map((l) => (
                  <li key={l} className="flex gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                    />
                    <span>{l}</span>
                  </li>
                ))}
              </ul>,
            );
          bullets = [];
        };
        for (const raw of lines) {
          const l = raw.trim();
          if (l.startsWith("## ")) {
            flush();
            out.push(
              <h3
                key={`h${out.length}`}
                className="font-display pt-2 text-2xl font-semibold text-text"
              >
                {l.slice(3)}
              </h3>,
            );
          } else if (/^[-•*]\s+/.test(l))
            bullets.push(l.replace(/^[-•*]\s+/, ""));
          else if (l) {
            flush();
            out.push(<p key={`p${out.length}`}>{l}</p>);
          }
        }
        flush();
        return <Fragment key={i}>{out}</Fragment>;
      })}
    </div>
  );
}

const btn = {
  primary:
    "inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-medium text-bg transition hover:opacity-90",
  secondary:
    "inline-flex items-center gap-2 rounded-full border border-line px-6 py-3 font-medium transition hover:border-accent hover:text-accent",
};

// ── Modules ──────────────────────────────────────────────────────────────

function Hero({ m, ctx }: Props<"hero">) {
  const center = m.align === "center";
  return (
    <section
      id={`m-${m.id}`}
      className={`grid items-center gap-10 py-16 sm:py-24 ${m.image && !center ? "md:grid-cols-[1.1fr_1fr]" : ""} ${center ? "text-center" : ""}`}
    >
      <div className={center ? "mx-auto max-w-3xl" : ""}>
        {m.eyebrow && (
          <p className="hero-in font-display text-sm font-medium uppercase tracking-[0.2em] text-accent">
            {m.eyebrow}
          </p>
        )}
        <h1
          style={{ "--d": "80ms" } as React.CSSProperties}
          className="hero-in font-display mt-3 text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl"
        >
          {m.heading}
        </h1>
        {m.subheading && (
          <p
            style={{ "--d": "160ms" } as React.CSSProperties}
            className={`hero-in mt-5 text-lg leading-relaxed text-muted ${center ? "mx-auto max-w-2xl" : "max-w-xl"}`}
          >
            {m.subheading}
          </p>
        )}
        {(m.primary || m.secondary) && (
          <div
            style={{ "--d": "240ms" } as React.CSSProperties}
            className={`hero-in mt-8 flex flex-wrap gap-3 ${center ? "justify-center" : ""}`}
          >
            {m.primary && (
              <SmartLink
                href={m.primary.url}
                locale={ctx.locale}
                className={btn.primary}
                track="page_hero_primary"
              >
                {m.primary.label}
                <ArrowIcon />
              </SmartLink>
            )}
            {m.secondary && (
              <SmartLink
                href={m.secondary.url}
                locale={ctx.locale}
                className={btn.secondary}
                track="page_hero_secondary"
              >
                {m.secondary.label}
              </SmartLink>
            )}
          </div>
        )}
      </div>
      {m.image && (
        <div
          className={`relative overflow-hidden rounded-3xl border border-line bg-surface ${center ? "mx-auto mt-4 w-full max-w-4xl" : ""}`}
          style={{ aspectRatio: `${m.image.width} / ${m.image.height}` }}
        >
          <ShimmerImage
            src={m.image.url}
            alt={m.image.alt}
            fill
            priority
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
      )}
    </section>
  );
}

function Text({ m }: Props<"text">) {
  return (
    <Section id={m.id} heading={m.heading}>
      <div data-reveal className={m.width === "narrow" ? "max-w-3xl" : ""}>
        <RichText text={m.body} />
      </div>
    </Section>
  );
}

function Gallery({ m, ctx }: Props<"gallery">) {
  if (!m.images.length) return null;
  const t = ui[ctx.locale];
  return (
    <Section id={m.id} heading={m.heading}>
      {m.layout === "carousel" ? (
        <ProjectGallery
          images={m.images.map((i) => i.url)}
          title={m.heading || "Gallery"}
          labels={t.gal}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {m.images.map((i, n) => (
            <li
              key={i.url}
              data-reveal
              style={{ "--d": `${(n % 3) * 70}ms` } as React.CSSProperties}
              className="lift relative overflow-hidden rounded-2xl border border-line bg-surface"
            >
              <div className="relative" style={{ aspectRatio: "4 / 3" }}>
                <ShimmerImage
                  src={i.url}
                  alt={i.alt}
                  fill
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover"
                />
              </div>
              {i.alt && <p className="px-4 py-3 text-sm text-muted">{i.alt}</p>}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Projects({ m, ctx }: Props<"projects">) {
  const t = ui[ctx.locale];
  const all = ctx.content.projects;
  let list = m.slugs.length
    ? m.slugs
        .map((s) => all.find((p) => p.slug === s))
        .filter((p): p is (typeof all)[number] => Boolean(p))
    : all;
  if (m.limit > 0) list = list.slice(0, m.limit);
  if (!list.length) return null;
  return (
    <Section id={m.id} heading={m.heading} intro={m.intro}>
      <div className="grid gap-5 md:grid-cols-2">
        {list.map((p, i) => (
          <article
            key={p.slug}
            data-reveal
            style={{ "--d": `${(i % 2) * 90}ms` } as React.CSSProperties}
            className={`lift group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface hover:border-accent ${i === 0 && list.length % 2 === 1 ? "md:col-span-2" : ""}`}
          >
            {p.images.length > 0 && (
              <div className="relative">
                <ProjectSlider
                  images={p.images}
                  title={p.title}
                  slideLabel={t.slide}
                  shotLabel={t.screenshot}
                />
                <QuickPreview
                  images={p.images}
                  title={p.title}
                  label={t.preview_}
                  labels={t.gal}
                />
              </div>
            )}
            <div className="flex flex-1 flex-col p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-accent">
                {p.client}
              </p>
              <h3 className="font-display mt-2 text-2xl font-semibold">
                <Link
                  href={`/${ctx.locale}/projects/${p.slug}`}
                  data-track="project_click"
                  data-track-project={p.title}
                  className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-[var(--accent)]"
                >
                  {p.title}
                  <span
                    aria-hidden="true"
                    className="ms-1 inline-block transition group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1"
                  >
                    →
                  </span>
                </Link>
              </h3>
              <p className="mt-3 flex-1 leading-relaxed text-muted">
                {p.summary}
              </p>
              <ul className="mt-5 flex flex-wrap gap-1.5">
                {p.tags.map((tag) => (
                  <li
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs text-muted"
                  >
                    <TechIcon name={tag} className="h-3 w-3" />
                    <span dir="ltr">{tag}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}

function Skills({ m, ctx }: Props<"skills">) {
  const groups = ctx.content.skillGroups;
  return (
    <Section id={m.id} heading={m.heading} intro={m.intro}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {groups.map((g, i) => (
          <div
            key={g.name}
            data-reveal
            style={{ "--d": `${(i % 4) * 70}ms` } as React.CSSProperties}
            className="lift rounded-2xl border border-line bg-surface p-5 hover:border-accent"
          >
            <h3 className="font-display flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent-soft text-accent">
                <CarbonIcon name={g.icon} />
              </span>
              {g.name}
            </h3>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {g.skills.map((s) => (
                <li
                  key={s}
                  className="inline-flex items-center gap-1.5 rounded-md bg-bg px-2 py-1 text-sm"
                >
                  <TechIcon name={s} />
                  <span dir="ltr">{s}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

function Experience({ m, ctx }: Props<"experience">) {
  const t = ui[ctx.locale];
  return (
    <Section id={m.id} heading={m.heading} intro={m.intro}>
      <ol
        data-reveal-rail
        className="timeline relative space-y-8 ps-8 sm:ps-12"
      >
        {ctx.content.experiences.map((x) => {
          const current = !x.endDate && Boolean(x.startDate);
          const from = formatMonth(x.startDate, ctx.locale);
          const to = x.endDate ? formatMonth(x.endDate, ctx.locale) : t.present;
          const duration = formatDuration(x.startDate, x.endDate, ctx.locale);
          return (
            <li
              key={`${x.company}-${x.order}`}
              data-reveal
              className="relative"
            >
              <span
                aria-hidden="true"
                className="absolute -start-8 top-7 grid h-4 w-4 -translate-x-1/2 place-items-center rounded-full border-2 border-accent bg-bg sm:-start-12 rtl:translate-x-1/2"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              </span>
              <article className="lift rounded-2xl border border-line bg-surface p-5 hover:border-accent sm:p-7">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span
                    dir="auto"
                    className="rounded-full bg-accent-soft px-3 py-1 font-medium text-accent"
                  >
                    {from ? `${from} – ${to}` : x.period}
                  </span>
                  {duration && <span className="text-muted">· {duration}</span>}
                  {current && (
                    <span className="rounded-full border border-accent/40 px-2.5 py-0.5 text-xs font-medium text-accent">
                      {t.current}
                    </span>
                  )}
                </div>
                <h3 className="font-display mt-4 text-xl font-semibold sm:text-2xl">
                  {x.role}
                </h3>
                <p className="mt-1 text-muted">
                  <span className="font-medium text-text" dir="ltr">
                    {x.company}
                  </span>
                  {x.location && <span> · {x.location}</span>}
                </p>
                <ul className="mt-5 space-y-2.5">
                  {x.highlights.map((h) => (
                    <li
                      key={h}
                      className="flex gap-3 leading-relaxed text-muted"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70"
                      />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

function Stats({ m }: Props<"stats">) {
  if (!m.items.length) return null;
  return (
    <Section id={m.id} heading={m.heading}>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {m.items.map((s, i) => (
          <div
            key={`${s.value}-${i}`}
            data-reveal
            style={{ "--d": `${(i % 4) * 70}ms` } as React.CSSProperties}
            className="lift rounded-2xl border border-line bg-surface p-6"
          >
            <dt className="sr-only">{s.label}</dt>
            <dd>
              <span
                className="font-display block text-4xl font-bold tracking-tight text-accent sm:text-5xl"
                dir="ltr"
              >
                {s.value}
              </span>
              <span aria-hidden="true" className="mt-2 block text-muted">
                {s.label}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function Faq({ m }: Props<"faq">) {
  if (!m.items.length) return null;
  return (
    <Section id={m.id} heading={m.heading}>
      <div className="max-w-3xl divide-y divide-line rounded-2xl border border-line bg-surface">
        {m.items.map((f, i) => (
          <details key={i} data-reveal className="group px-5 py-4 sm:px-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium marker:hidden">
              {f.q}
              <span
                aria-hidden="true"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-muted transition group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <div className="mt-3 text-muted">
              <RichText text={f.a} />
            </div>
          </details>
        ))}
      </div>
    </Section>
  );
}

function Cta({ m, ctx }: Props<"cta">) {
  const accent = m.style === "accent";
  return (
    <section id={`m-${m.id}`} className="py-12">
      <div
        data-reveal
        className={`rounded-3xl px-6 py-12 text-center sm:px-12 ${accent ? "bg-accent text-bg" : "border border-line bg-surface"}`}
      >
        <h2 className="font-display mx-auto max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
          {m.heading}
        </h2>
        {m.text && (
          <p
            className={`mx-auto mt-4 max-w-xl text-lg ${accent ? "opacity-90" : "text-muted"}`}
          >
            {m.text}
          </p>
        )}
        {m.button && (
          <div className="mt-8">
            <SmartLink
              href={m.button.url}
              locale={ctx.locale}
              track="page_cta"
              className={
                accent
                  ? "inline-flex items-center gap-2 rounded-full bg-bg px-6 py-3 font-medium text-text transition hover:opacity-90"
                  : btn.primary
              }
            >
              {m.button.label}
              <ArrowIcon />
            </SmartLink>
          </div>
        )}
      </div>
    </section>
  );
}

/** YouTube (privacy-enhanced), Vimeo, or a direct video file. */
function videoEmbed(
  url: string,
): { kind: "iframe" | "file"; src: string } | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be")
      return {
        kind: "iframe",
        src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`,
      };
    if (host.endsWith("youtube.com")) {
      const id =
        u.searchParams.get("v") ||
        u.pathname.match(/\/(embed|shorts|live)\/([\w-]+)/)?.[2];
      return id
        ? {
            kind: "iframe",
            src: `https://www.youtube-nocookie.com/embed/${id}`,
          }
        : null;
    }
    if (host.endsWith("vimeo.com")) {
      const id = u.pathname.match(/(\d+)/)?.[1];
      return id
        ? { kind: "iframe", src: `https://player.vimeo.com/video/${id}` }
        : null;
    }
    if (/\.(mp4|webm|mov)$/i.test(u.pathname))
      return { kind: "file", src: url };
  } catch {
    /* not a URL */
  }
  return null;
}

function Video({ m }: Props<"video">) {
  const v = videoEmbed(m.url);
  if (!v) return null;
  return (
    <Section id={m.id} heading={m.heading}>
      <figure data-reveal>
        <div
          className="relative overflow-hidden rounded-2xl border border-line bg-surface"
          style={{ aspectRatio: "16 / 9" }}
        >
          {v.kind === "iframe" ? (
            <iframe
              src={v.src}
              title={m.heading || m.caption || "Video"}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="absolute inset-0 h-full w-full"
            />
          ) : (
            <video
              src={v.src}
              controls
              preload="metadata"
              className="absolute inset-0 h-full w-full"
            />
          )}
        </div>
        {m.caption && (
          <figcaption className="mt-3 text-sm text-muted">
            {m.caption}
          </figcaption>
        )}
      </figure>
    </Section>
  );
}

/** Google Maps embed — no API key needed. */
function MapModule({ m, ctx }: Props<"map">) {
  const q =
    m.lat !== undefined && m.lon !== undefined
      ? `${m.lat},${m.lon}`
      : m.address;
  if (!q) return null;
  const src = `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=${m.zoom}&hl=${ctx.locale}&output=embed`;
  const open = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  return (
    <Section id={m.id} heading={m.heading}>
      <figure data-reveal>
        <div
          className="relative overflow-hidden rounded-2xl border border-line bg-surface"
          style={{ aspectRatio: "16 / 9" }}
        >
          <iframe
            src={src}
            title={m.address || m.heading || "Map"}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="absolute inset-0 h-full w-full"
          />
        </div>
        <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
          <span>{m.address}</span>
          <a
            href={open}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent underline-offset-2 hover:underline"
          >
            Google Maps ↗
          </a>
        </figcaption>
      </figure>
    </Section>
  );
}

async function Contact({ m, ctx }: Props<"contact">) {
  const p = ctx.content.profile;
  const t = ui[ctx.locale];
  const form = m.showForm ? await getForm(m.formId, ctx.locale) : null;
  return (
    <section
      id={`m-${m.id}`}
      data-reveal
      className="border-t border-line py-20 text-center first:border-t-0"
    >
      <h2 className="font-display mx-auto max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
        {m.heading || t.contact.title}
      </h2>
      <p className="mx-auto mt-4 max-w-md text-muted">
        {m.text || t.contact.text}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {p.email && (
          <a
            href={`mailto:${p.email}`}
            data-track="contact_click"
            data-track-method="email_page"
            className={btn.primary}
          >
            <MailIcon />
            <span dir="ltr">{p.email}</span>
          </a>
        )}
        {p.linkedin && (
          <a
            href={p.linkedin}
            target="_blank"
            rel="noreferrer"
            data-track="contact_click"
            data-track-method="linkedin_page"
            className={btn.secondary}
          >
            <LinkedInIcon />
            LinkedIn
          </a>
        )}
        {p.github && (
          <a
            href={p.github}
            target="_blank"
            rel="noreferrer"
            data-track="contact_click"
            data-track-method="github_page"
            className={btn.secondary}
          >
            <GitHubIcon />
            GitHub
          </a>
        )}
      </div>
      {form && <ContactForm locale={ctx.locale} form={form} labels={t.form} />}
    </section>
  );
}

// ── Registry ─────────────────────────────────────────────────────────────

const REGISTRY: { [K in ModuleType]: ComponentType<Props<K>> } = {
  hero: Hero,
  text: Text,
  gallery: Gallery,
  projects: Projects,
  skills: Skills,
  experience: Experience,
  stats: Stats,
  faq: Faq,
  cta: Cta,
  video: Video,
  map: MapModule,
  contact: Contact,
};

/** Renders a page's modules in order, each isolated by its own error boundary. */
export function RenderModules({
  modules,
  ctx,
}: {
  modules: Module[];
  ctx: ModuleContext;
}) {
  return (
    <>
      {modules.map((m) => {
        const C = REGISTRY[m.type] as
          ComponentType<{ m: Module; ctx: ModuleContext }> | undefined;
        if (!C) return null; // unknown type: skip safely
        return (
          <ModuleBoundary key={m.id} type={m.type}>
            <C m={m} ctx={ctx} />
          </ModuleBoundary>
        );
      })}
    </>
  );
}
