"use client";

import { useLayoutEffect } from "react";

/**
 * Keeps the chosen theme on <html>. Switching language swaps the root layout, and React then
 * resets the attributes the inline theme script had set, which dropped the page back to light.
 */
export function ThemeKeeper() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem("theme");
      } catch {}
      const want = saved === "light" || saved === "dark" ? saved : "dark";
      if (root.dataset.theme !== "light" && root.dataset.theme !== "dark") root.dataset.theme = want;
      if (!root.classList.contains("js")) root.classList.add("js");
      let accent: string | null = null;
      try {
        accent = localStorage.getItem("accent");
      } catch {}
      if (accent && root.dataset.accent !== accent) root.dataset.accent = accent;
    };
    apply();
    const watch = new MutationObserver(apply);
    watch.observe(root, { attributes: true, attributeFilter: ["data-theme", "data-accent", "class"] });
    return () => watch.disconnect();
  }, []);
  return null;
}
