import { MONOGRAM } from "@/components/Logo";

/** Small "CMR rifaque." mark in the bottom corner of project images. Decorative, hidden from screen readers. */
export function Watermark({ size = "sm" }: { size?: "sm" | "lg" }) {
  const big = size === "lg";
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute bottom-3 end-3 z-[5] inline-flex select-none items-center gap-1.5 rounded-full bg-black/45 text-white/90 backdrop-blur-sm ${
        big ? "px-3 py-1.5 text-sm" : "px-2 py-1 text-[11px]"
      }`}
    >
      <svg viewBox={MONOGRAM.viewBox} className={big ? "h-4 w-5" : "h-3 w-[15px]"}>
        <g fill="none" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d={MONOGRAM.bracket} stroke="#c8a25a" />
          <path d={MONOGRAM.m + MONOGRAM.r} stroke="currentColor" />
        </g>
      </svg>
      <span className="font-display font-semibold tracking-tight">rifaque.</span>
    </span>
  );
}
