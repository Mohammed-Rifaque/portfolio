export const LOCALES = ["en", "ar"] as const;
export type Locale = (typeof LOCALES)[number];

export const isLocale = (v: string): v is Locale => (LOCALES as readonly string[]).includes(v);
export const dir = (l: Locale) => (l === "ar" ? "rtl" : "ltr");
/** Contentful locale code for each site locale. */
export const cmsLocale = (l: Locale) => (l === "ar" ? "ar" : "en-US");

/** Interface text that isn't stored in Contentful. */
export const ui = {
  en: {
    nav: { about: "About", skills: "Skills", experience: "Experience", work: "Work", contact: "Contact" },
    resume: "Resume",
    resumeTitle: "Mohammed Rifaque — Resume",
    pdf: "PDF",
    word: "Word",
    close: "Close",
    viewWork: "View work",
    getInTouch: "Get in touch",
    about: { kicker: "About", title: "A bit about me." },
    skills: { kicker: "Skills", title: "Tools I work with." },
    experience: { kicker: "Experience", title: "Where I've worked." },
    work: { kicker: "Work", title: "Selected projects." },
    contact: {
      kicker: "Contact",
      title: "Let's build something together.",
      text: "Open to frontend roles and interesting projects. The quickest way to reach me is email.",
    },
    preview: "Preview mode: showing unpublished drafts",
    exitPreview: "Exit preview",
    backToTop: "back to top",
    switchTo: "العربية",
    switchLabel: "اقرأ هذه الصفحة بالعربية",
    theme: "Toggle colour theme",
    toolsLabel: "Tools and technologies I use",
    slide: "Show image",
    preview_: "Quick preview",
    share: "Share",
    copied: "Link copied",
    skip: "Skip to content",
    backToWork: "All projects",
    visitSite: "Visit live site",
    builtWith: "Built with",
    gallery: "Screenshots",
    myRole: "What I did",
    client: "Client",
    viewProject: "View project",
    prevProject: "Previous project",
    nextProject: "Next project",
    gal: { open: "Open image", close: "Close", prev: "Previous image", next: "Next image", of: "of" },
    present: "Present",
    current: "Current",
  },
  ar: {
    nav: { about: "نبذة", skills: "المهارات", experience: "الخبرات", work: "الأعمال", contact: "تواصل" },
    resume: "السيرة الذاتية",
    resumeTitle: "السيرة الذاتية — محمد رفاق",
    pdf: "PDF",
    word: "Word",
    close: "إغلاق",
    viewWork: "شاهد أعمالي",
    getInTouch: "تواصل معي",
    about: { kicker: "نبذة", title: "نبذة عنّي." },
    skills: { kicker: "المهارات", title: "الأدوات التي أعمل بها." },
    experience: { kicker: "الخبرات", title: "أين عملت." },
    work: { kicker: "الأعمال", title: "مشاريع مختارة." },
    contact: {
      kicker: "تواصل",
      title: "لنبنِ شيئًا معًا.",
      text: "منفتح على وظائف تطوير الواجهات الأمامية والمشاريع المميزة. أسرع طريقة للتواصل معي هي البريد الإلكتروني.",
    },
    preview: "وضع المعاينة: يتم عرض المسودات غير المنشورة",
    exitPreview: "الخروج من المعاينة",
    backToTop: "العودة إلى الأعلى",
    switchTo: "English",
    switchLabel: "Read this page in English",
    theme: "تبديل نمط الألوان",
    toolsLabel: "الأدوات والتقنيات التي أستخدمها",
    slide: "عرض الصورة",
    preview_: "معاينة سريعة",
    share: "مشاركة",
    copied: "تم نسخ الرابط",
    skip: "انتقل إلى المحتوى",
    backToWork: "كل المشاريع",
    visitSite: "زيارة الموقع",
    builtWith: "التقنيات المستخدمة",
    gallery: "لقطات الشاشة",
    myRole: "ما قمت به",
    client: "الجهة",
    viewProject: "عرض المشروع",
    prevProject: "المشروع السابق",
    nextProject: "المشروع التالي",
    gal: { open: "فتح الصورة", close: "إغلاق", prev: "الصورة السابقة", next: "الصورة التالية", of: "من" },
    present: "حتى الآن",
    current: "حاليًا",
  },
} as const;

/** "Feb 2025" / "فبراير 2025" (Western digits in Arabic, as is common in Qatar). */
export function formatMonth(iso: string, l: Locale) {
  if (!iso) return "";
  return new Intl.DateTimeFormat(l === "ar" ? "ar-u-nu-latn" : "en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(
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
  if (l === "en") {
    const part = (n: number, w: string) => (n ? `${n} ${w}${n > 1 ? "s" : ""}` : "");
    return [part(y, "yr"), part(m, "mo")].filter(Boolean).join(" ");
  }
  const pr = new Intl.PluralRules("ar");
  const ar = (n: number, one: string, two: string, few: string, many: string) => {
    if (!n) return "";
    const c = pr.select(n);
    return c === "one" ? one : c === "two" ? two : c === "few" ? `${n} ${few}` : `${n} ${many}`;
  };
  return [ar(y, "سنة", "سنتان", "سنوات", "سنة"), ar(m, "شهر", "شهران", "أشهر", "شهرًا")].filter(Boolean).join(" و");
}
