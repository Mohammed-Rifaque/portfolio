"use client";

import { Checkmark, ChevronDown, Language } from "@carbon/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { LOCALE_INFO, type Locale } from "@/lib/i18n";
import { track } from "@/lib/track";

/**
 * Language menu. The button label changes the moment a language is picked (no waiting for the
 * next page), pages are preloaded when the menu opens, and a thin bar shows progress.
 * Keyboard: Enter/Space/↓ opens, ↑/↓ moves, Esc closes; links work with JS off too.
 */
export function LanguageSwitch({ locale, switchPath, locales, label }: { locale: Locale; switchPath: string; locales: Locale[]; label: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<Locale>(locale);
  const [pending, startTransition] = useTransition();
  const shown = pending ? target : locale;
  const rootRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<(HTMLAnchorElement | null)[]>([]);
  const href = (l: Locale) => `/${l}${switchPath}`;

  // Preload every language once the menu is first opened.
  useEffect(() => {
    if (open) locales.forEach((l) => l !== locale && router.prefetch(href(l)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- href depends only on switchPath
  }, [open, locales, locale, router, switchPath]);

  // Close on outside click / Esc.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        rootRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    itemsRef.current[Math.max(0, locales.indexOf(locale))]?.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, locales, locale]);

  function go(l: Locale, e: React.MouseEvent) {
    setOpen(false);
    if (l === locale || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    track("language_switch", { from: locale, to: l });
    setTarget(l);
    startTransition(() => router.push(`${href(l)}${location.hash}`, { scroll: false }));
  }

  return (
    <div ref={rootRef} className="relative">
      {pending && <span aria-hidden="true" className="route-progress" />}
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${label}: ${LOCALE_INFO[shown].label}`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-medium transition hover:border-accent hover:text-accent max-sm:w-11 max-sm:px-0 sm:h-9"
      >
        <Language aria-hidden="true" className="h-4 w-4" />
        <span lang={shown} className="max-sm:sr-only">{LOCALE_INFO[shown].short}</span>
        <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 transition-transform max-sm:hidden ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={label}
          className="lang-menu absolute end-0 top-11 z-50 w-52 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-xl"
          onKeyDown={(e) => {
            const i = itemsRef.current.findIndex((el) => el === document.activeElement);
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const n = locales.length;
              itemsRef.current[(i + (e.key === "ArrowDown" ? 1 : n - 1)) % n]?.focus();
            } else if (e.key === "Home" || e.key === "End") {
              e.preventDefault();
              itemsRef.current[e.key === "Home" ? 0 : locales.length - 1]?.focus();
            } else if (e.key === "Tab") setOpen(false);
          }}
        >
          {locales.map((l, i) => {
            const info = LOCALE_INFO[l];
            const current = l === shown;
            return (
              <Link
                key={l}
                ref={(el) => {
                  itemsRef.current[i] = el;
                }}
                role="menuitem"
                href={href(l)}
                hrefLang={l}
                lang={l}
                dir={info.dir}
                prefetch={false}
                aria-current={l === locale ? "page" : undefined}
                onClick={(e) => go(l, e)}
                className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm outline-none transition hover:bg-bg focus-visible:bg-bg ${
                  current ? "text-accent" : ""
                }`}
              >
                <span className="flex flex-col">
                  <span className="font-medium">{info.label}</span>
                  {l !== "en" && (
                    <span lang="en" dir="ltr" className="text-[11px] text-muted">
                      {info.english}
                    </span>
                  )}
                </span>
                {current && <Checkmark aria-hidden="true" className="h-4 w-4 shrink-0" />}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
