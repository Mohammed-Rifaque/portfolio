"use client";

import { useEffect } from "react";

/**
 * Depth for the stacking project panels: as the next panel slides over, the one underneath sinks
 * back and dims (sets --cover 0..1 on each panel, only while they're sticky). Also marks each panel
 * .is-in when it first comes into view, for its one-shot reveal.
 */
export function StackDepth() {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: no-preference)");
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
    // Where each panel sticks: under the sticky header, a small step lower per panel (smaller on phones).
    // A panel taller than the room left sticks at a negative offset, i.e. once its bottom edge is in view.
    const place = () => {
      const vh = window.innerHeight;
      const header = (document.querySelector("header")?.getBoundingClientRect().height ?? 64) + 16;
      const step = window.innerWidth < 768 ? 8 : 20;
      panels.forEach((p, i) => {
        const base = header + i * step;
        const room = vh - base - 16;
        const top = p.offsetHeight > room ? vh - p.offsetHeight - 16 : base;
        p.style.setProperty("--stick", `${Math.round(top)}px`);
      });
    };
    const update = () => {
      raf = 0;
      const on = mq.matches;
      const rects = panels.map((p) => p.getBoundingClientRect());
      panels.forEach((p, i) => {
        const next = rects[i + 1];
        const cover = on && next ? Math.min(1, Math.max(0, 1 - (next.top - rects[i].top) / Math.max(rects[i].height, 1))) : 0;
        p.style.setProperty("--cover", cover.toFixed(3));
        // How far the panel has travelled from the bottom of the screen to where it sticks (0..1):
        // drives the screenshot's parallax drift.
        const stick = parseFloat(p.style.getPropertyValue("--stick")) || 0;
        const vh = window.innerHeight;
        const enter = on ? Math.min(1, Math.max(0, (vh - rects[i].top) / Math.max(vh - stick, 1))) : 1;
        p.style.setProperty("--enter", enter.toFixed(3));
      });
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const onResize = () => {
      place();
      queue();
    };
    place();
    update();
    // Panel heights change as images load and fonts swap, so re-measure on size changes too.
    const ro = new ResizeObserver(onResize);
    panels.forEach((p) => ro.observe(p));
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", onResize);
    mq.addEventListener("change", queue);
    return () => {
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", onResize);
      mq.removeEventListener("change", queue);
    };
  }, []);
  return null;
}
