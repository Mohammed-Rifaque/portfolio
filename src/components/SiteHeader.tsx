import { Logo } from "@/components/Logo";
import Link from "next/link";
import { ResumeViewer } from "@/components/ResumeViewer";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { Profile, Resume } from "@/lib/content";
import { ui, type Locale } from "@/lib/i18n";

const sections = ["about", "skills", "experience", "work", "contact"] as const;

/**
 * Shared site header. On the home page the menu jumps to sections; on other pages
 * (base="/en") it links back to them. `switchPath` keeps the visitor on the same page
 * when they change language.
 */
export function SiteHeader({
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
  return (
    <>
      <a
        href="#main"
        className="fixed start-4 top-3 z-50 -translate-y-24 rounded-full bg-accent px-4 py-2 text-sm font-medium text-bg transition focus:translate-y-0"
      >
        {t.skip}
      </a>
      <header className="sticky top-0 z-20 border-b border-line/70 bg-bg/80 backdrop-blur">
        <nav aria-label="Main" className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <a href={base || "#top"} aria-label={`${profile.name}, ${t.backToTop}`}>
            <Logo name={profile.name} />
          </a>
          <div className="flex items-center gap-1 sm:gap-2">
            <ul className="hidden items-center gap-1 md:flex">
              {sections.map((id) => (
                <li key={id}>
                  <Link href={`${base}#${id}`} className="nav-link rounded-full px-3 py-1.5 text-sm text-muted transition hover:text-text">
                    {t.nav[id]}
                  </Link>
                </li>
              ))}
            </ul>
            {resumes.length > 0 && (
              <ResumeViewer
                resumes={resumes}
                labels={{ resume: t.resume, title: t.resumeTitle, pdf: t.pdf, word: t.word, close: t.close }}
              />
            )}
            <div role="group" aria-label={locale === "ar" ? "اللغة" : "Language"} className="relative flex rounded-full border border-line bg-surface p-0.5 text-xs font-medium" dir="ltr">
              <span
                aria-hidden="true"
                className={`absolute inset-y-0.5 w-[calc(50%-2px)] rounded-full bg-accent transition-transform duration-300 ease-out ${
                  locale === "ar" ? "translate-x-full" : "translate-x-0"
                }`}
              />
              {(["en", "ar"] as const).map((l) => (
                <Link
                  key={l}
                  href={`/${l}${switchPath}`}
                  hrefLang={l}
                  lang={l}
                  aria-current={l === locale ? "page" : undefined}
                  aria-label={l === "en" ? "English" : "العربية"}
                  {...(l !== locale ? { "data-track": "language_switch", "data-track-to": l } : {})}
                  className={`relative z-10 grid h-7 w-11 place-items-center rounded-full transition-colors ${
                    l === locale ? "text-bg" : "text-muted hover:text-text"
                  }`}
                >
                  {l === "en" ? "EN" : "عربي"}
                </Link>
              ))}
            </div>
            <ThemeToggle label={t.theme} />
          </div>
        </nav>
      </header>
    </>
  );
}
