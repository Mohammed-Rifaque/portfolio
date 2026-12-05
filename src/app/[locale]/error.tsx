"use client";

import { WarningAlt } from "@carbon/icons-react";
import { useEffect } from "react";

const TEXT = {
  en: { title: "Something went wrong", body: "This part of the page couldn't load. It's usually temporary.", retry: "Try again", home: "Go to home page" },
  ar: { title: "حدث خطأ ما", body: "تعذّر تحميل هذا الجزء من الصفحة، وغالبًا ما يكون الأمر مؤقتًا.", retry: "حاول مرة أخرى", home: "العودة إلى الصفحة الرئيسية" },
};

/** Friendly, bilingual error screen for anything that fails while rendering a page. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const lang = typeof document !== "undefined" && document.documentElement.lang === "ar" ? "ar" : "en";
  const t = TEXT[lang];
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main id="main" className="grid min-h-[70dvh] place-items-center px-4">
      <div role="alert" className="max-w-md text-center">
        <WarningAlt aria-hidden="true" className="mx-auto h-10 w-10 text-accent" />
        <h1 className="font-display mt-4 text-2xl font-semibold">{t.title}</h1>
        <p className="mt-2 text-muted">{t.body}</p>
        {error.digest && <p className="mt-2 text-xs text-muted">Ref: {error.digest}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={reset} className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-bg hover:opacity-90">
            {t.retry}
          </button>
          <a href={`/${lang}`} className="rounded-full border border-line px-5 py-2.5 text-sm font-medium hover:border-accent hover:text-accent">
            {t.home}
          </a>
        </div>
      </div>
    </main>
  );
}
