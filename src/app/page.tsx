import Image from "next/image";
import { getContent } from "@/lib/content";
import { ThemeToggle } from "@/components/ThemeToggle";
import { RevealObserver } from "@/components/RevealObserver";
import { Logo } from "@/components/Logo";
import { ArrowIcon, GitHubIcon, LinkedInIcon, MailIcon, ResumeIcon, WorkIcon } from "@/components/icons";

// Re-fetch from Contentful at most once an hour; /api/revalidate refreshes instantly on publish.
export const revalidate = 3600;

const nav = [
  { href: "#about", label: "About" },
  { href: "#skills", label: "Skills" },
  { href: "#experience", label: "Experience" },
  { href: "#work", label: "Work" },
  { href: "#contact", label: "Contact" },
];

function SectionTitle({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="mb-10" data-reveal>
      <p className="font-display text-sm font-medium uppercase tracking-[0.2em] text-accent">{kicker}</p>
      <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
    </div>
  );
}

export default async function Home() {
  const { profile, skillGroups, experiences, projects, source, preview } = await getContent();
  const initial = profile.name.trim().charAt(0).toUpperCase() || "R";

  return (
    <>
      {preview && (
        <div className="sticky top-0 z-30 flex items-center justify-center gap-3 bg-accent px-4 py-2 text-sm font-medium text-bg">
          Preview mode: showing unpublished drafts
          <a href="/api/draft/disable" className="rounded-full bg-bg/20 px-3 py-0.5 underline-offset-2 hover:underline">
            Exit preview
          </a>
        </div>
      )}
      <header className="sticky top-0 z-20 border-b border-line/70 bg-bg/80 backdrop-blur">
        <nav className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <a href="#top" aria-label={`${profile.name}, back to top`}>
            <Logo name={profile.name} />
          </a>
          <div className="flex items-center gap-1 sm:gap-2">
            <ul className="hidden items-center gap-1 md:flex">
              {nav.map((n) => (
                <li key={n.href}>
                  <a href={n.href} className="nav-link rounded-full px-3 py-1.5 text-sm text-muted transition hover:text-text">
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
            {profile.resumeUrl && (
              <a
                href={profile.resumeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-bg transition hover:opacity-90"
              >
                <ResumeIcon />
                Resume
              </a>
            )}
            <ThemeToggle />
          </div>
        </nav>
      </header>

      <main id="top" className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Hero */}
        <section className="grid items-center gap-10 py-20 sm:py-28 md:grid-cols-[1fr_auto]">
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
                className="group inline-flex items-center gap-2 rounded-full bg-text px-5 py-2.5 text-sm font-medium text-bg transition hover:opacity-90"
              >
                <WorkIcon />
                View work
                <ArrowIcon />
              </a>
              <a
                href={`mailto:${profile.email}`}
                className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-medium transition hover:border-accent hover:text-accent"
              >
                <MailIcon />
                Get in touch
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

        {/* About */}
        <section id="about" className="border-t border-line py-20">
          <SectionTitle kicker="About" title="A bit about me." />
          <p data-reveal className="max-w-3xl text-lg leading-relaxed text-muted">{profile.about}</p>
        </section>

        {/* Skills */}
        <section id="skills" className="border-t border-line py-20">
          <SectionTitle kicker="Skills" title="Tools I work with." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {skillGroups.map((g, i) => (
              <div
                key={g.name}
                data-reveal
                style={{ "--d": `${(i % 4) * 70}ms` } as React.CSSProperties}
                className="lift rounded-2xl border border-line bg-surface p-5 hover:border-accent"
              >
                <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-muted">{g.name}</h3>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {g.skills.map((s) => (
                    <li key={s} className="rounded-md bg-bg px-2 py-1 text-sm">
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Experience */}
        <section id="experience" className="border-t border-line py-20">
          <SectionTitle kicker="Experience" title="Where I've worked." />
          <ol className="relative space-y-12 border-l border-line pl-6 sm:pl-8">
            {experiences.map((x) => (
              <li key={`${x.company}-${x.period}`} data-reveal className="relative">
                <span className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-bg bg-accent sm:-left-[39px]" />
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                  <h3 className="font-display text-xl font-semibold">
                    {x.role} <span className="text-accent">· {x.company}</span>
                  </h3>
                  <p className="text-sm text-muted">{x.period}</p>
                </div>
                <p className="mt-1 text-sm text-muted">{x.location}</p>
                <ul className="mt-4 space-y-2">
                  {x.highlights.map((h) => (
                    <li key={h} className="flex gap-3 leading-relaxed text-muted">
                      <span className="mt-2.5 h-1 w-3 shrink-0 rounded bg-line" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>

        {/* Projects */}
        <section id="work" className="border-t border-line py-20">
          <SectionTitle kicker="Work" title="Selected projects." />
          <div className="grid gap-5 md:grid-cols-2">
            {projects.map((p, i) => {
              const Card = p.url ? "a" : "div";
              return (
                <Card
                  key={p.title}
                  {...(p.url ? { href: p.url, target: "_blank", rel: "noreferrer" } : {})}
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
                      {p.url && <span className="ml-1 inline-block transition group-hover:translate-x-1">↗</span>}
                    </h3>
                    <p className="mt-3 flex-1 leading-relaxed text-muted">{p.summary}</p>
                    <ul className="mt-5 flex flex-wrap gap-1.5">
                      {p.tags.map((t) => (
                        <li key={t} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">
                          {t}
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
          <p className="font-display text-sm font-medium uppercase tracking-[0.2em] text-accent">Contact</p>
          <h2 className="font-display mx-auto mt-3 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Let&apos;s build something together.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-muted">
            Open to frontend roles and interesting projects. The quickest way to reach me is email.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href={`mailto:${profile.email}`}
              className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-medium text-bg transition hover:opacity-90"
            >
              <MailIcon />
              {profile.email}
            </a>
            {profile.linkedin && (
              <a
                href={profile.linkedin}
                target="_blank"
                rel="noreferrer"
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
          <span className="ml-2 rounded bg-accent-soft px-2 py-0.5 text-xs text-accent">sample content</span>
        )}
      </footer>
      <RevealObserver />
    </>
  );
}
