import Image from "next/image";
import { notFound } from "next/navigation";
import { getContent } from "@/lib/content";
import { formatDuration, formatMonth, isLocale, ui, type Locale } from "@/lib/i18n";
import { ThemeToggle } from "@/components/ThemeToggle";
import { RevealObserver } from "@/components/RevealObserver";
import { Logo } from "@/components/Logo";
import { ArrowIcon, GitHubIcon, LinkedInIcon, MailIcon, WorkIcon } from "@/components/icons";
import { ResumeViewer } from "@/components/ResumeViewer";
import { TechIcon } from "@/components/TechIcon";
import { CarbonIcon } from "@/components/CarbonIcon";
import { ToolsMarquee } from "@/components/ToolsMarquee";
import { HeroCanvas } from "@/components/HeroCanvas";
import { ClickTracker } from "@/components/ClickTracker";

// Re-fetch from Contentful at most once an hour; /api/revalidate refreshes instantly on publish.
export const revalidate = 3600;

const sections = ["about", "skills", "experience", "work", "contact"] as const;

function SectionTitle({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="mb-10" data-reveal>
      <p className="font-display text-sm font-medium uppercase tracking-[0.2em] text-accent">{kicker}</p>
      <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
    </div>
  );
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = ui[locale];
  const other: Locale = locale === "ar" ? "en" : "ar";
  const { profile, skillGroups, experiences, projects, resumes, source, preview } = await getContent(locale);
  const initial = profile.name.trim().charAt(0).toUpperCase() || "R";

  return (
    <>
      {preview && (
        <div className="sticky top-0 z-30 flex items-center justify-center gap-3 bg-accent px-4 py-2 text-sm font-medium text-bg">
          {t.preview}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- API route needs a full request, not client navigation */}
          <a href="/api/draft/disable" className="rounded-full bg-bg/20 px-3 py-0.5 underline-offset-2 hover:underline">
            {t.exitPreview}
          </a>
        </div>
      )}
      <header className="sticky top-0 z-20 border-b border-line/70 bg-bg/80 backdrop-blur">
        <nav className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <a href="#top" aria-label={`${profile.name}, ${t.backToTop}`}>
            <Logo name={profile.name} />
          </a>
          <div className="flex items-center gap-1 sm:gap-2">
            <ul className="hidden items-center gap-1 md:flex">
              {sections.map((id) => (
                <li key={id}>
                  <a href={`#${id}`} className="nav-link rounded-full px-3 py-1.5 text-sm text-muted transition hover:text-text">
                    {t.nav[id]}
                  </a>
                </li>
              ))}
            </ul>
            {resumes.length > 0 && (
              <ResumeViewer
                resumes={resumes}
                labels={{ resume: t.resume, title: t.resumeTitle, pdf: t.pdf, word: t.word, close: t.close }}
              />
            )}
            <a
              href={`/${other}`}
              hrefLang={other}
              lang={other}
              data-track="language_switch"
              data-track-to={other}
              aria-label={t.switchLabel}
              className="rounded-full border border-line px-3 py-1.5 text-sm font-medium text-muted transition hover:border-accent hover:text-accent"
            >
              {t.switchTo}
            </a>
            <ThemeToggle label={t.theme} />
          </div>
        </nav>
      </header>

      <main id="top" className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Hero */}
        <section className="relative isolate grid items-center gap-10 py-20 sm:py-28 md:grid-cols-[1fr_auto]">
          <HeroCanvas />
          <div>
            <p className="hero-in inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs text-muted">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-accent" />
              {profile.location}
            </p>
            <h1 style={{ "--d": "80ms" } as React.CSSProperties} className="hero-in font-display mt-6 text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl">
              {profile.name}
            </h1>
            <p style={{ "--d": "160ms" } as React.CSSProperties} className="hero-in font-display mt-3 text-xl text-accent sm:text-2xl">{profile.title}</p>
            <p style={{ "--d": "240ms" } as React.CSSProperties} className="hero-in mt-6 max-w-xl text-lg leading-relaxed text-muted">{profile.tagline}</p>
            <div style={{ "--d": "320ms" } as React.CSSProperties} className="hero-in mt-8 flex flex-wrap gap-3">
              <a
                href="#work"
                data-track="cta_click"
                data-track-label="view_work"
                className="group inline-flex items-center gap-2 rounded-full bg-text px-5 py-2.5 text-sm font-medium text-bg transition hover:opacity-90"
              >
                <WorkIcon />
                {t.viewWork}
                <ArrowIcon />
              </a>
              <a
                href={`mailto:${profile.email}`}
                data-track="contact_click"
                data-track-method="email_hero"
                className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-medium transition hover:border-accent hover:text-accent"
              >
                <MailIcon />
                {t.getInTouch}
              </a>
            </div>
          </div>
          <div className="hero-photo relative mx-auto h-48 w-48 sm:h-60 sm:w-60">
            <div className="hero-photo-back absolute inset-0 rotate-6 rounded-[2rem] bg-accent-soft" />
            {profile.photoUrl ? (
              <Image
                src={profile.photoUrl}
                alt={profile.name}
                fill
                priority
                sizes="240px"
                className="relative rounded-[2rem] border border-line object-cover"
              />
            ) : (
              <div className="font-display relative grid h-full w-full place-items-center rounded-[2rem] border border-line bg-surface text-8xl font-bold text-accent">
                {initial}
              </div>
            )}
          </div>
        </section>

        <ToolsMarquee tools={skillGroups.flatMap((g) => g.skills)} label={t.toolsLabel} />

        {/* About */}
        <section id="about" className="border-t border-line py-20">
          <SectionTitle {...t.about} />
          <p data-reveal className="max-w-3xl text-lg leading-relaxed text-muted">{profile.about}</p>
        </section>

        {/* Skills */}
        <section id="skills" className="border-t border-line py-20">
          <SectionTitle {...t.skills} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {skillGroups.map((g, i) => (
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
                    <li key={s} className="inline-flex items-center gap-1.5 rounded-md bg-bg px-2 py-1 text-sm">
                      <TechIcon name={s} />
                      <span dir="ltr">{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Experience */}
        <section id="experience" className="border-t border-line py-20">
          <SectionTitle {...t.experience} />
          <ol data-reveal-rail className="timeline relative space-y-8 ps-8 sm:ps-12">
            {experiences.map((x) => {
              const current = !x.endDate && Boolean(x.startDate);
              const from = formatMonth(x.startDate, locale);
              const to = x.endDate ? formatMonth(x.endDate, locale) : t.present;
              const duration = formatDuration(x.startDate, x.endDate, locale);
              return (
                <li key={`${x.company}-${x.order}`} data-reveal className="relative">
                  <span
                    aria-hidden="true"
                    className={`absolute -start-8 top-7 grid h-4 w-4 -translate-x-1/2 place-items-center rounded-full border-2 border-accent bg-bg sm:-start-12 rtl:translate-x-1/2 ${
                      current ? "pulse-dot" : ""
                    }`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  </span>
                  <article className="lift rounded-2xl border border-line bg-surface p-5 hover:border-accent sm:p-7">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span dir="auto" className="rounded-full bg-accent-soft px-3 py-1 font-medium text-accent">
                        {from ? `${from} – ${to}` : x.period}
                      </span>
                      {duration && <span className="text-muted">· {duration}</span>}
                      {current && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 px-2.5 py-0.5 text-xs font-medium text-accent">
                          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-accent" />
                          {t.current}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display mt-4 text-xl font-semibold sm:text-2xl">{x.role}</h3>
                    <p className="mt-1 text-muted">
                      <span className="font-medium text-text" dir="ltr">
                        {x.company}
                      </span>
                      {x.location && <span> · {x.location}</span>}
                    </p>
                    <ul className="mt-5 space-y-2.5">
                      {x.highlights.map((h) => (
                        <li key={h} className="flex gap-3 leading-relaxed text-muted">
                          <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                    {x.technologies.length > 0 && (
                      <ul className="mt-5 flex flex-wrap gap-1.5 border-t border-line pt-5">
                        {x.technologies.map((tech) => (
                          <li
                            key={tech}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs text-muted"
                          >
                            <TechIcon name={tech} className="h-3 w-3" />
                            <span dir="ltr">{tech}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Projects */}
        <section id="work" className="border-t border-line py-20">
          <SectionTitle {...t.work} />
          <div className="grid gap-5 md:grid-cols-2">
            {projects.map((p, i) => {
              const Card = p.url ? "a" : "div";
              return (
                <Card
                  key={p.title}
                  {...(p.url
                    ? { href: p.url, target: "_blank", rel: "noreferrer", "data-track": "project_click", "data-track-project": p.title }
                    : {})}
                  data-reveal
                  style={{ "--d": `${(i % 2) * 90}ms` } as React.CSSProperties}
                  className={`lift group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface hover:border-accent ${
                    i === 0 && projects.length % 2 === 1 ? "md:col-span-2" : ""
                  }`}
                >
                  {p.imageUrl && (
                    <div className="relative aspect-[16/9] overflow-hidden border-b border-line">
                      <Image
                        src={p.imageUrl}
                        alt=""
                        fill
                        sizes="(min-width: 768px) 50vw, 100vw"
                        className="object-cover transition duration-500 group-hover:scale-105"
                      />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-6">
                    <p className="text-xs font-medium uppercase tracking-wider text-accent">{p.client}</p>
                    <h3 className="font-display mt-2 text-2xl font-semibold">
                      {p.title}
                      {p.url && <span className="ms-1 inline-block transition group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1">↗</span>}
                    </h3>
                    <p className="mt-3 flex-1 leading-relaxed text-muted">{p.summary}</p>
                    <ul className="mt-5 flex flex-wrap gap-1.5">
                      {p.tags.map((t) => (
                        <li key={t} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">
                          <TechIcon name={t} className="h-3 w-3" />
                          <span dir="ltr">{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Contact */}
        <section id="contact" data-reveal className="border-t border-line py-24 text-center">
          <p className="font-display text-sm font-medium uppercase tracking-[0.2em] text-accent">{t.contact.kicker}</p>
          <h2 className="font-display mx-auto mt-3 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
            {t.contact.title}
          </h2>
          <p className="mx-auto mt-4 max-w-md text-muted">
            {t.contact.text}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href={`mailto:${profile.email}`}
              data-track="contact_click"
              data-track-method="email"
              className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-medium text-bg transition hover:opacity-90"
            >
              <MailIcon />
              <span dir="ltr">{profile.email}</span>
            </a>
            {profile.linkedin && (
              <a
                href={profile.linkedin}
                target="_blank"
                rel="noreferrer"
                data-track="contact_click"
                data-track-method="linkedin"
                className="inline-flex items-center gap-2 rounded-full border border-line px-6 py-3 font-medium transition hover:border-accent hover:text-accent"
              >
                <LinkedInIcon />
                LinkedIn
              </a>
            )}
            {profile.github && (
              <a
                href={profile.github}
                target="_blank"
                rel="noreferrer"
                data-track="contact_click"
                data-track-method="github"
                className="inline-flex items-center gap-2 rounded-full border border-line px-6 py-3 font-medium transition hover:border-accent hover:text-accent"
              >
                <GitHubIcon />
                GitHub
              </a>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8 text-center text-sm text-muted">
        © {new Date().getFullYear()} {profile.name}
        {source === "seed" && process.env.NODE_ENV !== "production" && (
          <span className="ms-2 rounded bg-accent-soft px-2 py-0.5 text-xs text-accent">sample content</span>
        )}
      </footer>
      <RevealObserver />
      <ClickTracker />
    </>
  );
}
