import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GoogleTagManager } from "@next/third-parties/google";
import { IBM_Plex_Sans_Arabic, Inter, Space_Grotesk } from "next/font/google";
import { getContent, themeCss } from "@/lib/content";
import { LOCALES, dir, isLocale } from "@/lib/i18n";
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
  const { profile } = await getContent(locale);
  const title = `${profile.name} — ${profile.title}`;
  return {
    title,
    description: profile.tagline,
    alternates: { languages: { en: "/en", ar: "/ar", "x-default": "/en" } },
    openGraph: { title, description: profile.tagline, type: "website", locale: locale === "ar" ? "ar_QA" : "en_US" },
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
      </body>
    </html>
  );
}
