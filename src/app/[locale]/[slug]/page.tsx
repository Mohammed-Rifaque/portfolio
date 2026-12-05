import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClickTracker } from "@/components/ClickTracker";
import { RenderModules } from "@/components/modules";
import { RevealObserver } from "@/components/RevealObserver";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getContent } from "@/lib/content";
import { isLocale, LOCALES, ui } from "@/lib/i18n";
import { getPage, getPageLinks } from "@/lib/pages";
import { SITE_URL } from "@/lib/site";

/**
 * Page-builder pages: /<language>/<slug>, composed in Contentful (content type "Page").
 * New pages work without a rebuild; unknown slugs show the custom 404.
 */
export const revalidate = 3600;
export const dynamicParams = true;

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateStaticParams() {
  const pages = await getPageLinks("en", false);
  return LOCALES.flatMap((locale) =>
    pages.map((p) => ({ locale, slug: p.slug })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const [page, { profile }] = await Promise.all([
    getPage(slug, locale),
    getContent(locale),
  ]);
  if (!page) return {};
  const title = `${page.seoTitle || page.title} — ${profile.name}`;
  const description = page.seoDescription || profile.tagline;
  const images = page.seoImage
    ? [
        {
          url: page.seoImage.url,
          width: page.seoImage.width,
          height: page.seoImage.height,
          alt: page.seoImage.alt,
        },
      ]
    : undefined;
  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}/${slug}`,
      languages: {
        ...Object.fromEntries(LOCALES.map((l) => [l, `/${l}/${slug}`])),
        "x-default": `/en/${slug}`,
      },
    },
    openGraph: {
      title,
      description,
      type: "website",
      url: `/${locale}/${slug}`,
      images,
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title,
      description,
    },
  };
}

export default async function BuilderPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const [page, content] = await Promise.all([
    getPage(slug, locale),
    getContent(locale),
  ]);
  if (!page) notFound();
  const t = ui[locale];
  // Without a hero module, the page title becomes the main heading.
  const hasHero = page.modules[0]?.type === "hero";

  return (
    <>
      {content.preview && (
        <div className="sticky top-0 z-30 flex items-center justify-center gap-3 bg-accent px-4 py-2 text-sm font-medium text-bg">
          {t.preview}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- API route needs a full request */}
          <a
            href="/api/draft/disable"
            className="rounded-full bg-bg/20 px-3 py-0.5 underline-offset-2 hover:underline"
          >
            {t.exitPreview}
          </a>
        </div>
      )}
      <SiteHeader
        locale={locale}
        profile={content.profile}
        resumes={content.resumes}
        base={`/${locale}`}
        switchPath={`/${slug}`}
      />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto max-w-5xl px-4 pb-16 outline-none sm:px-6"
      >
        <span id="top" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebPage",
              name: page.seoTitle || page.title,
              description: page.seoDescription || undefined,
              url: `${SITE_URL}/${locale}/${slug}`,
              inLanguage: locale,
              author: {
                "@type": "Person",
                name: content.profile.name,
                url: `${SITE_URL}/${locale}`,
              },
            }).replace(/</g, "\\u003c"),
          }}
        />
        {!hasHero && (
          <header className="hero-in pt-16 pb-4 sm:pt-20">
            <h1 className="font-display text-4xl font-bold tracking-tight sm:text-6xl">
              {page.title}
            </h1>
          </header>
        )}
        <RenderModules modules={page.modules} ctx={{ locale, content }} />
      </main>
      <SiteFooter
        locale={locale}
        profile={content.profile}
        base={`/${locale}`}
      />
      <RevealObserver />
      <ClickTracker />
    </>
  );
}
