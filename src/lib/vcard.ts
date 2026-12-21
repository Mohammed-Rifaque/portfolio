import QRCode from "qrcode";
import type { Profile } from "@/lib/content";
import { SITE_URL } from "@/lib/site";

/** Digits and a leading + only, for tel: links, WhatsApp and vCards. */
export const phoneDigits = (p: string) => p.replace(/[^\d+]/g, "");

/** "mohammed.rifaque" from an Instagram profile URL. */
export const instagramHandle = (url: string) => url.match(/instagram\.com\/([^/?#]+)/i)?.[1] ?? "";

/** Contact card (vCard 3.0) built from the CMS profile: the full one for the download, a short one for QR codes. */
export function vcards(profile: Profile) {
  const tel = phoneDigits(profile.phone);
  const tel2 = phoneDigits(profile.phone2);
  const full = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${profile.name}`,
    `TITLE:${profile.title}`,
    profile.email && `EMAIL;TYPE=INTERNET:${profile.email}`,
    tel && `TEL;TYPE=CELL:${tel}`,
    tel2 && `TEL;TYPE=VOICE:${tel2}`,
    `URL:${SITE_URL}`,
    profile.linkedin && `X-SOCIALPROFILE;TYPE=linkedin:${profile.linkedin}`,
    profile.instagram && `X-SOCIALPROFILE;TYPE=instagram:${profile.instagram}`,
    profile.location && `ADR;TYPE=HOME:;;;${profile.location};;;`,
    "END:VCARD",
  ]
    .filter(Boolean)
    .join("\r\n");
  // Kept short (name, phones, email, site) so the QR code stays coarse and scans fast.
  const short = ["BEGIN:VCARD", "VERSION:3.0", `FN:${profile.name}`, tel && `TEL;TYPE=CELL:${tel}`, tel2 && `TEL;TYPE=VOICE:${tel2}`, profile.email && `EMAIL:${profile.email}`, `URL:${SITE_URL}`, "END:VCARD"]
    .filter(Boolean)
    .join("\r\n");
  return { full, short, href: `data:text/vcard;charset=utf-8,${encodeURIComponent(full)}` };
}

/** The short vCard as an SVG QR code, black on white so every phone camera reads it. */
export const contactQrSvg = (profile: Profile) =>
  QRCode.toString(vcards(profile).short, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
