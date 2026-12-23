"use client";

import { useRef } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#*+/<>=";

/** Text that briefly scrambles and settles back, left to right, when hovered. Latin text only; off with reduced motion. */
export function ScrambleText({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const busy = useRef(false);

  function run() {
    const el = ref.current;
    if (!el || busy.current || !/^[\x20-\x7e]+$/.test(text)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    busy.current = true;
    const start = performance.now();
    const dur = 450;
    const frame = (now: number) => {
      const settled = Math.floor(((now - start) / dur) * text.length);
      el.textContent = [...text]
        .map((c, i) => (i < settled || c === " " ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
        .join("");
      if (settled < text.length) requestAnimationFrame(frame);
      else {
        el.textContent = text;
        busy.current = false;
      }
    };
    requestAnimationFrame(frame);
  }

  return (
    <span ref={ref} onPointerEnter={run}>
      {text}
    </span>
  );
}
