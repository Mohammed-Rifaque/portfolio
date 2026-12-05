/** Ranked horizontal bars (single series): label + value in text colour, bar in series-1. Pure HTML, works without JS. */
export function BarList({ items, empty = "No data yet" }: { items: { label: string; value: number }[]; empty?: string }) {
  if (!items.length) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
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
