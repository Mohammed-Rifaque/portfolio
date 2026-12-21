import { ArrowUp, Email, LogoGithub, LogoInstagram, LogoLinkedin, Phone } from "@carbon/icons-react";
import { siWhatsapp } from "simple-icons";

const WhatsApp = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
    <path d={siWhatsapp.path} />
  </svg>
);
import Link from "next/link";
import { Logo } from "@/components/Logo";
import type { Profile } from "@/lib/content";
import { ui, type Locale } from "@/lib/i18n";
import { getPageLinks } from "@/lib/pages";

const sections = ["about", "experience", "work", "ai", "skills", "contact"] as const;

/** Shared footer: quick links, contact icons, back to top. */
export async function SiteFooter({
  locale,
  profile,
  base = "",
}: {
  locale: Locale;
  profile: Profile;
  base?: string;
}) {
  const t = ui[locale];
  const pages = await getPageLinks(locale);
  const f = t.footer;
  const social = [
    profile.email && {
      href: `mailto:${profile.email}`,
      label: "Email",
      Icon: Email,
      track: "email_footer",
    },
    profile.phone && {
      href: `tel:${profile.phone.replace(/[^\d+]/g, "")}`,
      label: profile.phone,
      Icon: Phone,
      track: "phone_footer",
    },
    profile.phone && {
      href: `https://wa.me/${profile.phone.replace(/\D/g, "")}`,
      label: "WhatsApp",
      Icon: WhatsApp,
      track: "whatsapp_footer",
    },
    profile.linkedin && {
      href: profile.linkedin,
      label: "LinkedIn",
      Icon: LogoLinkedin,
      track: "linkedin_footer",
    },
    profile.github && {
      href: profile.github,
      label: "GitHub",
      Icon: LogoGithub,
      track: "github_footer",
    },
    profile.instagram && {
      href: profile.instagram,
      label: "Instagram",
      Icon: LogoInstagram,
      track: "instagram_footer",
    },
  ].filter(Boolean) as {
    href: string;
    label: string;
    Icon: (p: { className?: string; "aria-hidden"?: "true" }) => React.ReactNode;
    track: string;
  }[];

  return (
    <footer className="border-t border-line pb-20 md:pb-0">
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1fr_auto_auto] md:items-start">
        <div>
          <Logo name={profile.name} />
          <p className="mt-3 max-w-xs text-sm text-muted">{profile.title}</p>
        </div>
        <nav aria-label={t.landmarks.footer}>
          <ul className="grid grid-cols-2 gap-x-8 gap-y-0.5 text-sm">
            {/* A page with the same name as a section (e.g. "About") replaces it, so two links never share a label. */}
            {sections.filter((id) => !pages.some((p) => (p.menuLabel || p.title) === t.nav[id])).map((id) => (
              <li key={id}>
                <Link
                  href={`${base}#${id}`}
                  className="inline-block py-1 text-muted transition hover:text-accent"
                >
                  {t.nav[id]}
                </Link>
              </li>
            ))}
            {pages.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/${locale}/${p.slug}`}
                  className="inline-block py-1 text-muted transition hover:text-accent"
                >
                  {p.menuLabel || p.title}
                </Link>
              </li>
            ))}
            <li>
              <Link href={`/${locale}/experience`} className="inline-block py-1 text-muted transition hover:text-accent">
                {t.expPage.metaTitle}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/card`} className="inline-block py-1 text-muted transition hover:text-accent">
                {t.card.open}
              </Link>
            </li>
          </ul>
        </nav>
        <ul className="flex gap-2">
          {social.map(({ href, label, Icon, track }) => (
            <li key={label}>
              <a
                href={href}
                target={href.startsWith("mailto:") ? undefined : "_blank"}
                rel="noreferrer"
                aria-label={label}
                data-track="contact_click"
                data-track-method={track}
                className="grid h-10 w-10 place-items-center rounded-full border border-line text-muted transition hover:border-accent hover:text-accent"
              >
                <Icon aria-hidden="true" className="h-4 w-4" />
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-5 text-xs text-muted sm:px-6">
        <p>
          © {new Date().getFullYear()} {profile.name}. {f.rights}{" "}
          <span className="mx-1">·</span> {f.built}
          <span className="mx-1">·</span>
          <Link className="inline-block py-1.5 transition hover:text-accent" href="/resume-builder">
            {f.resume}
          </Link>
          <span className="mx-1">·</span>
          <Link className="inline-block py-1.5 transition hover:text-accent" href="/legal/privacy">
            {f.privacy}
          </Link>
          <span className="mx-1">·</span>
          <Link className="inline-block py-1.5 transition hover:text-accent" href="/legal/terms">
            {f.terms}
          </Link>
        </p>
        <a
          href="#top"
          className="inline-flex items-center gap-1.5 py-1.5 transition hover:text-accent"
        >
          <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" />
          {f.top}
        </a>
      </div>
    </footer>
  );
}
