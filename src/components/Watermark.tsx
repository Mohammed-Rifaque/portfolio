/** Small "R rifaque." mark in the bottom corner of project images. Decorative, hidden from screen readers. */
export function Watermark({ size = "sm" }: { size?: "sm" | "lg" }) {
  const big = size === "lg";
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute bottom-3 end-3 z-[5] inline-flex select-none items-center gap-1.5 rounded-full bg-black/45 text-white/90 backdrop-blur-sm ${
        big ? "px-3 py-1.5 text-sm" : "px-2 py-1 text-[11px]"
      }`}
    >
      <svg viewBox="0 0 32 32" className={big ? "h-4 w-4" : "h-3 w-3"}>
        <rect width="32" height="32" rx="9" fill="currentColor" opacity="0.95" />
        <path d="M11 23.5V8.5h6.2a4.6 4.6 0 0 1 0 9.2H11m6.1 0 5.4 5.8" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="font-display font-semibold tracking-tight">rifaque.</span>
    </span>
  );
}
