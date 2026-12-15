"use client";

import { scaleTime } from "d3-scale";
import { useEffect, useRef, useState } from "react";

/** One job's stack: every technology listed on it was in use from start to end. */
export type TechSpan = { company: string; role: string; start: string; end: string; technologies: string[] };

type Row = { name: string; months: number; order: number; spans: { s: Date; e: Date; company: string }[] };

const ROW = 30;
const AXIS = 26;
const LABEL = 112;
const MAX_ROWS = 12;
/** Everyday tools used at every job: they stay on the job cards and in Skills, but would crowd the
 *  frameworks out of a top-12 chart, so the timeline skips them. */
/** Names that are one technology over time: Redux became Redux Toolkit, so they share a row. */
const ALIASES: Record<string, { key: string; name: string }> = {
  redux: { key: "redux", name: "Redux (RTK)" },
  "redux toolkit": { key: "redux", name: "Redux (RTK)" },
};
const TOOLS = new Set(["git", "github", "bitbucket", "jira", "clickup", "figma", "postman", "sonarqube", "rest apis", "agile / scrum"]);

const monthsBetween = (a: Date, b: Date) => Math.max(1, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth());

/** Merges overlapping or touching spans so a tool used at two jobs at once reads as one bar. */
function merge(spans: Row["spans"]) {
  const out: Row["spans"] = [];
  for (const sp of [...spans].sort((a, b) => +a.s - +b.s)) {
    const last = out[out.length - 1];
    if (last && +sp.s <= +last.e + 40 * 864e5) {
      if (+sp.e > +last.e) last.e = sp.e;
      if (!last.company.split(" · ").includes(sp.company)) last.company += ` · ${sp.company}`;
    } else out.push({ ...sp });
  }
  return out;
}

/**
 * Technologies over time (D3 scales, React-rendered SVG). Rows are the most-used tools ranked by
 * total months; each bar is a stretch of years it was in daily use, from the CMS experience entries.
 */
export function TechTimeline({
  jobs,
  title,
  hint,
  yrs,
  locale,
  rtl,
  showAll,
  showLess,
}: {
  jobs: TechSpan[];
  title: string;
  hint: string;
  yrs: string;
  locale: string;
  rtl: boolean;
  /** "Show all ({n})" and "Show fewer" button labels. */
  showAll: string;
  showLess: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [seen, setSeen] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [all, setAll] = useState(false);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const now = new Date();
  const byName = new Map<string, Row>();
  for (const j of jobs) {
    if (!j.start) continue;
    const s = new Date(j.start);
    const e = j.end ? new Date(j.end) : now;
    [...new Set(j.technologies.map((x) => x.trim()).filter(Boolean))].forEach((t, i) => {
      const lower = t.toLowerCase();
      if (TOOLS.has(lower)) return;
      const key = ALIASES[lower]?.key ?? lower;
      const row = byName.get(key) ?? { name: ALIASES[lower]?.name ?? t, months: 0, order: i, spans: [] };
      row.order = Math.min(row.order, i);
      row.spans.push({ s, e, company: j.company });
      byName.set(key, row);
    });
  }
  const rows = [...byName.values()]
    .map((r) => {
      const spans = merge(r.spans);
      return { ...r, spans, months: spans.reduce((a, x) => a + monthsBetween(x.s, x.e), 0) };
    })
    // Ties (same months, e.g. everything from one job) follow the order the stack is listed in the CMS,
    // which puts the headline tools (Next.js, Vue) ahead of supporting ones (Azure DevOps, Docker).
    .sort((a, b) => b.months - a.months || a.order - b.order || a.name.localeCompare(b.name));
  if (rows.length < 3) return null;
  const visible = all ? rows : rows.slice(0, MAX_ROWS);

  const min = new Date(Math.min(...visible.flatMap((r) => r.spans.map((x) => +x.s))));
  const domainStart = new Date(min.getFullYear(), 0, 1);
  const label = w < 420 ? 88 : LABEL;
  const plot0 = label + 8;
  const plotW = Math.max(40, w - plot0 - 4);
  const x = scaleTime()
    .domain([domainStart, now])
    .range(rtl ? [plot0 + plotW, plot0] : [plot0, plot0 + plotW]);
  const ticks = x.ticks(Math.max(2, Math.min(8, Math.floor(plotW / 70))));
  const fmtYear = new Intl.DateTimeFormat(locale, { year: "numeric" });
  const fmtNum = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const h = visible.length * ROW + AXIS;
  const labelX = rtl ? w : 0;

  return (
    <figure className="mt-10 rounded-2xl border border-line bg-surface p-5 sm:p-6" data-reveal>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-muted">{hint}</span>
      </figcaption>
      <div ref={boxRef} className="relative mt-4" style={{ height: h }}>
        {w > 0 && (
          <svg width={w} height={h} role="group" aria-label={title} className="block overflow-visible">
            {ticks.map((y) => (
              <g key={+y} transform={`translate(${x(y)},0)`}>
                <line y1={0} y2={h - AXIS} stroke="var(--line)" />
                <text y={h - 8} textAnchor="middle" className="fill-[var(--muted)] text-[11px] tabular-nums">
                  {fmtYear.format(y)}
                </text>
              </g>
            ))}
            {visible.map((r, i) => {
              const y = i * ROW;
              const on = hover === i;
              const dim = hover !== null && !on;
              const years = r.months / 12;
              return (
                <g
                  key={r.name}
                  tabIndex={0}
                  role="img"
                  aria-label={`${r.name}: ${fmtNum.format(years)} ${yrs}, ${r.spans.map((sp) => sp.company).join(", ")}`}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  className="cursor-default outline-none"
                  style={{ opacity: dim ? 0.45 : 1, transition: "opacity .2s" }}
                >
                  {/* Hit target: the whole row, not just the thin bar. */}
                  <rect x={0} y={y} width={w} height={ROW} fill={on ? "color-mix(in oklab, var(--accent) 6%, transparent)" : "transparent"} rx={6} />
                  <text
                    x={rtl ? labelX - 4 : labelX + 4}
                    y={y + ROW / 2}
                    dominantBaseline="central"
                    textAnchor={rtl ? "end" : "start"}
                    className={`text-[12px] ${on ? "fill-[var(--text)] font-medium" : "fill-[var(--muted)]"}`}
                  >
                    {r.name.length > (label < LABEL ? 11 : 15) ? `${r.name.slice(0, label < LABEL ? 10 : 14)}…` : r.name}
                  </text>
                  {r.spans.map((sp, k) => {
                    const a = x(sp.s);
                    const b = x(sp.e);
                    const x0 = Math.min(a, b);
                    const bw = Math.max(4, Math.abs(b - a));
                    const current = +sp.e >= +now - 864e5;
                    return (
                      <rect
                        key={k}
                        x={rtl ? x0 + (seen ? 0 : bw) : x0}
                        y={y + ROW / 2 - 4}
                        width={seen ? bw : 0}
                        height={8}
                        rx={4}
                        fill={current ? "var(--accent)" : on ? "color-mix(in oklab, var(--accent) 60%, var(--line))" : "color-mix(in oklab, var(--text) 28%, var(--surface))"}
                        style={{ transition: `width .9s cubic-bezier(.2,.8,.2,1) ${i * 60 + k * 80}ms, x .9s cubic-bezier(.2,.8,.2,1) ${i * 60 + k * 80}ms, fill .2s` }}
                      />
                    );
                  })}
                </g>
              );
            })}
          </svg>
        )}
        {/* Tooltip: years and where, beside the hovered row. */}
        {w > 0 && hover !== null && visible[hover] && (
          <div
            role="presentation"
            className="pointer-events-none absolute z-10 max-w-[16rem] rounded-lg border border-line bg-bg/95 px-3 py-2 text-xs shadow-lg backdrop-blur"
            style={{
              top: hover * ROW + ROW + 2,
              [rtl ? "left" : "right"]: 0,
            }}
          >
            <p className="font-medium text-text">
              {visible[hover].name} · <span className="tabular-nums">{fmtNum.format(visible[hover].months / 12)}</span> {yrs}
            </p>
            <p className="mt-0.5 text-muted">{[...new Set(visible[hover].spans.flatMap((sp) => sp.company.split(" · ")))].join(", ")}</p>
          </div>
        )}
      </div>
      {rows.length > MAX_ROWS && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => {
            setHover(null);
            setAll((v) => !v);
          }}
          className="mt-3 text-sm font-medium text-accent underline-offset-4 hover:underline focus-visible:underline"
        >
          {all ? showLess : showAll.replace("{n}", String(rows.length))}
        </button>
      )}
      {/* Same data as a table for screen readers (every row, not just the visible ones). */}
      {/* Wrapped: a table ignores the 1px width of sr-only and would widen the page on phones. */}
      <div className="sr-only">
      <table>
        <caption>{title}</caption>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <th scope="row">{r.name}</th>
              <td>
                {fmtNum.format(r.months / 12)} {yrs}
              </td>
              <td>{r.spans.map((sp) => `${fmtYear.format(sp.s)}–${fmtYear.format(sp.e)} ${sp.company}`).join("; ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </figure>
  );
}
