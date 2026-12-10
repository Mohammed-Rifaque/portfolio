"use client";

import { useEffect, useState } from "react";

/**
 * A preview opened in its own tab. The code still runs inside a sandboxed frame (no access to
 * this site's cookies, storage or APIs); it is handed over once through localStorage.
 */
export default function RunPage() {
  const [run, setRun] = useState<{ title: string; doc: string } | null | undefined>(undefined);
  useEffect(() => {
    let found: { title: string; doc: string } | null = null;
    try {
      const key = `rifaq-ai-run:${location.hash.slice(1)}`;
      const raw = localStorage.getItem(key);
      if (raw) {
        found = JSON.parse(raw);
        // Keep it for reloads of this tab, clear the shared copy.
        sessionStorage.setItem(key, raw);
        localStorage.removeItem(key);
      } else found = JSON.parse(sessionStorage.getItem(key) || "null");
    } catch {}
    if (found?.title) document.title = `${found.title} · Rifaq.ai`;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser storage
    setRun(found);
  }, []);
  if (run === undefined) return null;
  if (!run) return <p className="grid h-dvh place-items-center px-6 text-center text-sm text-muted">This preview has expired. Open it again from the chat.</p>;
  return <iframe title={run.title} srcDoc={run.doc} sandbox="allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads" allow="fullscreen; clipboard-write" className="h-dvh w-full border-0 bg-white" />;
}
