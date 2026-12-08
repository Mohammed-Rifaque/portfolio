import { requireUser } from "@/auth";
import { getContent, getLanguageSettings } from "@/lib/content";
import { LOCALE_INFO, LOCALES, isMachineTranslated } from "@/lib/i18n";
import { collect } from "@/lib/translate";

export const metadata = { title: "Translations" };

/**
 * Which visitor-facing strings have a hand-checked translation in the CMS ("translation" entries),
 * which are left to machine translation, and which overrides no longer match any English text
 * (stale: the English changed after the override was written). Read-only; edits happen in Contentful.
 */
export default async function TranslationsPage() {
  await requireUser("content:manage");
  const [en, settings] = await Promise.all([getContent("en", false), getLanguageSettings()]);
  const source = collect(en);
  const sourceSet = new Set(source);
  const langs = LOCALES.filter(isMachineTranslated);

  const rows = langs.map((l) => {
    const o = settings.overrides[l] ?? {};
    const done = (s: string) => typeof o[s] === "string" && o[s].trim() !== "";
    return {
      l,
      hidden: settings.hidden.includes(l),
      missing: source.filter((s) => !done(s)),
      stale: Object.keys(o).filter((k) => !sourceSet.has(k)),
      reviewed: source.filter(done).length,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Translations</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          {source.length} English strings from Contentful. Arabic is written in the CMS directly. For the other languages, strings
          without a hand-checked override are machine translated; stale overrides point at English text that no longer exists and can be
          deleted or updated in the language&apos;s Translation entry.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => (
          <a key={r.l} href={`#lang-${r.l}`} className="rounded-xl border border-line bg-surface p-4 transition hover:border-accent">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-medium">
                {LOCALE_INFO[r.l].english} <span className="text-muted">({r.l})</span>
              </span>
              {r.hidden && <span className="text-xs text-muted">hidden</span>}
            </div>
            <p className="mt-2 text-sm tabular-nums text-muted">
              {r.reviewed}/{source.length} reviewed · {r.missing.length} machine · {r.stale.length} stale
            </p>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
              <div className="h-full bg-accent" style={{ width: `${source.length ? (r.reviewed / source.length) * 100 : 0}%` }} />
            </div>
          </a>
        ))}
      </div>

      {rows.map((r) => (
        <section key={r.l} id={`lang-${r.l}`} className="scroll-mt-28 rounded-xl border border-line bg-surface p-4 sm:p-6">
          <h2 className="font-display text-xl font-semibold">
            {LOCALE_INFO[r.l].english} <span lang={r.l}>{LOCALE_INFO[r.l].label}</span>
          </h2>
          {r.stale.length > 0 && (
            <details className="mt-4" open>
              <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Stale overrides ({r.stale.length})</summary>
              <ul className="mt-2 space-y-2 text-sm">
                {r.stale.map((k) => (
                  <li key={k} className="break-words border-s-2 border-line ps-3 text-muted">{k}</li>
                ))}
              </ul>
            </details>
          )}
          <details className="mt-4">
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Machine translated, not reviewed ({r.missing.length})</summary>
            {r.missing.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Everything has a hand-checked translation.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm">
                {r.missing.map((k) => (
                  <li key={k} className="break-words border-s-2 border-line ps-3 text-muted">{k.length > 220 ? `${k.slice(0, 220)}…` : k}</li>
                ))}
              </ul>
            )}
          </details>
        </section>
      ))}
    </div>
  );
}
