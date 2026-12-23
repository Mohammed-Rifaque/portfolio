import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GoogleTagManager } from "@next/third-parties/google";
import {
  Almarai,
  Fraunces,
  Inter,
  Noto_Sans_Arabic,
  Noto_Sans_Devanagari,
  Noto_Sans_Kannada,
  Noto_Sans_Malayalam,
  Noto_Sans_Tamil,
} from "next/font/google";
import { getContent, themeCss } from "@/lib/content";
import { LOCALE_INFO, LOCALES, dir, isLocale, ui } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { ThemeKeeper } from "@/components/ThemeKeeper";
import { OfflineSupport } from "@/components/OfflineSupport";
import { ChatWidgetLazy as ChatWidget } from "@/components/ChatWidgetLazy";
import { Toaster } from "@/components/Toaster";
import "../globals.css";

const body = Inter({ variable: "--font-latin-body", subsets: ["latin"] });
// Editorial pairing: Fraunces (a soft, characterful serif) for headings, Inter for reading text.
const display = Fraunces({ variable: "--font-latin-display", subsets: ["latin"], axes: ["opsz", "SOFT"] });
// Arabic: Almarai, a clean geometric sans close to DIN Next Arabic. Not preloaded: the arabic
// unicode-range means only Arabic/Urdu pages (or Arabic words) download it.
const arabic = Almarai({ variable: "--font-arabic", subsets: ["arabic"], weight: ["400", "700", "800"], display: "swap", preload: false });
// Script fonts for the other languages; not preloaded, so only the page's own script is downloaded.
const devanagari = Noto_Sans_Devanagari({ variable: "--font-deva", subsets: ["devanagari"], weight: ["400", "600", "700"], preload: false });
const tamil = Noto_Sans_Tamil({ variable: "--font-tamil", subsets: ["tamil"], weight: ["400", "600", "700"], preload: false });
const malayalam = Noto_Sans_Malayalam({ variable: "--font-malayalam", subsets: ["malayalam"], weight: ["400", "600", "700"], preload: false });
const kannada = Noto_Sans_Kannada({ variable: "--font-kannada", subsets: ["kannada"], weight: ["400", "600", "700"], preload: false });
// Urdu: a clean Naskh-style sans (full Urdu coverage: ٹ ڈ ڑ ں ھ ے ۓ) rather than Nastaliq, which reads poorly in UI text.
const urdu = Noto_Sans_Arabic({ variable: "--font-urdu", subsets: ["arabic"], weight: ["400", "600", "700"], display: "swap", preload: false });
const scripts = [devanagari, tamil, malayalam, kannada, urdu].map((f) => f.variable).join(" ");

// No `dynamicParams = false` here: it would also block page-builder pages and projects added in
// Contentful after the last build. Unknown languages are rejected below with notFound().
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const { profile, skillGroups } = await getContent(locale);
  const title = `${profile.name} — ${profile.title}`;
  // Written per language for search results (140–160 characters); the CMS tagline is the fallback.
  const description = ui[locale].metaDescription || profile.tagline;
  const verification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s` },
    description,
    applicationName: profile.name,
    authors: [{ name: profile.name, url: `${SITE_URL}/${locale}` }],
    creator: profile.name,
    keywords: skillGroups.flatMap((g) => g.skills).slice(0, 30),
    alternates: { canonical: `/${locale}`, languages: { ...Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])), "x-default": "/en" } },
    openGraph: {
      title,
      description,
      type: "profile",
      url: `/${locale}`,
      siteName: profile.name,
      locale: LOCALE_INFO[locale].og,
      alternateLocale: LOCALES.filter((l) => l !== locale).map((l) => LOCALE_INFO[l].og),
    },
    // The share image comes from opengraph-image.tsx in this folder.
    twitter: { card: "summary_large_image", title, description },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    formatDetection: { telephone: false },
    ...(verification ? { verification: { google: verification } } : {}),
  };
}

// Sets the theme before paint so there is no flash of the wrong colours.
const themeScript = `(function(){document.documentElement.classList.add("js");try{var t=localStorage.getItem("theme");if(!t){t="dark"}document.documentElement.dataset.theme=t;var a=localStorage.getItem("accent");if(a)document.documentElement.dataset.accent=a}catch(e){document.documentElement.dataset.theme="dark"}})()`;

export default async function RootLayout({ children, params }: Readonly<{ children: React.ReactNode } & Props>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { theme, profile } = await getContent(locale);
  return (
    <html lang={locale} dir={dir(locale)} data-scroll-behavior="smooth" suppressHydrationWarning>
      {/* GTM container ID comes from Contentful (Profile → Google Tag Manager ID); no ID = no tracking. */}
      {profile.gtmId && <GoogleTagManager gtmId={profile.gtmId} dataLayer={{ site_language: locale }} />}
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Colours picked in Contentful; themeCss only lets through valid hex values. */}
        <style dangerouslySetInnerHTML={{ __html: themeCss(theme) }} />
      </head>
      <body className={`${body.variable} ${display.variable} ${arabic.variable} ${scripts} font-sans antialiased`}>
        <ThemeKeeper />
        {children}
        <OfflineSupport locale={locale} />
        <Toaster closeLabel={ui[locale].close} />
        {/* Always on: with Gemini it answers with the model, without it (or when Gemini is down) from the site's own content. */}
        <ChatWidget locale={locale} name={profile.name} photoUrl="/chat-avatar.webp" />
      </body>
    </html>
  );
}
