"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A browser-window frame shown in 3D perspective: it starts leaned back and straightens
 * as it scrolls into view, like a laptop screen opening. Flat for reduced motion.
 * `host` is the site's domain, shown in the address bar (left out when the project has no live link).
 */
export function DeviceTilt({ host, children }: { host?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 while the top edge sits at the bottom of the screen, 1 once the frame's centre reaches 55% of the screen height.
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.45 + r.height / 2)));
      el.style.setProperty("--open", p.toFixed(3));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div className="device-stage">
      <div ref={ref} className="device-frame">
        <div aria-hidden="true" className="device-bar">
          <span className="device-dots">
            <i />
            <i />
            <i />
          </span>
          {host && (
            <span className="device-url" dir="ltr">
              {host}
            </span>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
