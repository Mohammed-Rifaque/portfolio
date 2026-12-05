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
    download: "Download",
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
  },
  ar: {
    nav: { about: "نبذة", skills: "المهارات", experience: "الخبرات", work: "الأعمال", contact: "تواصل" },
    resume: "السيرة الذاتية",
    resumeTitle: "السيرة الذاتية — محمد رفاق",
    download: "تنزيل",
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
  },
} as const;
