"use client";

import { useEffect, useState } from "react";

/** Small live readout next to the hero location: coordinates and the local (IST) time, ticking each second. */
export function LiveClock() {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const tick = () => setTime(fmt.format(new Date()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span dir="ltr" className="whitespace-nowrap font-mono text-xs tabular-nums">
      <span aria-hidden="true" className="mx-2 text-line">/</span>
      <span className="max-sm:hidden">13.08°N · 80.27°E · </span>
      {/* Rendered only on the client, so the server and first paint never disagree about the time. */}
      <span aria-live="off">{time ?? "--:--:--"}</span> IST
    </span>
  );
}
