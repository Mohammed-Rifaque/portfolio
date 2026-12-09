"use client";

import { useEffect } from "react";

/**
 * Depth for the stacking project panels: as the next panel slides over, the one underneath sinks
 * back and dims (sets --cover 0..1 on each panel, only while they're sticky). Also marks each panel
 * .is-in when it first comes into view, for its one-shot reveal.
 */
export function StackDepth() {
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px) and (min-height: 760px) and (prefers-reduced-motion: no-preference)");
    const panels = [...document.querySelectorAll<HTMLElement>(".stack-panel")];
    // Reveal each panel once it's in view (screenshot opens up, copy and tags follow).
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      }),
      // Any part 15% above the bottom edge counts, so even a panel taller than a phone screen opens.
      { threshold: 0, rootMargin: "0px 0px -15% 0px" },
    );
    panels.forEach((p) => io.observe(p));
    if (panels.length < 2) return () => io.disconnect();
    let raf = 0;
    const update = () => {
      raf = 0;
      const on = mq.matches;
      const rects = panels.map((p) => p.getBoundingClientRect());
      panels.forEach((p, i) => {
        const next = rects[i + 1];
        const cover = on && next ? Math.min(1, Math.max(0, 1 - (next.top - rects[i].top) / Math.max(rects[i].height, 1))) : 0;
        p.style.setProperty("--cover", cover.toFixed(3));
      });
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    mq.addEventListener("change", queue);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      mq.removeEventListener("change", queue);
    };
  }, []);
  return null;
}
