"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { Locale } from "@/lib/i18n";

/**
 * EN | عربي toggle. The pill moves the moment it's clicked (no waiting for the next page),
 * the other language is preloaded as soon as the header renders, and a thin bar shows progress.
 */
export function LanguageSwitch({ locale, switchPath }: { locale: Locale; switchPath: string }) {
  const router = useRouter();
  const [target, setTarget] = useState<Locale>(locale);
  const [pending, startTransition] = useTransition();
  const other: Locale = locale === "en" ? "ar" : "en";
  const shown = pending ? target : locale;

  // Preload the other language's page so switching is instant.
  useEffect(() => {
    router.prefetch(`/${other}${switchPath}`);
  }, [router, other, switchPath]);

  return (
    <>
      {pending && <span aria-hidden="true" className="route-progress" />}
      <div role="group" aria-label={locale === "ar" ? "اللغة" : "Language"} className="relative flex rounded-full border border-line bg-surface p-0.5 text-xs font-medium" dir="ltr">
        <span
          aria-hidden="true"
          className={`absolute inset-y-0.5 w-[calc(50%-2px)] rounded-full bg-accent transition-transform duration-300 ease-out ${
            shown === "ar" ? "translate-x-full" : "translate-x-0"
          }`}
        />
        {(["en", "ar"] as const).map((l) => (
          <Link
            key={l}
            href={`/${l}${switchPath}`}
            hrefLang={l}
            lang={l}
            prefetch
            aria-current={l === locale ? "page" : undefined}
            aria-label={l === "en" ? "English" : "العربية"}
            {...(l !== locale ? { "data-track": "language_switch", "data-track-to": l } : {})}
            onClick={(e) => {
              if (l === locale || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              setTarget(l);
              startTransition(() => router.push(`/${l}${switchPath}${location.hash}`, { scroll: false }));
            }}
            className={`relative z-10 grid h-7 w-11 place-items-center rounded-full transition-colors ${
              l === shown ? "text-bg" : "text-muted hover:text-text"
            }`}
          >
            {l === "en" ? "EN" : "عربي"}
          </Link>
        ))}
      </div>
    </>
  );
}
