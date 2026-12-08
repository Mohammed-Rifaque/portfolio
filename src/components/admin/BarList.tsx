/** Ranked horizontal bars (single series): label + value in text colour, bar in series-1. Pure HTML, works without JS. */
export function BarList({ items, empty = "No data yet" }: { items: { label: string; value: number }[]; empty?: string }) {
  if (!items.length || items.every((i) => !i.value)) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  const max = Math.max(...items.map((i) => i.value), 1);
  const total = items.reduce((a, i) => a + i.value, 0);
  return (
    <ul className="space-y-1.5">
      {items.map((i) => (
        <li key={i.label} className="group relative" title={`${i.label}: ${i.value} (${Math.round((i.value / total) * 100)}%)`}>
          <div
            className="absolute inset-y-0 start-0 rounded-e-[4px] bg-[var(--series-1)] opacity-20 transition-opacity group-hover:opacity-30"
            style={{ width: `${Math.max(2, (i.value / max) * 100)}%` }}
            aria-hidden="true"
          />
          <div className="relative flex items-center justify-between gap-3 px-2.5 py-1.5 text-sm">
            <span className="truncate">{i.label}</span>
            <span className="tabular-nums text-muted">{i.value.toLocaleString("en")}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Step-by-step drop-off: each bar is the share of visitors who reached that step. */
export function Funnel({ steps, empty = "No visits yet" }: { steps: { label: string; value: number }[]; empty?: string }) {
  const top = steps[0]?.value ?? 0;
  if (!top) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => {
        const pct = Math.round((s.value / top) * 100);
        return (
          <li key={s.label}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">
                <span className="me-2 tabular-nums text-muted">{i + 1}.</span>
                {s.label}
              </span>
              <span className="shrink-0 tabular-nums">
                {s.value.toLocaleString("en")} <span className="text-muted">({pct}%)</span>
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--series-1)_12%,transparent)]" aria-hidden="true">
              <div className="h-full rounded-full bg-[var(--series-1)]" style={{ width: `${Math.max(pct, s.value ? 2 : 0)}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
