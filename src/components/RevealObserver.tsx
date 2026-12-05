"use client";

import { useEffect } from "react";

/**
 * Adds "is-visible" to every [data-reveal] element as it scrolls into view,
 * which triggers the fade-up transition defined in globals.css.
 * Elements stay fully visible if JavaScript is off (the hidden state only
 * applies under html.js) or the user prefers reduced motion.
 */
export function RevealObserver() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal], [data-reveal-rail]"));
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return null;
}
