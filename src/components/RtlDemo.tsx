"use client";

import { ArrowRight, Calendar, Checkmark, UserMultiple } from "@carbon/icons-react";
import { useState } from "react";
import { track } from "@/lib/track";

/**
 * One booking card rendered in English or Arabic. Everything is laid out with logical properties
 * (start/end, ps/pe), so switching `dir` mirrors the whole card without a second stylesheet.
 * The card's own copy stays English/Arabic in every site language: it shows the two directions.
 */
const COPY = {
  en: {
    dir: "ltr",
    lang: "en",
    title: "Book a campus tour",
    place: "Education City, Doha",
    date: "Sat, 10:00 AM",
    guests: "2 guests",
    steps: ["Date", "Guests", "Confirm"],
    cta: "Continue",
    note: "Step 2 of 3",
  },
  ar: {
    dir: "rtl",
    lang: "ar",
    title: "احجز جولة في الحرم الجامعي",
    place: "المدينة التعليمية، الدوحة",
    date: "السبت، 10:00 ص",
    guests: "ضيفان",
    steps: ["التاريخ", "الضيوف", "التأكيد"],
    cta: "متابعة",
    note: "الخطوة 2 من 3",
  },
} as const;

export function RtlDemo({ title, text, toggle, badge, note }: { title: string; text: string; toggle: string; badge: string; note: string }) {
  const [lang, setLang] = useState<keyof typeof COPY>("en");
  const c = COPY[lang];
  return (
    <div className="grid gap-6 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:items-center sm:p-7">
      <div>
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent">
          <span aria-hidden="true" className="pulse-dot h-1.5 w-1.5 rounded-full bg-accent" />
          {badge}
        </p>
        <p className="font-display text-xl font-medium sm:text-2xl">{title}</p>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{text}</p>
        <div role="group" aria-label={toggle} className="mt-5 inline-flex rounded-full border border-line p-1" dir="ltr">
          {(["en", "ar"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={lang === k}
              onClick={() => {
                setLang(k);
                track("rtl_demo", { lang: k });
              }}
              className="min-h-9 rounded-full px-4 text-sm text-muted transition-colors aria-pressed:bg-accent aria-pressed:text-bg"
            >
              {k === "en" ? "English" : "العربية"}
            </button>
          ))}
        </div>
      </div>

      <figure className="min-w-0">
      {/* key re-mounts the card so it fades in again on each switch; it is a picture of a UI, not a form */}
      <div key={lang} dir={c.dir} lang={c.lang} aria-live="polite" className="rtl-demo-in pointer-events-none select-none rounded-xl border border-dashed border-accent/50 bg-bg p-4 shadow-sm sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium">{c.title}</p>
            <p className="mt-0.5 text-xs text-muted">{c.place}</p>
          </div>
          <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs text-accent">{c.note}</span>
        </div>

        <ol className="mt-4 flex items-center gap-2 text-xs">
          {c.steps.map((s, i) => (
            <li key={s} className="flex min-w-0 flex-1 items-center gap-2">
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[0.7rem] ${i === 0 ? "border-accent bg-accent text-bg" : i === 1 ? "border-accent text-accent" : "border-line text-muted"}`}
              >
                {i === 0 ? <Checkmark aria-hidden="true" className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className={`truncate ${i === 1 ? "text-text" : "text-muted"}`}>{s}</span>
              {i < c.steps.length - 1 && <span aria-hidden="true" className="h-px flex-1 bg-line" />}
            </li>
          ))}
        </ol>

        <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <span className="flex items-center gap-2 rounded-lg border border-line px-3 py-2">
            <Calendar aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
            <span className="truncate">{c.date}</span>
          </span>
          <span className="flex items-center gap-2 rounded-lg border border-line px-3 py-2">
            <UserMultiple aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
            <span className="truncate">{c.guests}</span>
          </span>
        </div>

        <span className="mt-4 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent-soft px-4 text-sm font-medium text-accent">
          {c.cta}
          <ArrowRight aria-hidden="true" className="h-4 w-4 rtl:-scale-x-100" />
        </span>
      </div>
      <figcaption className="mt-2 text-xs text-muted">{note}</figcaption>
      </figure>
    </div>
  );
}
