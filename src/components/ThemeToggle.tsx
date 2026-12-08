"use client";

import { Asleep, Light } from "@carbon/icons-react";

export function ThemeToggle({ label = "Toggle colour theme" }: { label?: string }) {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      className="press grid h-11 w-11 place-items-center sm:h-9 sm:w-9 rounded-full border border-line text-muted transition hover:border-accent hover:text-accent"
    >
      <Light aria-hidden="true" className="hidden h-4 w-4 dark:block" />
      <Asleep aria-hidden="true" className="h-4 w-4 dark:hidden" />
    </button>
  );
}
