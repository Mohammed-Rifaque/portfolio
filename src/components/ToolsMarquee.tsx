import { TechIcon } from "@/components/TechIcon";

/**
 * Two rows of tool chips scrolling in opposite directions. Each row's list is rendered
 * twice so the loop is seamless; it pauses on hover and stops for reduced-motion users.
 * Screen readers get a single plain list instead of the animated duplicates.
 */
export function ToolsMarquee({ tools, label }: { tools: string[]; label: string }) {
  const unique = [...new Set(tools)];
  const half = Math.ceil(unique.length / 2);
  const rows = [unique.slice(0, half), unique.slice(half)];

  return (
    <section aria-label={label} className="marquee relative -mx-4 overflow-hidden py-6 sm:-mx-6">
      <ul className="sr-only">
        {unique.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      {rows.map((row, r) => (
        <div key={r} dir="ltr" aria-hidden="true" className={`marquee-row flex w-max gap-3 py-1.5 ${r === 1 ? "marquee-reverse" : ""}`}>
          {[...row, ...row].map((t, i) => (
            <span
              key={`${t}-${i}`}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface px-4 py-2 text-sm"
            >
              <TechIcon name={t} className="h-4 w-4" />
              {t}
            </span>
          ))}
        </div>
      ))}
    </section>
  );
}
