import { CarbonIcon } from "@/components/CarbonIcon";
import { TechIcon, brandOf } from "@/components/TechIcon";
import Image from "next/image";
import { Fragment } from "react";
import { ShimmerImage } from "@/components/ShimmerImage";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getContent } from "@/lib/content";
import { SITE_URL } from "@/lib/site";
import { formatDuration, formatMonth, isLocale, LOCALE_INFO, LOCALES, ui } from "@/lib/i18n";
import { RevealObserver } from "@/components/RevealObserver";
import { TiltCards } from "@/components/TiltCards";
import { BackToTop } from "@/components/BackToTop";
import { ArrowIcon, GitHubIcon, InstagramIcon, LinkedInIcon, MailIcon, PhoneIcon, ResumeIcon, WhatsAppIcon } from "@/components/icons";
import { RtlDemo } from "@/components/RtlDemo";
import { contactQrSvg, instagramHandle, phoneDigits as toDigits, vcards } from "@/lib/vcard";
import { AskAssistant } from "@/components/AskAssistant";
import { HeroScene, SceneExploreButton } from "@/components/HeroScene";
import { ResumeOpenLink } from "@/components/ResumeViewer";
import { StackDepth } from "@/components/StackDepth";
import { CodeBio } from "@/components/CodeBio";
import { ProjectSlider } from "@/components/ProjectSlider";
import { QuickPreview } from "@/components/QuickPreview";
import { ClickTracker } from "@/components/ClickTracker";
import { SiteHeader } from "@/components/SiteHeader";
import { ShareButton } from "@/components/ShareButton";
import { SiteFooter } from "@/components/SiteFooter";
import { ContactForm } from "@/components/ContactForm";
import { Button } from "@/components/ui/button";
import { CareerGlance } from "@/components/CareerGlance";
import { TechTimeline } from "@/components/TechTimeline";
import { TechOrbit } from "@/components/TechOrbit";
import { FlipMedia } from "@/components/FlipMedia";
import { ClassicHome } from "@/components/designs/ClassicHome";
import type { Locale } from "@/lib/i18n";
import { getForm } from "@/lib/forms";

// Re-fetch from Contentful at most once an hour; /api/revalidate refreshes instantly on publish.
export const revalidate = 3600;


/** Editorial section frame: a numbered label in the margin column, content beside it, hairline above. */
function Section({
  id,
  n,
  kicker,
  title,
  children,
}: {
  id: string;
  n: number;
  kicker: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="rule-top grid gap-x-10 gap-y-8 py-16 sm:py-24 md:grid-cols-[11rem_1fr]">
      <div data-reveal>
        <p className="flex items-baseline gap-3 text-sm text-muted md:sticky md:top-24">
          <span className="font-display tabular-nums text-accent">{String(n).padStart(2, "0")}</span>
          <span>{kicker}</span>
        </p>
      </div>
      <div className="min-w-0">
        {/* Each word rises from behind its own mask, one after another, like the hero name. */}
        <h2 id={`${id}-title`} data-reveal className="words-rise font-display max-w-2xl text-3xl font-medium leading-tight tracking-tight sm:text-[2.6rem]">
          {title.split(" ").map((word, i, all) => (
            <Fragment key={i}>
              <span className="word-mask">
                <span className="word-in" style={{ "--i": i } as React.CSSProperties}>
                  {word}
                </span>
              </span>
              {i < all.length - 1 ? " " : ""}
            </Fragment>
          ))}
        </h2>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

/**
 * Home-page designs that can be picked in Contentful (Profile → Design). "editorial" is this file;
 * to add a design, build it as a component taking { locale } and register it here and in the field's list.
 */
const DESIGNS: Record<string, (p: { locale: Locale }) => Promise<React.ReactElement>> = {
  classic: ClassicHome,
};

/**
 * The first few "What I built" points of a case study, for the back of its card: the bullets of the
 * first section that has any, cut to the short title before a colon ("Streaming chat: answers…" → "Streaming chat").
 */
function builtPoints(details: string, max = 3) {
  const out: string[] = [];
  for (const line of details.split("\n")) {
    const l = line.trim();
    if (l.startsWith("- ")) out.push(l.slice(2).split(/[:：]\s/)[0].trim());
    else if (out.length && l.startsWith("## ")) break;
    if (out.length >= max) break;
  }
  return out;
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = ui[locale];
  const [{ profile, skillGroups, experiences, projects, resumes, preview }, contactForm] = await Promise.all([getContent(locale), getForm("contact", locale)]);
  const Design = DESIGNS[profile.design];
  if (Design) return <Design locale={locale} />;
  const initial = profile.name.trim().charAt(0).toUpperCase() || "R";
  // The current job, for the "Now" line under the hero.
  const now = experiences.find((x) => !x.endDate && x.startDate);
  // Stats for the "career at a glance" block, all derived from the CMS entries.
  const firstStart = experiences.map((x) => x.startDate).filter(Boolean).sort()[0];
  // Headline skills that circle the About photo, in this order when listed in the CMS.
  const allSkills = [...new Set(skillGroups.flatMap((g) => g.skills))];
  const orbitStack = ["react", "next", "typescript", "vue", "tailwind", "redux"]
    .map((k) => allSkills.find((x) => x.toLowerCase().startsWith(k)))
    .filter((x): x is string => Boolean(x));
  const careerYears = firstStart ? Math.floor((new Date().getTime() - new Date(firstStart).getTime()) / (365.25 * 864e5)) : 0;
  const techCount = new Set(
    [...experiences.flatMap((x) => x.technologies), ...skillGroups.flatMap((g) => g.skills)].map((n) => brandOf(n) ?? n.trim().toLowerCase()),
  ).size;
  // Hero proof line: public-sector platforms are the Qatar client projects in the CMS.
  // Counted from the English entries, since client names are translated in other languages.
  const enProjects = locale === "en" ? projects : (await getContent("en")).projects;
  const qatarPlatforms = new Set(enProjects.map((p) => p.client).filter((c) => /qatar/i.test(c))).size;
  // Phone links and contact card, all from the CMS profile (see lib/vcard.ts).
  const phoneDigits = toDigits(profile.phone);
  const phone2Digits = toDigits(profile.phone2);
  const igHandle = instagramHandle(profile.instagram);
  const aiTools = skillGroups.find((g) => /\bai\b/i.test(g.name))?.skills ?? [];
  const aiProjects = [
    { p: projects.find((x) => /w[aā]th[iī]q/i.test(x.title) || x.slug.includes("wathiq")), points: t.ai.wathiq },
    { p: projects.find((x) => /rifaq/i.test(x.title)), points: t.ai.rifaq, tryIt: true },
  ].filter((x) => x.p);
  const vcardHref = vcards(profile).href;
  const vcardQr = await contactQrSvg(profile);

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
      <SiteHeader locale={locale} profile={profile} resumes={resumes} />

      <main id="main" tabIndex={-1} className="mx-auto max-w-5xl px-4 outline-none sm:px-6">
        <span id="top" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              {
                "@context": "https://schema.org",
                "@type": "Person",
                "@id": `${SITE_URL}/#person`,
                name: profile.name,
                ...(locale === "ar" || locale === "ur" ? { alternateName: "Mohammed Rifaque" } : {}),
                jobTitle: profile.title,
                description: profile.about,
                url: `${SITE_URL}/${locale}`,
                image: profile.photoUrl || undefined,
                address: profile.location ? { "@type": "PostalAddress", addressLocality: profile.location } : undefined,
                ...(now ? { worksFor: { "@type": "Organization", name: now.company } } : {}),
                ...(phoneDigits ? { telephone: phoneDigits } : {}),
                sameAs: [profile.linkedin, profile.github, profile.instagram].filter(Boolean),
                knowsAbout: skillGroups.flatMap((g) => g.skills),
                knowsLanguage: ["en", "ar"],
              },
              {
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: profile.name,
                url: `${SITE_URL}/${locale}`,
                inLanguage: locale,
                author: { "@id": `${SITE_URL}/#person` },
              },
            ]).replace(/</g, "\\u003c"),
          }}
        />
        {/* Hero: left-aligned, byline first, name, then the one-line positioning statement. */}
        {/* On wide screens the hero stays pinned for a short scroll while the particle scene morphs
            (initials → orbits → globe); with reduced motion it's a normal, static section. */}
        <section className="hero-track relative isolate md:isolation-auto">
          <div className="grid gap-12 pb-16 pt-14 sm:pb-24 sm:pt-20 md:min-h-[calc(100svh-4rem)] md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] md:items-center md:py-10">
          <div className="hero-scene-wrap pointer-events-none relative order-last h-[min(96vw,420px)] md:h-[min(70vh,560px)]">
            <HeroScene labels={t.scene} />
          </div>
          <div className="min-w-0">
            <p className="hero-in mb-5 inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl sm:rounded-full border border-accent/40 bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
              <span className="pulse-dot h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
              {t.heroProof.open}
              <span aria-hidden="true">·</span>
              <span className="font-normal text-text/80">{t.heroProof.where}</span>
            </p>
            <p className="hero-in flex gap-3 text-sm leading-relaxed text-muted">
              <span className="pulse-dot mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
              <span className="min-w-0">
                {profile.title}
                {profile.location && (
                  <>
                    <span aria-hidden="true" className="mx-2 text-line">/</span>
                    <span className="whitespace-nowrap">{profile.location}</span>
                  </>
                )}
              </span>
            </p>
            <h1 className="font-display mt-6 text-[clamp(2.75rem,9vw,6.5rem)] font-medium leading-[0.98] tracking-[-0.02em]">
              {/* The space sits between the masks: inside an inline-block a trailing space collapses. */}
              {profile.name.split(" ").map((word, i) => (
                <Fragment key={i}>
                  {i > 0 && " "}
                  <span className="line-mask">
                    <span className="line-in" style={{ "--d": `${80 + i * 90}ms` } as React.CSSProperties}>
                      {word}
                    </span>
                  </span>
                </Fragment>
              ))}
            </h1>
            <p style={{ "--d": "300ms" } as React.CSSProperties} className="hero-in mt-8 max-w-xl text-xl leading-relaxed text-text/85 sm:text-2xl sm:leading-snug">
              {profile.tagline}
            </p>
            {now && (
              <p style={{ "--d": "380ms" } as React.CSSProperties} className="hero-in mt-6 flex max-w-xl gap-3 border-s-2 border-accent ps-4 text-sm leading-relaxed text-muted">
                <span className="shrink-0 font-medium text-text">{t.now}</span>
                <span className="min-w-0">
                  {now.role} · <span dir="ltr">{now.company}</span>
                  {now.highlights[0] && <span className="max-sm:hidden"> — {now.highlights[0]}</span>}
                </span>
              </p>
            )}
            <div style={{ "--d": "440ms" } as React.CSSProperties} className="hero-in mt-10 flex flex-wrap items-center gap-3">
              <Button asChild className="group">
                <a href="#work" data-track="cta_click" data-track-label="view_work">
                  {t.viewWork}
                  <ArrowIcon />
                </a>
              </Button>
              {resumes[0]?.pdfUrl && (
                <Button asChild variant="outline">
                  {/* Opens the same in-page viewer as the header button (phones get the PDF in a tab). */}
                  <ResumeOpenLink href={resumes[0].pdfUrl} resume={resumes[0].title || t.resume}>
                    <ResumeIcon />
                    {t.resume}
                  </ResumeOpenLink>
                </Button>
              )}
              {/* Contact: matching round icon buttons, names shown as tooltips and read by screen readers. */}
              <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-line sm:block" />
              <div className="flex items-center gap-2">
                <a
                  href={`mailto:${profile.email}`}
                  data-track="contact_click"
                  data-track-method="email_hero"
                  title={t.getInTouch}
                  aria-label={t.getInTouch}
                  className="icon-btn"
                >
                  <MailIcon />
                </a>
                {profile.linkedin && (
                  <a
                    href={profile.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    data-track="contact_click"
                    data-track-method="linkedin_hero"
                    title="LinkedIn"
                    aria-label="LinkedIn"
                    className="icon-btn"
                  >
                    <LinkedInIcon />
                  </a>
                )}
                {phoneDigits && (
                  <a
                    href={`https://wa.me/${phoneDigits.replace("+", "")}`}
                    target="_blank"
                    rel="noreferrer"
                    data-track="contact_click"
                    data-track-method="whatsapp_hero"
                    title={t.me.whatsapp}
                    aria-label={t.me.whatsapp}
                    className="icon-btn"
                  >
                    <WhatsAppIcon />
                  </a>
                )}
                {profile.github && (
                  <a
                    href={profile.github}
                    target="_blank"
                    rel="noreferrer"
                    data-track="contact_click"
                    data-track-method="github_hero"
                    title="GitHub"
                    aria-label="GitHub"
                    className="icon-btn"
                  >
                    <GitHubIcon />
                  </a>
                )}
                {/* Phones: the particle scene is a faint backdrop, so it gets its own way in. */}
                {t.scene && <SceneExploreButton label={t.scene.explore} />}
                <ShareButton title={`${profile.name} — ${profile.title}`} label={t.share} copied={t.copied} iconOnly />
              </div>
            </div>
            {/* Proof first: the three numbers a recruiter looks for, all derived from the CMS. */}
            <dl style={{ "--d": "520ms" } as React.CSSProperties} className="hero-in mt-10 grid max-w-xl grid-cols-3 divide-x divide-line border-y border-line rtl:divide-x-reverse">
              {[
                { v: `${careerYears}+`, l: t.heroProof.years },
                ...(qatarPlatforms ? [{ v: String(qatarPlatforms), l: t.heroProof.platforms }] : []),
                { v: String(LOCALES.length), l: t.heroProof.langs },
              ].map((x) => (
                <div key={x.l} className="flex flex-col-reverse justify-end gap-1 px-3 py-4 first:ps-0 sm:px-5">
                  <dt className="text-xs leading-snug text-muted">{x.l}</dt>
                  <dd className="font-display text-2xl font-medium tabular-nums sm:text-3xl">{x.v}</dd>
                </div>
              ))}
            </dl>
          </div>
          </div>
        </section>

        {/* Tech marquee: one logo per brand from the CMS skills, in two rows drifting in opposite
            directions. Decorative (the Skills section lists everything), so hidden from screen readers. */}
        {(() => {
          const seen = new Set<string>();
          const logos = skillGroups
            .flatMap((g) => g.skills)
            .filter((s) => {
              const b = brandOf(s);
              if (!b || seen.has(b)) return false;
              seen.add(b);
              return true;
            });
          if (logos.length < 8) return null;
          const half = Math.ceil(logos.length / 2);
          const rows = [logos.slice(0, half), logos.slice(half)];
          const list = (items: string[], hidden: boolean) => (
            <ul className="marquee-row flex shrink-0 items-center gap-12 pe-12" aria-hidden={hidden || undefined}>
              {items.map((s) => (
                <li key={s} className="marquee-item inline-flex items-center gap-3 whitespace-nowrap font-display text-xl text-muted sm:text-2xl">
                  <TechIcon name={s} className="h-6 w-6 sm:h-7 sm:w-7" />
                  {s}
                </li>
              ))}
            </ul>
          );
          return (
            <div aria-hidden="true" dir="ltr" className="marquee -mx-4 space-y-5 overflow-hidden border-y border-line py-8 sm:-mx-6">
              {rows.map((r, k) => (
                <div key={k} className={`marquee-track flex w-max ${k === 1 ? "marquee-reverse" : ""}`}>
                  {list(r, false)}
                  {list(r, true)}
                </div>
              ))}
            </div>
          );
        })()}

        {/* Seven languages, shown as a feature rather than hidden in a menu. */}
        <section aria-label={t.language} className="rule-top flex flex-col gap-3 py-6 text-sm text-muted sm:flex-row sm:items-baseline sm:gap-6">
          <p className="max-w-sm shrink-0">{t.languages}</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {LOCALES.map((l) => (
              <li key={l}>
                <Link
                  href={`/${l}`}
                  lang={l}
                  hrefLang={l}
                  aria-current={l === locale ? "page" : undefined}
                  className="link-underline inline-flex min-h-11 items-center text-base text-text aria-[current]:text-accent sm:min-h-0"
                >
                  {LOCALE_INFO[l].label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <div data-reveal className="pb-6">
          <RtlDemo title={t.rtlDemo.title} text={t.rtlDemo.text} toggle={t.rtlDemo.toggle} badge={t.rtlDemo.badge} note={t.rtlDemo.note} />
        </div>

        <Section id="about" n={1} {...t.about}>
          <div className="grid gap-8 max-sm:overflow-x-clip max-sm:py-2 sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-start lg:grid-cols-[minmax(0,1fr)_14rem]">
            <p data-reveal className="max-w-2xl text-lg leading-relaxed text-muted sm:text-xl sm:leading-relaxed">
              {profile.about}
            </p>
            <TechOrbit className="mx-auto w-40 sm:order-last sm:mx-0 sm:w-full" names={orbitStack}>
            <figure data-reveal className="photo-wipe">
              <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-surface">
                {profile.photoUrl ? (
                  <ShimmerImage src={profile.photoUrl} alt={profile.name} fill sizes="(min-width: 1024px) 224px, 192px" className="object-cover" />
                ) : (
                  <div className="font-display grid h-full w-full place-items-center text-7xl text-accent">{initial}</div>
                )}
              </div>
              <figcaption className="mt-2 text-xs text-muted">{profile.name}</figcaption>
            </figure>
            </TechOrbit>
          </div>
          {(() => {
            // Profile as code: everything here comes from the CMS.
            const now = experiences.find((x) => !x.endDate && x.startDate);
            // Headline skills first (in this order, if listed in the CMS), then the rest.
            const all = [...new Set(skillGroups.flatMap((g) => g.skills))];
            const lead = ["react", "next", "typescript", "redux", "vue", "tailwind"]
              .map((k) => all.find((x) => x.toLowerCase().startsWith(k)))
              .filter((x): x is string => Boolean(x));
            const stack = [...new Set([...lead, ...all])].slice(0, 6);
            const clients = [...new Set(projects.map((pr) => pr.client).filter(Boolean))].slice(0, 4);
            const fields = [
              { key: "role", value: profile.title },
              { key: "location", value: profile.location },
              ...(now ? [{ key: "now", value: `${now.role} @ ${now.company}` }] : []),
              { key: "experienceYears", value: careerYears },
              ...(stack.length ? [{ key: "stack", value: stack }] : []),
              ...(clients.length ? [{ key: "builtFor", value: clients }] : []),
            ];
            return <CodeBio name="rifaque" file="rifaque.ts" comment="about me, in TypeScript" fields={fields} />;
          })()}
          <div data-reveal className="mt-10 grid gap-6 rounded-2xl border border-line p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_9.5rem] md:items-start">
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            <p className="font-display text-lg sm:col-span-2">{t.me.title}</p>
            {profile.location && (
              <div>
                <dt className="text-xs text-muted">{t.me.based}</dt>
                <dd className="mt-1">{profile.location}</dd>
              </div>
            )}
            {profile.hometown && (
              <div>
                <dt className="text-xs text-muted">{t.me.hometown}</dt>
                <dd className="mt-1">{profile.hometown}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-muted">{t.me.education}</dt>
              <dd className="mt-1">{t.me.degree}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{t.me.email}</dt>
              <dd className="mt-1 break-all" dir="ltr">
                <a href={`mailto:${profile.email}`} data-track="contact_click" data-track-method="email_about" className="link-underline">
                  {profile.email}
                </a>
              </dd>
            </div>
            {phoneDigits && (
              <div>
                <dt className="text-xs text-muted">{t.me.phone}</dt>
                <dd className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <a href={`tel:${phoneDigits}`} dir="ltr" data-track="contact_click" data-track-method="phone_about" className="link-underline">
                    {profile.phone}
                  </a>
                  <a href={`https://wa.me/${phoneDigits.replace("+", "")}`} target="_blank" rel="noreferrer" data-track="contact_click" data-track-method="whatsapp_about" className="inline-flex items-center gap-1.5 text-sm text-accent link-underline">
                    <WhatsAppIcon />
                    {t.me.whatsapp}
                  </a>
                </dd>
              </div>
            )}
            {phone2Digits && (
              <div>
                <dt className="text-xs text-muted">{t.me.phone2}</dt>
                <dd className="mt-1">
                  <a href={`tel:${phone2Digits}`} dir="ltr" data-track="contact_click" data-track-method="phone2_about" className="link-underline">
                    {profile.phone2}
                  </a>
                </dd>
              </div>
            )}
            {profile.instagram && (
              <div>
                <dt className="text-xs text-muted">Instagram</dt>
                <dd className="mt-1">
                  <a href={profile.instagram} target="_blank" rel="noreferrer" dir="ltr" data-track="contact_click" data-track-method="instagram_about" className="link-underline inline-flex items-center gap-1.5">
                    <InstagramIcon />@{igHandle || "instagram"}
                  </a>
                </dd>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <a
                href={vcardHref}
                download="Mohammed_Rifaque.vcf"
                data-track="contact_click"
                data-track-method="vcard"
                className="btn btn-outline btn-sm"
              >
                <PhoneIcon />
                {t.me.save}
              </a>
              <Link href={`/${locale}/card`} data-track="cta_click" data-track-label="digital_card" className="btn btn-outline btn-sm group">
                {t.card.open}
                <ArrowIcon />
              </Link>
            </div>
          </dl>
          <figure className="w-36 justify-self-start md:w-full">
            <div
              role="img"
              aria-label={t.me.scan}
              className="overflow-hidden rounded-lg bg-white p-1 [&>svg]:h-auto [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: vcardQr }}
            />
            <figcaption className="mt-2 text-xs leading-snug text-muted">{t.me.scan}</figcaption>
          </figure>
          </div>
          <CareerGlance
            title={t.glance.title}
            locale={LOCALE_INFO[locale].intl}
            rtl={LOCALE_INFO[locale].dir === "rtl"}
            roles={experiences.map((x) => ({
              company: x.company,
              role: x.role,
              start: x.startDate,
              end: x.endDate,
              logoUrl: x.logoUrl,
              period: `${x.startDate ? formatMonth(x.startDate, locale) : ""} – ${x.endDate ? formatMonth(x.endDate, locale) : t.present}`,
            }))}
            stats={[
              { value: careerYears, suffix: "+", label: t.glance.years },
              { value: new Set(experiences.map((x) => x.company)).size, label: t.glance.companies },
              { value: Math.max(profile.projectsShipped || 0, projects.length), suffix: profile.projectsShipped ? "+" : undefined, label: t.glance.projects },
              { value: techCount, suffix: "+", label: t.glance.tech },
            ]}
          />
        </Section>

        <Section id="experience" n={2} {...t.experience}>
          <ol data-reveal-rail className="timeline timeline-badges relative">
            {experiences.map((x, idx) => {
              const current = !x.endDate && Boolean(x.startDate);
              const from = x.startDate ? formatMonth(x.startDate, locale) : "";
              const to = x.endDate ? formatMonth(x.endDate, locale) : t.present;
              const duration = formatDuration(x.startDate, x.endDate, locale);
              // Monogram from the company name ("Appstation Pvt. Ltd." → "AP"), drawn on the rail.
              const mark = x.company
                .replace(/\b(pvt|ltd|llc|inc|technology|technologies|solutions)\b\.?/gi, "")
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase())
                .join("");
              return (
                <li
                  key={`${x.company}-${x.order}`}
                  data-reveal
                  className="group relative grid gap-x-8 gap-y-2 border-b border-line py-8 ps-14 first:pt-0 last:border-0 sm:grid-cols-[9.5rem_1fr]"
                >
                  <span
                    aria-hidden="true"
                    className={`timeline-badge badge-pop absolute start-0 grid h-10 w-10 place-items-center overflow-hidden rounded-full border text-[0.7rem] font-semibold tracking-wide transition-colors duration-300 ${idx === 0 ? "top-0" : "top-8"} ${current ? "is-current border-accent bg-accent text-bg" : "border-line bg-surface text-muted group-hover:border-accent group-hover:text-accent"}`}
                  >
                    {x.logoUrl ? (
                      <Image src={x.logoUrl} alt="" width={40} height={40} className="h-full w-full rounded-full bg-white object-contain p-1.5" />
                    ) : (
                      mark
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
                    {duration && <span className="block text-xs">{duration}</span>}
                  </p>
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-medium transition-colors duration-300 group-hover:text-accent sm:text-2xl">{x.role}</h3>
                    <p className="mt-1 text-muted">
                      <span className="text-text" dir="ltr">{x.company}</span>
                      {x.location && <span> · {x.location}</span>}
                    </p>
                    {x.parentCompany && (
                      <p className="mt-2 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs text-muted" dir="auto">
                        {x.parentLogoUrl && <Image src={x.parentLogoUrl} alt="" width={16} height={16} className="h-4 w-4 object-contain" />}
                        {x.parentCompany}
                      </p>
                    )}
                    <ul className="mt-4 max-w-2xl space-y-2 leading-relaxed text-muted">
                      {x.highlights.map((h, i) => (
                        <li key={h} style={{ "--i": i } as React.CSSProperties} className="bullet-in flex gap-3">
                          <span aria-hidden="true" className="bullet-dash mt-[0.7em] h-px w-3 shrink-0 bg-accent" />
                          <span className="bullet-text">{h}</span>
                        </li>
                      ))}
                    </ul>
                    {x.technologies.length > 0 && (
                      <ul aria-label={t.stack} dir="ltr" className="mt-5 flex flex-wrap gap-1.5 rtl:justify-end">
                        {x.technologies.map((tech, i) => (
                          <li key={tech} style={{ "--i": i + x.highlights.length } as React.CSSProperties} className="chip-in inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs text-muted transition-colors duration-300 group-hover:border-accent/40">
                            <TechIcon name={tech} className="h-3 w-3" />
                            {tech}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          <Link href={`/${locale}/experience`} data-track="cta_click" data-track-label="full_experience" className="btn btn-outline group mt-8">
            {t.expPage.seeAll}
            <ArrowIcon />
          </Link>
        </Section>

        <Section id="work" n={3} {...t.work}>
          {/* Projects are panels that stack as you scroll: each one sticks a little lower than the last
              and the next slides over it (desktop with enough height; elsewhere a plain list). */}
          <div className="stack space-y-10 sm:space-y-16">
            {projects.map((p, i) => {
              const featured = i === 0;
              const flip = !featured && i % 2 === 0;
              return (
                <article
                  key={p.slug}
                  data-tilt="2.5"
                  style={{ "--i": i } as React.CSSProperties}
                  className={`case stack-panel group relative grid gap-6 rounded-2xl border border-line bg-surface p-5 shadow-[0_-12px_40px_-24px_rgb(0_0_0/0.45)] sm:p-7 ${featured ? "" : `md:grid-cols-[1.15fr_1fr] md:items-center md:gap-10 ${flip ? "md:[&>*:first-child]:order-last" : ""}`}`}
                >
                  {p.images.length > 0 ? (
                    <div className="case-media relative rounded-sm ring-1 ring-line">
                      <FlipMedia
                        openLabel={t.flip.open}
                        closeLabel={t.flip.close}
                        front={
                          <div className="relative overflow-hidden rounded-sm">
                            <ProjectSlider
                              images={p.images}
                              title={p.title}
                              slideLabel={t.slide}
                              shotLabel={t.screenshot}
                              frameClass={featured ? "aspect-[1420/650]" : "aspect-[4/3]"}
                              sizes={featured ? "(min-width: 1024px) 800px, 100vw" : "(min-width: 768px) 420px, 100vw"}
                            />
                            <QuickPreview images={p.images} title={p.title} label={t.preview_} labels={t.gal} />
                          </div>
                        }
                        back={
                          <div className="mfb flex h-full flex-col">
                            <p className="mfb-title text-xs font-medium uppercase tracking-[0.16em] text-accent">{t.flip.open}</p>
                            <ul className="mfb-points">
                              {builtPoints(p.details).map((pt) => (
                                <li key={pt} className="flex gap-3 leading-snug">
                                  <span aria-hidden="true" className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                                  <span className="mfb-text">{pt}</span>
                                </li>
                              ))}
                            </ul>
                            {p.tags.length > 0 && (
                              <ul aria-label={t.stack} dir="ltr" className="mfb-icons mt-auto flex flex-wrap gap-2 rtl:justify-end">
                                {p.tags.slice(0, 8).map((tag) => (
                                  <li key={tag} title={tag} className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-bg">
                                    <TechIcon name={tag} className="h-5 w-5" />
                                    <span className="sr-only">{tag}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        }
                      />
                    </div>
                  ) : null}
                  <div className={`case-copy ${featured ? "grid gap-x-10 gap-y-4 md:grid-cols-[1fr_15rem]" : ""}`}>
                    <div>
                      <p className="flex items-baseline gap-3 text-sm text-muted">
                        <span className="font-display tabular-nums text-accent">{String(i + 1).padStart(2, "0")}</span>
                        {p.client && <span>{p.client}</span>}
                      </p>
                      <h3 className={`font-display mt-2 font-medium leading-tight ${featured ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl"}`}>
                        <Link
                          href={`/${locale}/projects/${p.slug}`}
                          data-track="project_click"
                          data-track-project={p.title}
                          className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-[var(--accent)]"
                        >
                          {p.title}
                        </Link>
                      </h3>
                      <p className="mt-3 max-w-xl leading-relaxed text-muted">{p.summary}</p>
                    </div>
                    <div className={featured ? "md:pt-8" : "mt-5"}>
                      {p.tags.length > 0 && (
                        <ul aria-label={t.stack} dir="ltr" className="flex flex-wrap gap-1.5 rtl:justify-end">
                          {p.tags.map((tag, k) => (
                            <li key={tag} style={{ "--k": k } as React.CSSProperties} className="case-tag inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">
                              <TechIcon name={tag} className="h-3 w-3" />
                              {tag}
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-accent">
                        <span className="case-link">{t.readCase}</span>
                        <ArrowIcon />
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
            <StackDepth />
            <div data-reveal className="relative flex flex-col gap-3 border-s-2 border-line bg-bg py-2 ps-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
              <p className="max-w-xl leading-relaxed text-muted">{t.moreWork}</p>
              <AskAssistant
                label={t.moreWorkCta}
                className="link-underline inline-flex min-h-11 w-fit shrink-0 items-center text-sm font-medium text-accent"
              />
            </div>
          </div>
        </Section>

        <Section id="ai" n={4} kicker={t.ai.kicker} title={t.ai.title}>
          <p data-reveal className="max-w-2xl text-lg leading-relaxed text-muted">{t.ai.intro}</p>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {aiProjects.map(({ p, points, tryIt }) => (
              <article key={p!.slug} data-reveal data-tilt="2.5" className="flex flex-col rounded-2xl border border-line bg-surface p-5 sm:p-6">
                <p className="text-xs text-muted">{p!.client}</p>
                <h3 className="font-display mt-1 text-2xl font-medium">{p!.title}</h3>
                <ul className="mt-4 flex-1 space-y-2.5 text-sm leading-relaxed text-muted">
                  {points.map((pt) => (
                    <li key={pt} className="flex gap-2.5">
                      <span aria-hidden="true" className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                      {pt}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Link href={`/${locale}/projects/${p!.slug}`} data-track="cta_click" data-track-label={`ai_case_${p!.slug}`} className="btn btn-outline btn-sm group">
                    {t.ai.caseStudy}
                    <ArrowIcon />
                  </Link>
                  {tryIt && (
                    // eslint-disable-next-line @next/next/no-html-link-for-pages -- the AI app has its own layout
                    <a href="/ai" data-track="cta_click" data-track-label="ai_try" className="btn btn-sm group">
                      {t.ai.tryIt}
                      <ArrowIcon />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
          {aiTools.length > 0 && (
            <div data-reveal className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
              <span>{t.ai.daily}:</span>
              <ul className="flex flex-wrap gap-1.5" dir="ltr">
                {aiTools.map((x) => (
                  <li key={x} className="inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-1 text-text">
                    <TechIcon name={x} />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Section>

        <Section id="skills" n={5} {...t.skills}>
          <div className="grid gap-x-10 sm:grid-cols-2">
            {skillGroups.map((g) => (
              <div key={g.name} data-reveal className="border-t border-line py-5">
                <h3 className="flex items-center gap-2 text-sm font-medium">
                  <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-md bg-accent-soft text-accent">
                    <CarbonIcon name={g.icon} />
                  </span>
                  {g.name}
                </h3>
                <ul className="mt-3 flex flex-wrap gap-1.5" dir="ltr">
                  {g.skills.map((sk, i) => (
                    <li key={sk} style={{ "--i": i } as React.CSSProperties} className="chip-in inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-1 text-sm text-muted transition-colors hover:border-accent hover:text-text">
                      <TechIcon name={sk} />
                      {sk}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <TechTimeline
            title={t.glance.techTitle}
            hint={t.glance.techHint}
            showAll={t.glance.techAll}
            showLess={t.glance.techLess}
            yrs={t.glance.yrs}
            locale={LOCALE_INFO[locale].intl}
            rtl={LOCALE_INFO[locale].dir === "rtl"}
            jobs={experiences.map((x) => ({ company: x.company, role: x.role, start: x.startDate, end: x.endDate, technologies: x.technologies }))}
          />
        </Section>

        <Section id="contact" n={6} kicker={t.contact.kicker} title={t.contact.title}>
          <p data-reveal className="max-w-xl text-lg leading-relaxed text-muted">{t.contact.text}</p>
          <div data-reveal className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <a href={`mailto:${profile.email}`} data-track="contact_click" data-tilt="6" data-track-method="email" className="contact-card sm:col-span-2 lg:col-span-3 flex min-h-16 items-center gap-4 rounded-2xl border border-line bg-surface p-4 font-medium transition-colors hover:border-accent hover:text-accent min-w-0">
              <span className="contact-icon grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                <MailIcon />
              </span>
              <span className="min-w-0 break-all text-[0.9375rem]" dir="ltr">{profile.email}</span>
            </a>
            {phoneDigits && (
              <a href={`tel:${phoneDigits}`} data-track="contact_click" data-tilt="6" data-track-method="phone" className="contact-card flex min-h-16 items-center gap-4 rounded-2xl border border-line bg-surface p-4 font-medium transition-colors hover:border-accent hover:text-accent">
                <span className="contact-icon grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                  <PhoneIcon />
                </span>
                <span className="whitespace-nowrap text-[0.9375rem]" dir="ltr">{profile.phone}</span>
              </a>
            )}
            {phoneDigits && (
              <a href={`https://wa.me/${phoneDigits.replace("+", "")}`} target="_blank" rel="noreferrer" data-track="contact_click" data-tilt="6" data-track-method="whatsapp" className="contact-card flex min-h-16 items-center gap-4 rounded-2xl border border-line bg-surface p-4 font-medium transition-colors hover:border-accent hover:text-accent">
                <span className="contact-icon grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                  <WhatsAppIcon />
                </span>
                {t.me.whatsapp}
              </a>
            )}
            {profile.linkedin && (
              <a href={profile.linkedin} target="_blank" rel="noreferrer" data-track="contact_click" data-tilt="6" data-track-method="linkedin" className="contact-card flex min-h-16 items-center gap-4 rounded-2xl border border-line bg-surface p-4 font-medium transition-colors hover:border-accent hover:text-accent">
                <span className="contact-icon grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                  <LinkedInIcon />
                </span>
                LinkedIn
              </a>
            )}
            {profile.github && (
              <a href={profile.github} target="_blank" rel="noreferrer" data-track="contact_click" data-tilt="6" data-track-method="github" className="contact-card flex min-h-16 items-center gap-4 rounded-2xl border border-line bg-surface p-4 font-medium transition-colors hover:border-accent hover:text-accent">
                <span className="contact-icon grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                  <GitHubIcon />
                </span>
                GitHub
              </a>
            )}
            {profile.instagram && (
              <a href={profile.instagram} target="_blank" rel="noreferrer" data-track="contact_click" data-tilt="6" data-track-method="instagram" className="contact-card flex min-h-16 items-center gap-4 rounded-2xl border border-line bg-surface p-4 font-medium transition-colors hover:border-accent hover:text-accent">
                <span className="contact-icon grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                  <InstagramIcon />
                </span>
                Instagram
              </a>
            )}
          </div>

          {/* Form fields come from Contentful (Form "contact"). */}
          <div data-reveal className="mt-6 text-start">
            <ContactForm locale={locale} form={contactForm} labels={t.form} />
          </div>

          <div data-reveal className="mt-6 flex flex-col gap-4 rounded-2xl border border-dashed border-line p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <p className="font-display text-lg">{t.askTitle}</p>
              <p className="mt-1 max-w-lg text-sm text-muted">{t.askText}</p>
            </div>
            <AskAssistant label={t.askOpen} className="btn btn-outline btn-sm w-fit shrink-0" />
          </div>
        </Section>
      </main>

      <SiteFooter locale={locale} profile={profile} />
      <RevealObserver />
      <TiltCards />
      <BackToTop label={t.footer.top} />
      <ClickTracker />
    </>
  );
}
