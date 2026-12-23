"use client";

import { useEffect, useRef } from "react";

/**
 * Quiet dot grid behind the hero, drawn in the theme's accent colour. Dots near the pointer
 * brighten and lean away from it, then ease back; a very slow diagonal swell keeps the field
 * alive when nobody is moving the mouse.
 *
 * Cheap by design: one fillRect per dot, DPR capped at 2, nothing runs while the hero is
 * off-screen or the tab is hidden, and reduced-motion visitors get a single still frame.
 */
export function HeroCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const GAP = 24; // px between dots
    const RADIUS = 150; // pointer influence
    let w = 0, h = 0, raf = 0, running = false, onScreen = true;
    let color = "142,162,248";
    // Pointer position (target) and a smoothed copy, so the field follows with a little lag.
    const pointer = { x: -1e4, y: -1e4, sx: -1e4, sy: -1e4, active: 0 };
    let dots: { x: number; y: number; ox: number; oy: number }[] = [];

    const readColor = () => {
      const probe = document.createElement("span");
      probe.style.color = "var(--accent)";
      document.body.appendChild(probe);
      const m = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g);
      probe.remove();
      if (m) color = m.slice(0, 3).join(",");
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      const cols = Math.ceil(w / GAP), rows = Math.ceil(h / GAP);
      const offX = (w - (cols - 1) * GAP) / 2, offY = (h - (rows - 1) * GAP) / 2;
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) dots.push({ x: offX + i * GAP, y: offY + j * GAP, ox: 0, oy: 0 });
      if (!running) draw(0);
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);
      pointer.sx += (pointer.x - pointer.sx) * 0.12;
      pointer.sy += (pointer.y - pointer.sy) * 0.12;
      const t = time / 1000;
      for (const d of dots) {
        let alpha = 0.16;
        let tx = 0, ty = 0;
        if (!reduce) {
          // Slow diagonal swell: barely there, just enough that the grid doesn't feel printed.
          alpha += 0.06 * Math.sin((d.x + d.y) / 180 - t * 0.6);
          const dx = d.x - pointer.sx, dy = d.y - pointer.sy;
          const dist = Math.hypot(dx, dy);
          if (dist < RADIUS && dist > 0.01) {
            const f = (1 - dist / RADIUS) ** 2 * pointer.active;
            alpha += 0.6 * f;
            tx = (dx / dist) * 7 * f;
            ty = (dy / dist) * 7 * f;
          }
          d.ox += (tx - d.ox) * 0.15;
          d.oy += (ty - d.oy) * 0.15;
        }
        const size = alpha > 0.4 ? 2 : 1.5;
        ctx.fillStyle = `rgba(${color},${alpha.toFixed(3)})`;
        ctx.fillRect(d.x + d.ox - size / 2, d.y + d.oy - size / 2, size, size);
      }
    };

    const loop = (time: number) => {
      draw(time);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (reduce || running || !onScreen || document.hidden) return;
      running = true;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    readColor();
    resize();
    start();

    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) start(); else stop();
    });
    io.observe(canvas);
    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      if (pointer.sx < -1e3) { pointer.sx = pointer.x; pointer.sy = pointer.y; }
      pointer.active = 1;
    };
    const onLeave = () => { pointer.active = 0; };
    const themeObs = new MutationObserver(() => { readColor(); if (!running) draw(0); });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-accent", "style"] });
    if (!reduce) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop(); io.disconnect(); ro.disconnect(); themeObs.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 h-full w-full [mask-image:radial-gradient(ellipse_70%_75%_at_60%_45%,#000_35%,transparent_85%)]"
    />
  );
}
