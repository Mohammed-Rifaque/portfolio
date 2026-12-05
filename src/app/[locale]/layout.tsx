import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GoogleTagManager } from "@next/third-parties/google";
import { IBM_Plex_Sans_Arabic, Inter, Space_Grotesk } from "next/font/google";
import { getContent, themeCss } from "@/lib/content";
import { LOCALES, dir, isLocale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { OfflineSupport } from "@/components/OfflineSupport";
import { ChatWidget } from "@/components/ChatWidget";
import "../globals.css";

const body = Inter({ variable: "--font-latin-body", subsets: ["latin"] });
const display = Space_Grotesk({ variable: "--font-latin-display", subsets: ["latin"] });
const arabic = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
});

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const { profile, skillGroups } = await getContent(locale);
  const title = `${profile.name} — ${profile.title}`;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s` },
    description: profile.tagline,
    applicationName: profile.name,
    authors: [{ name: profile.name, url: `${SITE_URL}/${locale}` }],
    creator: profile.name,
    keywords: skillGroups.flatMap((g) => g.skills).slice(0, 30),
    alternates: { canonical: `/${locale}`, languages: { en: "/en", ar: "/ar", "x-default": "/en" } },
    openGraph: {
      title,
      description: profile.tagline,
      type: "profile",
      url: `/${locale}`,
      siteName: profile.name,
      locale: locale === "ar" ? "ar_QA" : "en_US",
      alternateLocale: locale === "ar" ? ["en_US"] : ["ar_QA"],
      images: profile.photoUrl ? [{ url: profile.photoUrl, width: 1000, height: 1000, alt: profile.name }] : undefined,
    },
    twitter: { card: "summary", title, description: profile.tagline, images: profile.photoUrl ? [profile.photoUrl] : undefined },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    formatDetection: { telephone: false },
  };
}

// Sets the theme before paint so there is no flash of the wrong colours.
const themeScript = `(function(){document.documentElement.classList.add("js");try{var t=localStorage.getItem("theme");if(!t){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="dark"}})()`;

export default async function RootLayout({ children, params }: Readonly<{ children: React.ReactNode } & Props>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { theme, profile } = await getContent(locale);
  return (
    <html lang={locale} dir={dir(locale)} suppressHydrationWarning>
      {/* GTM container ID comes from Contentful (Profile → Google Tag Manager ID); no ID = no tracking. */}
      {profile.gtmId && <GoogleTagManager gtmId={profile.gtmId} dataLayer={{ site_language: locale }} />}
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Colours picked in Contentful; themeCss only lets through valid hex values. */}
        <style dangerouslySetInnerHTML={{ __html: themeCss(theme) }} />
      </head>
      <body className={`${body.variable} ${display.variable} ${arabic.variable} font-sans antialiased`}>
        {children}
        <OfflineSupport locale={locale} />
        {/* Live only once a Gemini key is configured; always shown in local development (it explains if the key is missing). */}
        {(process.env.GEMINI_API_KEY || process.env.NODE_ENV === "development") && <ChatWidget locale={locale} name={profile.name} photoUrl="/chat-avatar.webp" />}
      </body>
    </html>
  );
}
