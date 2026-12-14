"use client";

import { useEffect } from "react";

/**
 * Gentle 3D tilt for every [data-tilt] card: it leans a few degrees toward the pointer and a soft
 * sheen follows the cursor. Sets --tx / --ty (degrees) and --gx / --gy (sheen position, %) on the card;
 * globals.css turns them into the transform. Mouse and pen only (no hover devices, no touch), and
 * nothing at all with reduced motion. One rAF per frame, no library.
 */
export function TiltCards() {
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    if (!mq.matches) return;
    const cards = [...document.querySelectorAll<HTMLElement>("[data-tilt]")];
    const cleanups = cards.map((card) => {
      const max = Number(card.dataset.tilt) || 4;
      let raf = 0;
      let x = 0.5;
      let y = 0.5;
      const paint = () => {
        raf = 0;
        card.style.setProperty("--tx", ((0.5 - y) * max * 2).toFixed(2) + "deg");
        card.style.setProperty("--ty", ((x - 0.5) * max * 2).toFixed(2) + "deg");
        card.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
        card.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
      };
      const move = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        const r = card.getBoundingClientRect();
        x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        card.classList.add("is-tilting");
        if (!raf) raf = requestAnimationFrame(paint);
      };
      const leave = () => {
        cancelAnimationFrame(raf);
        raf = 0;
        card.classList.remove("is-tilting");
        card.style.setProperty("--tx", "0deg");
        card.style.setProperty("--ty", "0deg");
      };
      card.addEventListener("pointermove", move);
      card.addEventListener("pointerleave", leave);
      return () => {
        cancelAnimationFrame(raf);
        card.removeEventListener("pointermove", move);
        card.removeEventListener("pointerleave", leave);
      };
    });
    // Scrolling with the wheel moves a card out from under a still pointer without a pointerleave,
    // so settle any tilted card as soon as the page scrolls.
    const settle = () => {
      for (const card of cards) {
        if (!card.classList.contains("is-tilting")) continue;
        card.classList.remove("is-tilting");
        card.style.setProperty("--tx", "0deg");
        card.style.setProperty("--ty", "0deg");
      }
    };
    window.addEventListener("scroll", settle, { passive: true });
    return () => {
      window.removeEventListener("scroll", settle);
      cleanups.forEach((c) => c());
    };
  }, []);

  return null;
}
