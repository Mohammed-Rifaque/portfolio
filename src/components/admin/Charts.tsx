"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = { day: string } & Record<string, number | string>;
type Series = { key: string; label: string; color: string };

const DEFAULT_SERIES: Series[] = [
  { key: "views", label: "Page views", color: "var(--series-1)" },
  { key: "visitors", label: "Unique visitors", color: "var(--series-2)" },
];

const fmtDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Counts per day: one shared count axis, legend with today's value, crosshair tooltip, table view. */
export function TrendChart({ data, series = DEFAULT_SERIES, empty }: { data: Row[]; series?: Series[]; empty?: string }) {
  const SERIES = series;
  const last = data[data.length - 1];
  const total = data.reduce((a, d) => a + SERIES.reduce((b, s) => b + Number(d[s.key] ?? 0), 0), 0);
  if (!total && empty) return <p className="py-10 text-center text-sm text-muted">{empty}</p>;
  return (
    <div className="viz-root">
      <div className="mb-3 flex flex-wrap items-center gap-4 text-sm text-muted" aria-hidden="true">
        {SERIES.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-2">
            <span className="h-0.5 w-4 rounded" style={{ background: s.color }} />
            {s.label}
            {last && <span className="font-medium tabular-nums text-text">{last[s.key]} today</span>}
          </span>
        ))}
      </div>
      <div className="h-56 w-full sm:h-64">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
            <CartesianGrid stroke="var(--line)" strokeDasharray="0" vertical={false} />
            <XAxis
              dataKey="day"
              tickFormatter={fmtDay}
              tick={{ fill: "var(--muted)", fontSize: 12 }}
              axisLine={{ stroke: "var(--line)" }}
              tickLine={false}
              minTickGap={28}
            />
            <YAxis allowDecimals={false} tick={{ fill: "var(--muted)", fontSize: 12 }} axisLine={false} tickLine={false} width={40} />
            <Tooltip
              cursor={{ stroke: "var(--muted)", strokeWidth: 1 }}
              labelFormatter={(d) => fmtDay(String(d))}
              wrapperStyle={{ outline: "none" }}
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--line)",
                borderRadius: 12,
                color: "var(--text)",
                fontSize: 13,
              }}
              itemStyle={{ color: "var(--text)" }}
            />
            {SERIES.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={1.75}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)" }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted hover:text-text">Show as table</summary>
        <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-line">
          <table className="w-full text-start">
            <thead className="sticky top-0 bg-surface text-muted">
              <tr>
                <th className="px-3 py-2 text-start font-medium">Day</th>
                {SERIES.map((s) => (
                  <th key={s.key} className="px-3 py-2 text-end font-medium">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <td className="px-3 py-1.5">{fmtDay(d.day)}</td>
                  {SERIES.map((s) => (
                    <td key={s.key} className="px-3 py-1.5 text-end tabular-nums">
                      {d[s.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
