"use client";

import { easeCubicOut } from "d3-ease";
import { scaleTime } from "d3-scale";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/**
 * "Career at a glance": count-up stats plus a D3 time-scale chart of every role, both computed from
 * the CMS experience entries. Bars grow in when the block scrolls into view; hover or focus a bar for
 * the role and dates. Mirrors for right-to-left languages.
 */

export type GlanceRole = { company: string; role: string; start: string; end: string; logoUrl: string; period: string };
export type GlanceStat = { value: number; suffix?: string; label: string };

const ROW = 52;
const AXIS = 28;

function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

/**
 * One stat: after `delay`, the number rises in and counts up while an accent line fills beneath it;
 * the suffix ("+") pops when the count lands. Reduced motion shows the final value at once.
 */
function StatCell({ stat, run, delay, locale }: { stat: GlanceStat; run: boolean; delay: number; locale: string }) {
  // Start at the real value so the server HTML (search engines, link previews, screen readers, no-JS)
  // carries it; the count-up restarts from 0 when it runs, and .stat-wait hides the number until then.
  const [n, setN] = useState(stat.value);
  const [p, setP] = useState(0);
  useEffect(() => {
    if (!run) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dur = reduce ? 0 : 1600;
    let raf = 0;
    const t0 = performance.now() + (reduce ? 0 : delay);
    const tick = (now: number) => {
      const q = dur ? Math.min(1, Math.max(0, (now - t0) / dur)) : 1;
      const e = easeCubicOut(q);
      setN(Math.round(e * stat.value));
      setP(e);
      if (q < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, delay, stat.value]);
  const done = p >= 1;
  return (
    <div className="stat-cell relative overflow-hidden bg-surface p-5 sm:p-6" style={{ "--p": p } as React.CSSProperties}>
      <dt className="text-sm text-muted">{stat.label}</dt>
      <dd
        className={`font-display mt-2 text-4xl font-medium tabular-nums tracking-tight text-text sm:text-5xl ${run ? "stat-rise" : "stat-wait"}`}
        style={{ animationDelay: `${delay}ms` }}
      >
        {new Intl.NumberFormat(locale).format(n)}
        {stat.suffix && <span className={`inline-block text-accent ${done ? "stat-pop" : ""}`}>{stat.suffix}</span>}
      </dd>
      <span aria-hidden="true" className="stat-bar" />
    </div>
  );
}

export function CareerGlance({
  roles,
  stats,
  title,
  locale,
  rtl,
}: {
  roles: GlanceRole[];
  stats: GlanceStat[];
  title: string;
  locale: string;
  rtl: boolean;
}) {
  const [box, seen] = useInView<HTMLDivElement>();
  const chartRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = chartRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rows = roles
    .filter((r) => r.start)
    .map((r) => ({ ...r, s: new Date(r.start), e: r.end ? new Date(r.end) : new Date() }))
    .sort((a, b) => +a.s - +b.s);
  if (!rows.length) return null;

  const min = new Date(rows[0].s.getFullYear(), 0, 1);
  const max = new Date(Math.max(...rows.map((r) => +r.e)));
  const pad = 8;
  const x = scaleTime().domain([min, max]).range(rtl ? [w - pad, pad] : [pad, w - pad]);
  const years = x.ticks(Math.max(2, Math.min(8, Math.floor(w / 90))));
  const fmtYear = new Intl.DateTimeFormat(locale, { year: "numeric" });
  const h = rows.length * ROW + AXIS;

  return (
    <div ref={box} className="mt-12">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
        {stats.map((s, i) => (
          <StatCell key={s.label} stat={s} run={seen} delay={i * 180} locale={locale} />
        ))}
      </dl>

      <figure className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <figcaption className="text-sm font-medium text-muted">{title}</figcaption>
        <div ref={chartRef} className="relative mt-4" style={{ height: h }}>
          {w > 0 && (
            <svg width={w} height={h} role="group" aria-label={title} className="block overflow-visible">
              {years.map((y) => (
                <g key={+y} transform={`translate(${x(y)},0)`}>
                  <line y1={0} y2={h - AXIS} stroke="var(--line)" />
                  <text y={h - 8} textAnchor="middle" className="fill-[var(--muted)] text-[11px] tabular-nums">
                    {fmtYear.format(y)}
                  </text>
                </g>
              ))}
              {rows.map((r, i) => {
                const x0 = Math.min(x(r.s), x(r.e));
                const bw = Math.max(6, Math.abs(x(r.e) - x(r.s)));
                const current = !r.end;
                const y = i * ROW + 10;
                return (
                  <g
                    key={r.company + r.start}
                    tabIndex={0}
                    role="img"
                    aria-label={`${r.role}, ${r.company}, ${r.period}`}
                    onPointerEnter={() => setHover(i)}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    className="cursor-default outline-none"
                  >
                    <rect x={0} y={y - 6} width={w} height={ROW - 8} fill="transparent" />
                    <rect
                      x={rtl ? x0 + bw * (seen ? 0 : 1) : x0}
                      y={y}
                      height={ROW - 20}
                      width={seen ? bw : 0}
                      rx={6}
                      fill={current ? "var(--accent)" : hover === i ? "color-mix(in oklab, var(--accent) 55%, var(--line))" : "color-mix(in oklab, var(--text) 22%, var(--surface))"}
                      style={{ transition: `width 1.1s cubic-bezier(.2,.8,.2,1) ${i * 150}ms, x 1.1s cubic-bezier(.2,.8,.2,1) ${i * 150}ms, fill .2s` }}
                    />
                    {current && seen && (
                      <circle cx={rtl ? x0 : x0 + bw} cy={y + (ROW - 20) / 2} r={5} className="glance-pulse" fill="var(--accent)" />
                    )}
                  </g>
                );
              })}
            </svg>
          )}
          {/* Direct labels sit in HTML so they wrap, mirror and pick up the site fonts. */}
          {w > 0 &&
            rows.map((r, i) => {
              const x0 = Math.min(x(r.s), x(r.e));
              const bw = Math.abs(x(r.e) - x(r.s));
              const full = r.company.replace(/\s*(pvt\.?|ltd\.?|private|limited)\s*/gi, " ").trim();
              // Rough label width; place it inside the bar if it fits, else on whichever side has room.
              const width = (n: string) => n.length * 7 + (r.logoUrl ? 34 : 10);
              const room = Math.max(bw - 10, rtl ? x0 - 10 : w - (x0 + bw + 10), rtl ? w - (x0 + bw + 10) : x0 - 10);
              // On a narrow chart a long name may fit nowhere: fall back to its first word (the full name is in the aria-label).
              const name = width(full) <= room ? full : full.split(" ")[0];
              const lw = width(name);
              const inside = bw > lw + 10;
              const current = !r.end;
              const after = rtl ? x0 - 10 >= lw : w - (x0 + bw + 10) >= lw;
              const edge = rtl ? x0 + bw - 10 : x0 + 10;
              const left = inside ? edge : after ? (rtl ? x0 - 10 : x0 + bw + 10) : rtl ? Math.min(w, x0 + bw + 10 + lw) : Math.max(0, x0 - 10 - lw);
              return (
                <div
                  key={r.company + r.start}
                  aria-hidden="true"
                  className={`pointer-events-none absolute flex items-center gap-2 whitespace-nowrap text-xs font-medium transition-opacity duration-500 ${seen ? "opacity-100" : "opacity-0"} ${inside && current ? "text-bg" : "text-text"}`}
                  style={{
                    top: i * ROW + 10,
                    height: ROW - 20,
                    [rtl ? "right" : "left"]: rtl ? w - left : left,
                    transitionDelay: `${700 + i * 150}ms`,
                  }}
                >
                  {r.logoUrl && <Image src={r.logoUrl} alt="" width={16} height={16} className="h-4 w-4 rounded-full bg-white object-contain p-px" />}
                  <span dir="ltr">{name}</span>
                </div>
              );
            })}
          {hover !== null && rows[hover] && (
            <div
              role="tooltip"
              className="pointer-events-none absolute z-10 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-lg"
              style={{ top: hover * ROW + ROW - 4, [rtl ? "right" : "left"]: 0 }}
            >
              <p className="font-medium text-text">{rows[hover].role}</p>
              <p className="mt-0.5 text-muted">
                <span dir="ltr">{rows[hover].company}</span> · {rows[hover].period}
              </p>
            </div>
          )}
        </div>
      </figure>
    </div>
  );
}
