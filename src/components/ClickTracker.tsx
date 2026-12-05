"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";

/**
 * One delegated listener: any element with data-track="event_name" sends that event,
 * plus data-track-* attributes as parameters (e.g. data-track-label="LinkedIn").
 */
export function ClickTracker() {
  // One page view per load (GTM records its own page views for GA4 separately).
  useEffect(() => {
    track("page_view");
  }, []);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-track]");
      if (!el) return;
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(el.dataset)) {
        if (k.startsWith("track") && k !== "track" && v) params[k.slice(5).toLowerCase()] = v;
      }
      track(el.dataset.track!, params);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
