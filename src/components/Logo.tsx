/** "R" monogram + "Rifaque." wordmark. Colours follow the CMS theme (accent / background). */
export function Logo({ name }: { name: string }) {
  const word = name.trim().split(/\s+/).at(-1) || name;
  return (
    <span className="group inline-flex items-center gap-2.5">
      <svg
        viewBox="0 0 32 32"
        aria-hidden="true"
        className="h-8 w-8 shrink-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-rotate-6 group-hover:scale-105"
      >
        <rect width="32" height="32" rx="9" className="fill-accent" />
        <path
          d="M11 23.5V8.5h6.2a4.6 4.6 0 0 1 0 9.2H11m6.1 0 5.4 5.8"
          fill="none"
          className="stroke-bg"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="font-display text-lg font-bold tracking-tight">
        {word}
        <span className="text-accent">.</span>
      </span>
    </span>
  );
}
