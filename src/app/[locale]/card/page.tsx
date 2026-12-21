import { Download, Launch, LogoInstagram, LogoLinkedin, UserFollow } from "@carbon/icons-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClickTracker } from "@/components/ClickTracker";
import { FlipCard, LocalTime } from "@/components/FlipCard";
import { ShareButton } from "@/components/ShareButton";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { WhatsAppIcon } from "@/components/icons";
import { getContent } from "@/lib/content";
import { isLocale, LOCALE_INFO, LOCALES, ui } from "@/lib/i18n";
import { contactQrSvg, instagramHandle, phoneDigits, vcards } from "@/lib/vcard";

export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const { profile } = await getContent(locale);
  const c = ui[locale].card;
  const title = `${c.metaTitle} — ${profile.name}`;
  return {
    title,
    description: c.metaDescription,
    alternates: {
      canonical: `/${locale}/card`,
      languages: { ...Object.fromEntries(LOCALES.map((l) => [l, `/${l}/card`])), "x-default": "/en/card" },
    },
    openGraph: { title, description: c.metaDescription, images: profile.photoUrl ? [profile.photoUrl] : undefined },
  };
}

/** One row in the actions list: icon, label, a short hint, and an arrow for links that leave the site. */
function Action({ href, icon, label, hint, external, download, track }: { href: string; icon: React.ReactNode; label: string; hint: string; external?: boolean; download?: string; track: string }) {
  return (
    <a
      href={href}
      download={download}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      data-track="contact_click"
      data-track-method={track}
      className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-accent"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium transition-colors group-hover:text-accent">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      {external && <Launch aria-hidden="true" className="h-4 w-4 shrink-0 text-muted rtl:-scale-x-100" />}
    </a>
  );
}

export default async function CardPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = ui[locale];
  const c = t.card;
  const { profile, experiences, resumes } = await getContent(locale);
  const now = experiences.find((x) => !x.endDate && x.startDate);
  const qr = await contactQrSvg(profile);
  const tel = phoneDigits(profile.phone);
  const tel2 = phoneDigits(profile.phone2);
  const ig = instagramHandle(profile.instagram);
  const monogram = profile.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const city = profile.location.split(",")[0]?.trim() || profile.location;

  const details: { label: string; value: React.ReactNode }[] = [
    profile.email && { label: t.me.email, value: <a href={`mailto:${profile.email}`} dir="ltr" className="link-underline break-all">{profile.email}</a> },
    tel && { label: t.me.phone, value: <a href={`tel:${tel}`} dir="ltr" className="link-underline">{profile.phone}</a> },
    tel2 && { label: t.me.phone2, value: <a href={`tel:${tel2}`} dir="ltr" className="link-underline">{profile.phone2}</a> },
    profile.location && { label: t.me.based, value: profile.location },
    profile.hometown && { label: t.me.hometown, value: profile.hometown },
    { label: c.localTime, value: <LocalTime locale={LOCALE_INFO[locale].intl} timeZone="Asia/Kolkata" suffix={c.tz.replace("Chennai", city)} /> },
  ].filter(Boolean) as { label: string; value: React.ReactNode }[];

  return (
    <>
      <SiteHeader locale={locale} profile={profile} resumes={resumes} base={`/${locale}`} switchPath="/card" />
      <main id="main" tabIndex={-1} className="mx-auto max-w-5xl px-4 pb-20 pt-12 outline-none sm:px-6 sm:pt-20">
        <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-[0.18em] text-accent">
          <span aria-hidden="true" className="h-px w-8 bg-accent" />
          {c.kicker}
        </p>
        <h1 className="font-display mt-5 max-w-2xl text-4xl font-medium leading-tight tracking-tight sm:text-5xl">{c.title}</h1>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">{c.intro}</p>

        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
          <FlipCard
            name={profile.name}
            title={profile.title}
            company={now?.company ?? ""}
            location={profile.location}
            photoUrl={profile.photoUrl}
            monogram={monogram}
            qrSvg={qr}
            labels={{ showQr: c.showQr, showCard: c.showCard, hint: c.hint, scan: c.scan, card: c.card }}
          />

          <div className="space-y-3">
            <Action href={vcards(profile).href} download="Mohammed_Rifaque.vcf" icon={<UserFollow aria-hidden="true" className="h-5 w-5" />} label={t.me.save} hint={c.saveHint} track="vcard_card" />
            <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4">
              <ShareButton title={`${profile.name} — ${c.kicker}`} label={c.share} copied={t.copied} iconOnly />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{c.share}</span>
                <span className="block text-xs text-muted">{c.shareHint}</span>
              </span>
            </div>
            {resumes[0]?.pdfUrl && (
              <Action href={resumes[0].pdfUrl} external icon={<Download aria-hidden="true" className="h-5 w-5" />} label={t.resume} hint={c.resumeHint} track="resume_card" />
            )}
            {tel && <Action href={`https://wa.me/${tel.replace("+", "")}`} external icon={<WhatsAppIcon />} label={t.me.whatsapp} hint={c.whatsappHint} track="whatsapp_card" />}
            {profile.linkedin && <Action href={profile.linkedin} external icon={<LogoLinkedin aria-hidden="true" className="h-5 w-5" />} label="LinkedIn" hint={c.linkedinHint} track="linkedin_card" />}
            {profile.instagram && (
              <Action href={profile.instagram} external icon={<LogoInstagram aria-hidden="true" className="h-5 w-5" />} label={ig ? `Instagram · @${ig}` : "Instagram"} hint={c.instagramHint} track="instagram_card" />
            )}

            <dl className="mt-6 divide-y divide-line border-y border-line">
              {details.map((d) => (
                <div key={d.label} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted">{d.label}</dt>
                  <dd className="text-end">{d.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </main>
      <SiteFooter locale={locale} profile={profile} base={`/${locale}`} />
      <ClickTracker />
    </>
  );
}
