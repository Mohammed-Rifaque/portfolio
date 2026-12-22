import { Launch } from "@carbon/icons-react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClickTracker } from "@/components/ClickTracker";
import { ProjectGallery } from "@/components/ProjectGallery";
import { SiteHeader } from "@/components/SiteHeader";
import { ShareButton } from "@/components/ShareButton";
import { SiteFooter } from "@/components/SiteFooter";
import { TechIcon } from "@/components/TechIcon";
import { getContent } from "@/lib/content";
import { isLocale, LOCALES, ui } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;
// New projects added in Contentful work without a rebuild; unknown slugs show the custom 404.
export const dynamicParams = true;

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateStaticParams() {
  const { projects } = await getContent("en", false);
  return LOCALES.flatMap((locale) => projects.filter((p) => p.slug).map((p) => ({ locale, slug: p.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const { projects, profile } = await getContent(locale);
  const p = projects.find((x) => x.slug === slug);
  if (!p) return {};
  const title = `${p.title} — ${profile.name}`;
  const description = (p.client && !p.summary.includes(p.client) ? `${p.client}: ${p.summary}` : p.summary).slice(0, 300);
  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}/projects/${slug}`,
      languages: { ...Object.fromEntries(LOCALES.map((l) => [l, `/${l}/projects/${slug}`])), "x-default": `/en/projects/${slug}` },
    },
    openGraph: { title, description, type: "article", images: p.images.slice(0, 1) },
    twitter: { card: "summary_large_image", title, description, images: p.images.slice(0, 1) },
  };
}

function Block({ lines }: { lines: string[] }) {
  if (lines.every((l) => l.startsWith("- "))) {
    return (
      <ul className="mt-3 space-y-2">
        {lines.map((l) => (
          <li key={l} className="flex gap-3">
            <span aria-hidden="true" className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            <span>{l.slice(2)}</span>
          </li>
        ))}
      </ul>
    );
  }
  return <p className="mt-3">{lines.join(" ")}</p>;
}

/** "https://www.example.com/x" → "example.com", for the 3D browser frame's address bar ("" if there's no valid link). */
function hostOf(url: string) {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : "";
  } catch {
    return "";
  }
}

export default async function ProjectPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const t = ui[locale];
  const { profile, projects, resumes } = await getContent(locale);
  const idx = projects.findIndex((p) => p.slug === slug);
  if (idx < 0) notFound();
  const p = projects[idx];
  const prev = projects[(idx - 1 + projects.length) % projects.length];
  const next = projects[(idx + 1) % projects.length];
  const paragraphs = (p.details || p.summary).split(/\n{2,}/).filter(Boolean);

  const jsonLd = [{
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: p.title,
    description: p.summary,
    url: `${SITE_URL}/${locale}/projects/${slug}`,
    inLanguage: locale,
    image: p.images,
    keywords: p.tags.join(", "),
    creator: { "@type": "Person", name: profile.name, url: `${SITE_URL}/${locale}` },
    ...(p.client ? { sourceOrganization: { "@type": "Organization", name: p.client } } : {}),
    ...(p.url ? { sameAs: p.url } : {}),
  }, {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: profile.name, item: `${SITE_URL}/${locale}` },
      { "@type": "ListItem", position: 2, name: t.nav.work, item: `${SITE_URL}/${locale}#work` },
      { "@type": "ListItem", position: 3, name: p.title, item: `${SITE_URL}/${locale}/projects/${slug}` },
    ],
  }];

  return (
    <>
      <SiteHeader locale={locale} profile={profile} resumes={resumes} base={`/${locale}`} switchPath={`/projects/${slug}`} />
      <main id="main" tabIndex={-1} className="mx-auto max-w-5xl px-4 pb-24 outline-none sm:px-6">
        <span id="top" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <nav aria-label={t.landmarks.breadcrumb} className="pt-10 text-sm">
          <Link href={`/${locale}#work`} className="inline-flex items-center gap-1.5 text-muted transition hover:text-accent">
            <span aria-hidden="true" className="rtl:-scale-x-100">←</span> {t.backToWork}
          </Link>
        </nav>

        <header className="hero-in py-10">
          {p.client && (
            <p className="text-sm font-medium uppercase tracking-wider text-accent">
              <span className="sr-only">{t.client}: </span>
              {p.client}
            </p>
          )}
          <h1 className="font-display mt-3 text-4xl font-bold tracking-tight sm:text-6xl">{p.title}</h1>
          <p className="mt-5 max-w-3xl text-lg leading-relaxed text-muted">{p.summary}</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <ShareButton title={p.title} label={t.share} copied={t.copied} />
            {p.url && (
              <a
                href={p.url}
                target="_blank"
                rel="noreferrer"
                data-track="cta_click"
                data-track-label="visit_live_site"
                data-track-project={p.title}
                className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-bg transition hover:opacity-90"
              >
                {t.visitSite}
                <Launch aria-hidden="true" className="h-4 w-4" />
                <span className="sr-only">{t.newTab}</span>
              </a>
            )}
          </div>
        </header>

        {p.images.length > 0 && (
          <section aria-labelledby="gallery-h" className="py-4">
            <h2 id="gallery-h" className="sr-only">
              {t.gallery}
            </h2>
            <ProjectGallery images={p.images} title={p.title} labels={t.gal} device={hostOf(p.url)} />
          </section>
        )}

        <div className="grid gap-10 py-12 md:grid-cols-[1fr_260px]">
          <section aria-labelledby="role-h">
            <h2 id="role-h" className="font-display text-2xl font-semibold">
              {t.myRole}
            </h2>
            <div className="mt-4 space-y-4 text-lg leading-relaxed text-muted">
              {/* Light formatting from Contentful: "## Heading", "- bullet" lines, blank line = new paragraph */}
              {paragraphs.map((block, bi) => {
                const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
                if (lines[0]?.startsWith("## ")) {
                  return (
                    <div key={bi} className="pt-4">
                      <h3 className="font-display text-xl font-semibold text-text">{lines[0].slice(3)}</h3>
                      {lines.slice(1).length > 0 && <Block lines={lines.slice(1)} />}
                    </div>
                  );
                }
                return <Block key={bi} lines={lines} />;
              })}
            </div>
          </section>
          {p.tags.length > 0 && (
            <aside aria-labelledby="stack-h" className="h-fit rounded-2xl border border-line bg-surface p-5">
              <h2 id="stack-h" className="font-display font-semibold">
                {t.builtWith}
              </h2>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {p.tags.map((tag) => (
                  <li key={tag} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-sm">
                    <TechIcon name={tag} className="h-3.5 w-3.5" />
                    <span dir="ltr">{tag}</span>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>

        {projects.length > 1 && (
          <nav aria-label={`${t.prevProject} / ${t.nextProject}`} className="grid gap-4 border-t border-line pt-10 sm:grid-cols-2">
            <Link href={`/${locale}/projects/${prev.slug}`} className="lift group rounded-2xl border border-line bg-surface p-5 hover:border-accent">
              <span className="text-sm text-muted">
                <span aria-hidden="true" className="inline-block rtl:-scale-x-100">←</span> {t.prevProject}
              </span>
              <span className="font-display mt-1 block text-lg font-semibold">{prev.title}</span>
            </Link>
            <Link href={`/${locale}/projects/${next.slug}`} className="lift group rounded-2xl border border-line bg-surface p-5 text-end hover:border-accent">
              <span className="text-sm text-muted">
                {t.nextProject} <span aria-hidden="true" className="inline-block rtl:-scale-x-100">→</span>
              </span>
              <span className="font-display mt-1 block text-lg font-semibold">{next.title}</span>
            </Link>
          </nav>
        )}
      </main>
      <SiteFooter locale={locale} profile={profile} base={`/${locale}`} />
      <ClickTracker />
    </>
  );
}
