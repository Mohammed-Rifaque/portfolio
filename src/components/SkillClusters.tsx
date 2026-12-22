"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TechIcon } from "@/components/TechIcon";
import { CarbonIcon } from "@/components/CarbonIcon";

type Group = { name: string; icon: string; skills: string[] };
type Labels = {
  cluster: string;
  skills: string;
  inUse: string;
  legendNow: string;
  drag: string;
  tour: string;
  stop: string;
  reset: string;
};

// Board geometry, in board-plane pixels.
const COLS = 3;
const PER_ROW = 4;
const CHIP = 42;
const CHIP_GAP = 10;
const PLATE_W = PER_ROW * CHIP + (PER_ROW - 1) * CHIP_GAP + 36;
const MAX_CHIPS = 12;
const GAP = 60;
const VIEW = { rx: 56, rz: -34 };

const key = (s: string) => s.toLowerCase().replace(/\.js$|\s*\(.*\)|\s+\d+$/g, "").trim();

/**
 * Skills as a 3D circuit board: one plate ("cluster") per skill group, a raised chip per skill,
 * glowing traces carrying pulses between clusters. Drag (or arrow keys) to rotate, and a tour walks
 * the camera through each cluster. Skills used at the current job wear a pulsing ring.
 * The board is decoration; the same skills are listed as text below it, and hovering either side
 * lights up the other.
 */
export function SkillClusters({ groups, now, labels }: { groups: Group[]; now: string[]; labels: Labels }) {
  const nowKeys = useMemo(() => new Set(now.map(key)), [now]);
  const isNow = useCallback((s: string) => nowKeys.has(key(s)) || [...nowKeys].some((k) => k.length > 3 && key(s).startsWith(k)), [nowKeys]);

  const rows = Math.ceil(groups.length / COLS);
  // Plates are as tall as the fullest group needs, so every plate in the grid matches.
  const chipRows = Math.max(1, ...groups.map((g) => Math.ceil(Math.min(g.skills.length, MAX_CHIPS) / PER_ROW)));
  const PLATE_H = chipRows * (CHIP + CHIP_GAP) - CHIP_GAP + 14 + 30 + 6;
  const W = COLS * PLATE_W + (COLS - 1) * GAP;
  const H = rows * PLATE_H + (rows - 1) * GAP;
  const plates = groups.map((g, i) => {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    // Last row centred when it isn't full.
    const inRow = r === rows - 1 ? groups.length - r * COLS : COLS;
    const offset = ((COLS - inRow) * (PLATE_W + GAP)) / 2;
    const x = offset + c * (PLATE_W + GAP);
    const y = r * (PLATE_H + GAP);
    return { g, i, x, y, cx: x + PLATE_W / 2, cy: y + PLATE_H / 2 };
  });
  // Orthogonal traces: each cluster to the next, plus a bus down the middle of each gap.
  const traces = plates.slice(1).map((p, i) => {
    const a = plates[i];
    if (a.y === p.y) return `M${a.x + PLATE_W} ${a.cy} H${p.x}`;
    const midY = a.y + PLATE_H + GAP / 2;
    return `M${a.cx} ${a.y + PLATE_H} V${midY} H${p.cx} V${p.y}`;
  });

  const [view, setView] = useState(VIEW);
  const [active, setActive] = useState<number | null>(null); // focused cluster (tour or hover)
  const [hot, setHot] = useState<string | null>(null); // hovered skill
  const [touring, setTouring] = useState(false);
  const [fit, setFit] = useState(1);
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; rx: number; rz: number } | null>(null);

  // Fit the tilted board inside the stage: measure its projected footprint at the default view,
  // then scale it to the stage width and centre it.
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const [boxH, setBoxH] = useState(H * 0.7);
  const measure = useCallback(() => {
    const el = stageRef.current;
    const fitEl = el?.querySelector<HTMLElement>(".sc-fit");
    if (!el || !fitEl) return;
    const prev = fitEl.style.transform;
    fitEl.style.transform = "none";
    const board = el.querySelector<HTMLElement>(".sc-board");
    const prevB = board?.style.transform ?? "";
    const prevT = board?.style.transition ?? "";
    if (board) {
      board.style.transition = "none";
      board.style.transform = `rotateX(${VIEW.rx}deg) rotateZ(${VIEW.rz}deg)`;
    }
    const s = el.getBoundingClientRect();
    const rs = [...el.querySelectorAll<HTMLElement>(".sc-plate")].map((p) => p.getBoundingClientRect());
    if (board) {
      board.style.transform = prevB;
      void board.offsetWidth;
      board.style.transition = prevT;
    }
    fitEl.style.transform = prev;
    if (!rs.length) return;
    const l = Math.min(...rs.map((r) => r.left)), r = Math.max(...rs.map((r) => r.right));
    const t = Math.min(...rs.map((r) => r.top)), b = Math.max(...rs.map((r) => r.bottom));
    const f = Math.max(0.3, Math.min(1, (s.width - 32) / (r - l)));
    setFit(f);
    setBoxH((b - t) * f);
    // Offsets of the footprint's centre from the stage centre (unscaled), to cancel out.
    setShift({ x: s.left + s.width / 2 - (l + r) / 2, y: s.top + s.height / 2 - (t + b) / 2 });
  }, []);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    measure();
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (Math.abs(el.clientWidth - w) > 4) {
        w = el.clientWidth;
        measure();
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  // Tour: step through each cluster, then return to the overview.
  useEffect(() => {
    if (!touring) return;
    let step = 0;
    const id = window.setInterval(() => {
      step += 1;
      if (step >= groups.length) {
        setTouring(false);
        setActive(null);
        setView(VIEW);
        return;
      }
      setActive(step);
    }, 2600);
    return () => window.clearInterval(id);
  }, [touring, groups.length]);

  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, ...view };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setTouring(false);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    setView({
      rx: Math.max(20, Math.min(64, d.rx - (e.clientY - d.y) * 0.25)),
      rz: d.rz + (e.clientX - d.x) * 0.35,
    });
  };
  const onUp = () => {
    drag.current = null;
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = 6;
    const k: Record<string, () => void> = {
      ArrowLeft: () => setView((v) => ({ ...v, rz: v.rz - step })),
      ArrowRight: () => setView((v) => ({ ...v, rz: v.rz + step })),
      ArrowUp: () => setView((v) => ({ ...v, rx: Math.max(20, v.rx - step) })),
      ArrowDown: () => setView((v) => ({ ...v, rx: Math.min(64, v.rx + step) })),
    };
    if (k[e.key]) {
      e.preventDefault();
      setTouring(false);
      k[e.key]();
    }
  };

  // Camera: focus a cluster by sliding it to the centre and zooming in.
  const focus = active != null ? plates[active] : null;
  const zoom = focus ? 1.55 : 1;
  const tx = focus ? W / 2 - focus.cx : 0;
  const ty = focus ? H / 2 - focus.cy : 0;
  const hotGroup = hot ? groups.findIndex((g) => g.skills.includes(hot)) : -1;
  const caption = focus ?? (hotGroup >= 0 ? plates[hotGroup] : null);

  return (
    <div className="skill-clusters">
      <div
        ref={stageRef}
        className={`sc-stage ${touring ? "is-touring" : ""}`}
        tabIndex={0}
        role="img"
        aria-label={`${labels.drag}. ${groups.map((g) => g.name).join(", ")}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
        style={{ height: Math.round(boxH + 150) }}
      >
        <div className="sc-fit" style={{ transform: `scale(${fit}) translate(${shift.x}px, ${shift.y + 18}px)` }}>
          <div
            className="sc-board"
            style={{
              width: W,
              height: H,
              marginLeft: -W / 2,
              marginTop: -H / 2,
              transform: `rotateX(${view.rx}deg) rotateZ(${view.rz}deg) scale(${zoom}) translate(${tx}px, ${ty}px)`,
            }}
          >
            <svg className="sc-traces" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
              {traces.map((d, i) => (
                <g key={i}>
                  <path d={d} className="sc-trace" />
                  <path d={d} className="sc-pulse" style={{ animationDelay: `${i * -0.7}s` }} />
                </g>
              ))}
            </svg>
            {plates.map(({ g, i, x, y }) => {
              const lit = active === i || hotGroup === i;
              const dim = (active != null && active !== i) || (hotGroup >= 0 && hotGroup !== i && active == null);
              return (
                <div
                  key={g.name}
                  className={`sc-plate ${lit ? "is-lit" : ""} ${dim ? "is-dim" : ""}`}
                  style={{ left: x, top: y, width: PLATE_W, height: PLATE_H }}
                >
                  <span className="sc-plate-label">
                    {labels.cluster} {String(i + 1).padStart(2, "0")} · {g.name}
                  </span>
                  <div className="sc-chips">
                    {g.skills.slice(0, MAX_CHIPS).map((s, j) => {
                      const on = isNow(s);
                      return (
                        <span
                          key={s}
                          title={s}
                          className={`sc-chip ${hot === s ? "is-hot" : ""} ${on ? "is-now" : ""}`}
                          style={{ width: CHIP, height: CHIP, ["--j" as string]: j }}
                          onPointerEnter={() => !drag.current && setHot(s)}
                          onPointerLeave={() => setHot((h) => (h === s ? null : h))}
                        >
                          <span className="sc-chip-side sc-chip-s" />
                          <span className="sc-chip-side sc-chip-e" />
                          <span className="sc-chip-top">
                            <TechIcon name={s} className="h-5 w-5" />
                            {on && <span className="sc-ring" />}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="sc-hud" aria-live="polite">
          {caption && (
            <p className="sc-caption">
              <span className="text-accent">
                {labels.cluster} {String(caption.i + 1).padStart(2, "0")}
              </span>{" "}
              {caption.g.name} · {labels.skills.replace("{n}", String(caption.g.skills.length))}
              {caption.g.skills.some(isNow) && (
                <> · {labels.inUse.replace("{n}", String(caption.g.skills.filter(isNow).length))}</>
              )}
            </p>
          )}
        </div>
        <div className="sc-controls" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" className="sc-btn" aria-pressed={touring} onClick={() => {
            if (touring) {
              setTouring(false);
              setActive(null);
            } else {
              setView(VIEW);
              setActive(0);
              setTouring(true);
            }
          }}>
            <span aria-hidden="true" className={`sc-dot ${touring ? "is-on" : ""}`} />
            {touring ? labels.stop : labels.tour}
          </button>
          <button type="button" className="sc-btn" onClick={() => {
            setTouring(false);
            setActive(null);
            setView(VIEW);
          }}>
            {labels.reset}
          </button>
        </div>
        <p className="sc-legend" aria-hidden="true">
          <span className="sc-legend-ring" /> {labels.legendNow}
          <span className="mx-2 opacity-40">·</span>
          {labels.drag}
        </p>
      </div>

      {/* The same skills as text: the accessible version, linked to the board on hover. */}
      <div className="mt-6 grid gap-x-10 sm:grid-cols-2">
        {groups.map((g, i) => (
          <div
            key={g.name}
            data-reveal
            className={`border-t py-5 transition-colors ${active === i || hotGroup === i ? "border-accent" : "border-line"}`}
          >
            <h3
              className="flex items-center gap-2 text-sm font-medium"
              onPointerEnter={() => !touring && setActive(i)}
              onPointerLeave={() => !touring && setActive(null)}
            >
              <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-md bg-accent-soft text-accent">
                <CarbonIcon name={g.icon} />
              </span>
              <span className="font-mono text-[0.7rem] tracking-widest text-muted">{String(i + 1).padStart(2, "0")}</span>
              {g.name}
            </h3>
            <ul className="mt-3 flex flex-wrap gap-1.5" dir="ltr">
              {g.skills.map((sk, j) => (
                <li
                  key={sk}
                  tabIndex={0}
                  onPointerEnter={() => setHot(sk)}
                  onPointerLeave={() => setHot((h) => (h === sk ? null : h))}
                  onFocus={() => setHot(sk)}
                  onBlur={() => setHot((h) => (h === sk ? null : h))}
                  style={{ "--i": j } as React.CSSProperties}
                  className={`chip-in inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-sm transition-colors hover:border-accent hover:text-text ${
                    hot === sk ? "border-accent text-text" : "border-line text-muted"
                  }`}
                >
                  <TechIcon name={sk} />
                  {sk}
                  {isNow(sk) && <span aria-label={labels.legendNow} title={labels.legendNow} className="sc-now-dot" />}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
