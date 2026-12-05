import en from "@/messages/en.json";
import ar from "@/messages/ar.json";
import hi from "@/messages/hi.json";
import ur from "@/messages/ur.json";
import ta from "@/messages/ta.json";
import ml from "@/messages/ml.json";
import kn from "@/messages/kn.json";

export const LOCALES = ["en", "ar", "hi", "ur", "ta", "ml", "kn"] as const;
export type Locale = (typeof LOCALES)[number];

/** Everything locale-specific in one place: menu label, text direction, Intl/OG codes. */
export const LOCALE_INFO: Record<Locale, { label: string; short: string; english: string; dir: "ltr" | "rtl"; intl: string; og: string }> = {
  en: { label: "English", short: "EN", english: "English", dir: "ltr", intl: "en-GB", og: "en_US" },
  ar: { label: "العربية", short: "عربي", english: "Arabic", dir: "rtl", intl: "ar-u-nu-latn", og: "ar_QA" },
  hi: { label: "हिन्दी", short: "हिं", english: "Hindi", dir: "ltr", intl: "hi-IN-u-nu-latn", og: "hi_IN" },
  ur: { label: "اردو", short: "اردو", english: "Urdu", dir: "rtl", intl: "ur-PK-u-nu-latn", og: "ur_PK" },
  ta: { label: "தமிழ்", short: "த", english: "Tamil", dir: "ltr", intl: "ta-IN-u-nu-latn", og: "ta_IN" },
  ml: { label: "മലയാളം", short: "മ", english: "Malayalam", dir: "ltr", intl: "ml-IN-u-nu-latn", og: "ml_IN" },
  kn: { label: "ಕನ್ನಡ", short: "ಕ", english: "Kannada", dir: "ltr", intl: "kn-IN-u-nu-latn", og: "kn_IN" },
};

export const isLocale = (v: string): v is Locale => (LOCALES as readonly string[]).includes(v);
export const dir = (l: Locale) => LOCALE_INFO[l].dir;
/**
 * Contentful locale for each site locale. The free plan allows two (en-US + ar); the other
 * languages read English content, which is then machine-translated (see lib/translate.ts).
 */
export const cmsLocale = (l: Locale) => (l === "ar" ? "ar" : "en-US");
/** True for languages whose CMS content comes from automatic translation. */
export const isMachineTranslated = (l: Locale) => l !== "en" && l !== "ar";

/** Interface text, one JSON file per language in src/messages (same keys in every file). */
export const ui: Record<Locale, typeof en> = { en, ar, hi, ur, ta, ml, kn };

/** "Feb 2025" / "فبراير 2025" (Western digits in Arabic, as is common in Qatar). */
export function formatMonth(iso: string, l: Locale) {
  if (!iso) return "";
  return new Intl.DateTimeFormat(LOCALE_INFO[l].intl, { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(iso),
  );
}

/** Length of a job, e.g. "2 yrs 1 mo" / "سنتان و شهر". */
export function formatDuration(startIso: string, endIso: string, l: Locale) {
  if (!startIso) return "";
  const s = new Date(startIso);
  const e = endIso ? new Date(endIso) : new Date();
  const total = Math.max(1, (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + e.getUTCMonth() - s.getUTCMonth() + (endIso ? 0 : 1));
  const y = Math.floor(total / 12);
  const m = total % 12;
  if (l !== "ar") {
    const u = ui[l].units;
    const part = (n: number, [one, many]: string[]) => (n ? `${n} ${n === 1 ? one : many}` : "");
    return [part(y, u.yr), part(m, u.mo)].filter(Boolean).join(" ");
  }
  const pr = new Intl.PluralRules("ar");
  const ar = (n: number, one: string, two: string, few: string, many: string) => {
    if (!n) return "";
    const c = pr.select(n);
    return c === "one" ? one : c === "two" ? two : c === "few" ? `${n} ${few}` : `${n} ${many}`;
  };
  return [ar(y, "سنة", "سنتان", "سنوات", "سنة"), ar(m, "شهر", "شهران", "أشهر", "شهرًا")].filter(Boolean).join(" و");
}
