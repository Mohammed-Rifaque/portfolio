"use client";

import { useEffect } from "react";

/**
 * Marks every [data-reveal] element with data-shown as it scrolls into view, which triggers the
 * fade-up transition defined in globals.css. An attribute, not a class: React rewrites className
 * whenever a component's classes change (e.g. a highlighted skill row), which would hide it again.
 * Elements stay fully visible if JavaScript is off (the hidden state only
 * applies under html.js) or the user prefers reduced motion.
 */
export function RevealObserver() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal], [data-reveal-rail]"));
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.setAttribute("data-shown", ""));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.setAttribute("data-shown", "");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    els.forEach((el) => io.observe(el));
    // Client components can re-create their elements after this first pass (new data, a re-keyed
    // list), so watch for new [data-reveal] elements too; without this they would stay hidden.
    const watch = (node: Node) => {
      if (!(node instanceof HTMLElement)) return;
      const found = node.matches("[data-reveal], [data-reveal-rail]") ? [node] : [];
      found.push(...Array.from(node.querySelectorAll<HTMLElement>("[data-reveal], [data-reveal-rail]")));
      found.forEach((el) => !el.hasAttribute("data-shown") && io.observe(el));
    };
    const mo = new MutationObserver((records) => records.forEach((r) => r.addedNodes.forEach(watch)));
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  return null;
}
