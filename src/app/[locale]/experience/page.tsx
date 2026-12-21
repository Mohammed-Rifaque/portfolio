import { ChevronDown, Download } from "@carbon/icons-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClickTracker } from "@/components/ClickTracker";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TechIcon } from "@/components/TechIcon";
import { ArrowIcon } from "@/components/icons";
import { getContent, type Project } from "@/lib/content";
import { formatDuration, formatMonth, isLocale, LOCALE_INFO, LOCALES, ui } from "@/lib/i18n";

export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const { profile } = await getContent(locale);
  const e = ui[locale].expPage;
  const title = `${e.metaTitle} — ${profile.name}`;
  return {
    title,
    description: e.metaDescription,
    alternates: {
      canonical: `/${locale}/experience`,
      languages: { ...Object.fromEntries(LOCALES.map((l) => [l, `/${l}/experience`])), "x-default": "/en/experience" },
    },
    openGraph: { title, description: e.metaDescription, images: profile.photoUrl ? [profile.photoUrl] : undefined },
  };
}

/** "Appstation Pvt. Ltd." → "AP", used on the rail when a job has no logo. */
const monogram = (company: string) =>
  company
    .replace(/\b(pvt|ltd|llc|inc|technology|technologies|solutions)\b\.?/gi, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/** One project inside a role: thumbnail, client, title, summary and a link to its case study. */
function ProjectRow({ p, href, readLabel }: { p: Project; href: string; readLabel: string }) {
  return (
    <li>
      <Link
        href={href}
        data-track="cta_click"
        data-track-label={`experience_project_${p.slug}`}
        className="group/p flex gap-4 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-accent sm:p-4"
      >
        <span className="relative hidden aspect-[16/10] w-36 shrink-0 overflow-hidden rounded-xl border border-line bg-bg sm:block">
          {p.images[0] ? (
            <Image src={p.images[0]} alt="" fill sizes="144px" className="object-cover object-top transition-transform duration-500 group-hover/p:scale-105" />
          ) : (
            <span aria-hidden="true" className="grid h-full place-items-center font-display text-2xl text-muted">
              {monogram(p.title)}
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          {p.client && <span className="block text-xs uppercase tracking-[0.14em] text-muted">{p.client}</span>}
          <span className="mt-1 block font-display text-lg font-medium transition-colors group-hover/p:text-accent">{p.title}</span>
          <span className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">{p.summary}</span>
          <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-accent">
            {readLabel}
            <ArrowIcon />
          </span>
        </span>
      </Link>
    </li>
  );
}

export default async function ExperiencePage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = ui[locale];
  const e = t.expPage;
  const { profile, experiences, projects, resumes } = await getContent(locale);
  const bySlug = new Map(projects.map((p) => [p.slug, p]));
  const roles = experiences.map((x) => ({ ...x, work: x.projectSlugs.map((s) => bySlug.get(s)).filter((p): p is Project => Boolean(p)) }));

  // Headline numbers, worked out from the roles themselves so they never go stale.
  const starts = experiences.map((x) => x.startDate).filter(Boolean).sort();
  const years = starts[0] ? Math.floor((new Date().getTime() - new Date(starts[0]).getTime()) / (365.25 * 864e5)) : 0;
  const clientProjects = roles.reduce((n, r) => n + r.work.length, 0);
  const nf = new Intl.NumberFormat(LOCALE_INFO[locale].intl);
  const stats = [
    years > 0 && { n: `${nf.format(years)}+`, label: e.years },
    { n: nf.format(experiences.length), label: e.companies },
    clientProjects > 0 && { n: nf.format(clientProjects), label: e.projects },
  ].filter(Boolean) as { n: string; label: string }[];

  return (
    <>
      <SiteHeader locale={locale} profile={profile} resumes={resumes} base={`/${locale}`} switchPath="/experience" />
      <main id="main" tabIndex={-1} className="mx-auto max-w-5xl px-4 pb-20 pt-12 outline-none sm:px-6 sm:pt-20">
        <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-[0.18em] text-accent">
          <span aria-hidden="true" className="h-px w-8 bg-accent" />
          {e.kicker}
        </p>
        <h1 className="font-display mt-5 max-w-3xl text-4xl font-medium leading-tight tracking-tight sm:text-5xl">{e.title}</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">{e.intro}</p>

        <dl
          className="mt-10 grid max-w-2xl divide-x divide-line rounded-2xl border border-line bg-surface rtl:divide-x-reverse"
          style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
        >
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse justify-end gap-1 p-4 sm:p-5">
              <dt className="text-xs leading-snug text-muted sm:text-sm">{s.label}</dt>
              <dd className="font-display text-3xl font-medium tabular-nums sm:text-4xl">{s.n}</dd>
            </div>
          ))}
        </dl>

        <ol className="timeline timeline-badges relative mt-16">
          {roles.map((x, idx) => {
            const current = !x.endDate && Boolean(x.startDate);
            const from = x.startDate ? formatMonth(x.startDate, locale) : "";
            const to = x.endDate ? formatMonth(x.endDate, locale) : t.present;
            const duration = formatDuration(x.startDate, x.endDate, locale);
            // Company names stay left-to-right inside Arabic/Urdu headings, so "Pvt. Ltd." keeps its full stop in place.
            const [before, after = ""] = e.projectsAt.split("{company}");
            return (
              <li key={`${x.company}-${x.order}`} className="relative border-b border-line pb-12 ps-14 pt-12 first:pt-0 last:border-0">
                <span
                  aria-hidden="true"
                  className={`timeline-badge absolute start-0 grid h-10 w-10 place-items-center overflow-hidden rounded-full border text-[0.7rem] font-semibold tracking-wide ${idx === 0 ? "top-0" : "top-12"} ${current ? "is-current border-accent bg-accent text-bg" : "border-line bg-surface text-muted"}`}
                >
                  {x.logoUrl ? (
                    <Image src={x.logoUrl} alt="" width={40} height={40} className="h-full w-full rounded-full bg-white object-contain p-1.5" />
                  ) : (
                    monogram(x.company)
                  )}
                </span>

                <p className="text-sm tabular-nums text-muted" dir="auto">
                  {from ? (
                    <>
                      {from} – {current ? <span className="text-accent">{to}</span> : to}
                    </>
                  ) : (
                    x.period
                  )}
                  {duration && <span> · {duration}</span>}
                </p>
                <h2 className="font-display mt-2 text-2xl font-medium sm:text-3xl">{x.role}</h2>
                <p className="mt-1 text-muted">
                  <span className="text-text" dir="ltr">
                    {x.company}
                  </span>
                  {x.location && <span> · {x.location}</span>}
                </p>
                {x.parentCompany && (
                  <p className="mt-2 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs text-muted" dir="auto">
                    {x.parentLogoUrl && <Image src={x.parentLogoUrl} alt="" width={16} height={16} className="h-4 w-4 object-contain" />}
                    {x.parentCompany}
                  </p>
                )}

                <ul className="mt-5 max-w-3xl space-y-2 leading-relaxed text-muted">
                  {x.highlights.map((h) => (
                    <li key={h} className="flex gap-3">
                      <span aria-hidden="true" className="mt-[0.7em] h-px w-3 shrink-0 bg-accent" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                {x.technologies.length > 0 && (
                  <ul aria-label={t.stack} dir="ltr" className="mt-5 flex flex-wrap gap-1.5 rtl:justify-end">
                    {x.technologies.map((tech) => (
                      <li key={tech} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">
                        <TechIcon name={tech} className="h-3 w-3" />
                        {tech}
                      </li>
                    ))}
                  </ul>
                )}

                {x.work.length > 0 && (
                  <details open={idx === 0} className="group/d mt-7 rounded-2xl border border-line">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-4 py-3 font-medium transition-colors hover:text-accent [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center gap-3">
                        <span>
                          {before}
                          <bdi dir="ltr">{x.company}</bdi>
                          {after}
                        </span>
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs tabular-nums text-accent">{nf.format(x.work.length)}</span>
                      </span>
                      <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-open/d:rotate-180" />
                    </summary>
                    <ul className="grid gap-3 px-3 pb-3 sm:px-4 sm:pb-4">
                      {x.work.map((p) => (
                        <ProjectRow key={p.slug} p={p} href={`/${locale}/projects/${p.slug}`} readLabel={t.readCase} />
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-6 flex flex-col items-start gap-4 rounded-3xl border border-line bg-surface p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <p className="max-w-md text-lg">{e.cta}</p>
          <div className="flex flex-wrap gap-3">
            {resumes[0]?.pdfUrl && (
              <a href={resumes[0].pdfUrl} target="_blank" rel="noreferrer" data-track="resume_download" data-track-label="experience_page" className="btn btn-primary group">
                <Download aria-hidden="true" className="h-4 w-4" />
                {t.resume}
              </a>
            )}
            <Link href={`/${locale}#contact`} data-track="cta_click" data-track-label="experience_contact" className="btn btn-outline group">
              {t.getInTouch}
              <ArrowIcon />
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter locale={locale} profile={profile} base={`/${locale}`} />
      <ClickTracker />
    </>
  );
}
