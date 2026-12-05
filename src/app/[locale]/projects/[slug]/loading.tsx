/** Skeleton shown while a project page loads (mirrors the real layout so nothing jumps). */
export default function Loading() {
  const bar = "skeleton rounded-full";
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <span className="skeleton h-9 w-28 rounded-xl" />
          <span className="flex gap-2">
            <span className="skeleton h-9 w-24 rounded-full" />
            <span className="skeleton h-9 w-20 rounded-full" />
          </span>
        </div>
      </div>
      <main className="mx-auto max-w-5xl px-4 pb-24 sm:px-6">
        <span className={`${bar} mt-10 block h-4 w-28`} />
        <div className="py-10">
          <span className={`${bar} block h-4 w-44`} />
          <span className="skeleton mt-4 block h-12 w-3/4 rounded-2xl sm:h-16" />
          <span className={`${bar} mt-6 block h-4 w-full max-w-3xl`} />
          <span className={`${bar} mt-3 block h-4 w-5/6 max-w-3xl`} />
          <span className="mt-7 flex gap-3">
            <span className="skeleton h-10 w-28 rounded-full" />
            <span className="skeleton h-10 w-36 rounded-full" />
          </span>
        </div>
        <span className="skeleton block aspect-[1420/650] w-full rounded-2xl" />
        <div className="grid gap-10 py-12 md:grid-cols-[1fr_260px]">
          <div className="space-y-3">
            <span className="skeleton block h-7 w-40 rounded-xl" />
            {[100, 95, 88, 92, 70].map((w, i) => (
              <span key={i} className={`${bar} block h-4`} style={{ width: `${w}%` }} />
            ))}
          </div>
          <span className="skeleton block h-48 rounded-2xl" />
        </div>
      </main>
    </div>
  );
}
