"use client";

import { useEffect } from "react";

/** Shown when a dashboard page fails (e.g. database not connected or unreachable). */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[admin]", error);
  }, [error]);
  const noDb = /No database configured/i.test(error.message);
  return (
    <div role="alert" className="rounded-xl border border-line bg-surface p-6 sm:p-8">
      <h1 className="font-display text-2xl font-semibold">{noDb ? "Database not connected yet" : "This page couldn't load"}</h1>
      <p className="mt-2 max-w-xl text-muted">
        {noDb
          ? "Connect Neon Postgres in Vercel (Storage → Neon). Messages, users and the activity log appear once the site can store them."
          : "Something went wrong while loading the data. It's usually temporary."}
      </p>
      {!noDb && (
        <button type="button" onClick={reset} className="mt-5 min-h-11 rounded-full bg-accent px-5 text-sm font-medium text-bg hover:opacity-90">
          Try again
        </button>
      )}
      {error.digest && <p className="mt-4 text-xs text-muted">Reference: {error.digest}</p>}
    </div>
  );
}
