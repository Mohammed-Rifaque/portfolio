/**
 * "CMR" monogram (Mohammed Rifaque C). The C is drawn as an opening bracket in the accent colour,
 * wrapping an M and R that share one stem, so the mark reads both as initials and as code.
 * Strokes follow the text colour, so it works in both themes.
 * Motion (CSS only, see globals.css): bracket, M and R draw in turn with an accent sweep; the sweep
 * repeats quietly every ~8 s; hover/focus redraws the letters and snaps the bracket in; pressing
 * gives a small bounce. All of it is off for reduced-motion users.
 */
export const MONOGRAM = {
  viewBox: "0 0 40 32",
  bracket: "M12 8C6 8 4.5 12 4.5 16s1.5 8 7.5 8",
  m: "M15.5 24V8l6 8.5L27.5 8v16",
  // The R starts on the M's right leg: the two letters share one stem.
  r: "M27.5 8H32a4 4 0 0 1 0 8h-4.5m3.2 0 4.8 8",
};
const LETTERS = `${MONOGRAM.m}${MONOGRAM.r}`;

export function Monogram({ className = "" }: { className?: string }) {
  return (
    <svg viewBox={MONOGRAM.viewBox} aria-hidden="true" className={`monogram ${className}`}>
      <g fill="none" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d={MONOGRAM.bracket} pathLength={1} className="monogram-bracket stroke-accent" />
        <path d={MONOGRAM.m} pathLength={1} stroke="currentColor" className="monogram-line monogram-m" />
        <path d={MONOGRAM.r} pathLength={1} stroke="currentColor" className="monogram-line monogram-r" />
        {/* A short accent highlight that travels along the letters after they draw, then every few seconds. */}
        <path d={LETTERS} pathLength={1} className="monogram-sweep stroke-accent" />
      </g>
    </svg>
  );
}

export function Logo({ name }: { name: string }) {
  return (
    <span className="group inline-flex items-center gap-2" title={name}>
      <Monogram className="h-8 w-10 shrink-0" />
    </span>
  );
}

/**
 * Rifaq.ai mark: the CMR bracket holding a single R, with one accent dot for ".ai".
 * Same stroke language and draw-in animation as the monogram, so the two read as one family.
 */
export const AI_MARK = {
  viewBox: "0 0 34 32",
  bracket: MONOGRAM.bracket,
  r: "M15.5 24V8H21a4 4 0 0 1 0 8h-5.5m3.7 0 4.8 8",
  dot: { cx: 29, cy: 22.7, r: 1.9 },
};

export function AiMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox={AI_MARK.viewBox} aria-hidden="true" className={`monogram ${className}`}>
      <g fill="none" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d={AI_MARK.bracket} pathLength={1} className="monogram-bracket stroke-accent" />
        <path d={AI_MARK.r} pathLength={1} stroke="currentColor" className="monogram-line monogram-m" />
      </g>
      <circle {...AI_MARK.dot} className="ai-mark-dot fill-accent" />
    </svg>
  );
}
