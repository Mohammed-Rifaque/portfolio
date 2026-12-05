import { Logo } from "@/components/Logo";
import Link from "next/link";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ResumeViewer } from "@/components/ResumeViewer";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getLanguageSettings, type Profile, type Resume } from "@/lib/content";
import { getPageLinks } from "@/lib/pages";
import { LOCALES, ui, type Locale } from "@/lib/i18n";

const sections = ["about", "skills", "experience", "work", "contact"] as const;

/**
 * Shared site header. On the home page the menu jumps to sections; on other pages
 * (base="/en") it links back to them. `switchPath` keeps the visitor on the same page
 * when they change language.
 */
export async function SiteHeader({
  locale,
  profile,
  resumes,
  base = "",
  switchPath = "",
}: {
  locale: Locale;
  profile: Profile;
  resumes: Resume[];
  base?: string;
  switchPath?: string;
}) {
  const t = ui[locale];
  // Languages switched off in the CMS (Translation entries) are left out of the menu.
  const [{ hidden }, pageLinks] = await Promise.all([
    getLanguageSettings(),
    getPageLinks(locale),
  ]);
  // Page-builder pages marked "Show in menu" in Contentful.
  const menuPages = pageLinks.filter((p) => p.showInMenu);
  return (
    <>
      <a
        href="#main"
        className="fixed start-4 top-3 z-50 -translate-y-24 rounded-full bg-accent px-4 py-2 text-sm font-medium text-bg transition focus:translate-y-0"
      >
        {t.skip}
      </a>
      <header className="sticky top-0 z-20 border-b border-line/70 bg-bg/80 backdrop-blur">
        <nav
          aria-label="Main"
          className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6"
        >
          <a
            href={base || "#top"}
            aria-label={`${profile.name}, ${t.backToTop}`}
          >
            <Logo name={profile.name} />
          </a>
          <div className="flex items-center gap-1 sm:gap-2">
            <ul className="hidden items-center gap-1 md:flex">
              {sections.map((id) => (
                <li key={id}>
                  <Link
                    href={`${base}#${id}`}
                    className="nav-link rounded-full px-3 py-1.5 text-sm text-muted transition hover:text-text"
                  >
                    {t.nav[id]}
                  </Link>
                </li>
              ))}
              {menuPages.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/${locale}/${p.slug}`}
                    className="nav-link rounded-full px-3 py-1.5 text-sm text-muted transition hover:text-text"
                  >
                    {p.menuLabel || p.title}
                  </Link>
                </li>
              ))}
            </ul>
            {resumes.length > 0 && (
              <ResumeViewer
                resumes={resumes}
                labels={{
                  resume: t.resume,
                  title: t.resumeTitle,
                  pdf: t.pdf,
                  word: t.word,
                  close: t.close,
                }}
              />
            )}
            <LanguageSwitch
              locale={locale}
              switchPath={switchPath}
              locales={LOCALES.filter(
                (l) => l === locale || !hidden.includes(l),
              )}
              label={t.language}
            />
            <ThemeToggle label={t.theme} />
          </div>
        </nav>
      </header>
    </>
  );
}
