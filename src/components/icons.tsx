import {
  ArrowRight,
  DocumentPdf,
  Email,
  LogoGithub,
  LogoInstagram,
  Phone,
  LogoLinkedin,
  Portfolio,
} from "@carbon/icons-react";
import { siWhatsapp } from "simple-icons";

/** UI icons from IBM Carbon, sized to the surrounding text. Decorative: a text label always sits beside them. */
const cls = "h-[1.1em] w-[1.1em] shrink-0";

export const ResumeIcon = () => <DocumentPdf aria-hidden="true" className={cls} />;
export const WorkIcon = () => <Portfolio aria-hidden="true" className={cls} />;
export const MailIcon = () => <Email aria-hidden="true" className={cls} />;
export const LinkedInIcon = () => <LogoLinkedin aria-hidden="true" className={cls} />;
export const GitHubIcon = () => <LogoGithub aria-hidden="true" className={cls} />;
export const PhoneIcon = () => <Phone aria-hidden="true" className={cls} />;
export const InstagramIcon = () => <LogoInstagram aria-hidden="true" className={cls} />;
export const ArrowIcon = () => (
  <ArrowRight
    aria-hidden="true"
    className="h-[1em] w-[1em] shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
  />
);

/** WhatsApp logo (Carbon has none), drawn in the current text colour. */
export const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={cls} fill="currentColor">
    <path d={siWhatsapp.path} />
  </svg>
);
